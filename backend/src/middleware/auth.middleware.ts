/**
 * Authentication Middleware
 * Verifica JWT token e inietta user context in req
 */

import { Request, Response, NextFunction } from 'express';
import { extractTokenFromHeader, verifyAccessToken } from '../utils/jwt';
import { AuthenticationError } from '../types/errors';
import { RequestContext } from '../types';
import { logger } from '../utils/logger';
import * as userModel from '../models/user.model';
import * as doctorModel from '../models/doctor.model';
import * as doctorPatientAccessModel from '../models/doctor-patient-access.model';
import { UserRole, UserStatus } from '../types';

const DISABLED_POSITION_MESSAGE = 'La tua posizione è stata disattivata.';

async function enforceInactiveDoctorAccess(req: Request, res: Response): Promise<boolean> {
  if (!req.user?.isInactiveDoctor) return true;

  const path = req.originalUrl.split('?')[0].replace(/\/$/, '');
  const { doctorId, doctorDeactivatedAt } = req.user;
  const isAuthUtility =
    path === '/api/auth/me' ||
    path === '/api/auth/logout' ||
    path === '/api/auth/change-password';

  if (isAuthUtility) return true;

  const isPatientCollection =
    path === '/api/patients' || path === '/api/patients/search';
  if (isPatientCollection && req.method === 'GET') return true;

  const patientResourceMatch = path.match(
    /^\/api\/patients\/(\d+)(?:\/(?:history|anamnesis|exams|pending-exams))?$/
  );
  const patientVisitsMatch = path.match(/^\/api\/visits\/patients\/(\d+)\/visits$/);
  const patientId = Number(patientResourceMatch?.[1] || patientVisitsMatch?.[1]);

  if (patientId && req.method === 'GET' && doctorId && doctorDeactivatedAt) {
    const isAssigned = await doctorPatientAccessModel.wasPatientAssignedBeforeDeactivation(
      doctorId,
      patientId,
      doctorDeactivatedAt
    );
    if (isAssigned) return true;
  }

  const isTaskCollection =
    path === '/api/admissions' ||
    path === '/api/visits' ||
    path === '/api/exam-requests';
  if (isTaskCollection && req.method === 'GET' && doctorId && doctorDeactivatedAt) return true;

  if (doctorId && doctorDeactivatedAt) {
    const admissionMatch = path.match(/^\/api\/admissions\/(\d+)(?:\/(discharge))?$/);
    const admissionActionAllowed = admissionMatch && (
      (req.method === 'GET' && !admissionMatch[2]) ||
      (req.method === 'PUT' && admissionMatch[2] === 'discharge')
    );
    if (admissionActionAllowed) {
      const isAssigned = await doctorPatientAccessModel.wasAdmissionAssignedBeforeDeactivation(
        doctorId,
        Number(admissionMatch[1]),
        doctorDeactivatedAt
      );
      if (isAssigned) return true;
    }

    const visitMatch = path.match(/^\/api\/visits\/(\d+)$/);
    if (visitMatch && (req.method === 'GET' || req.method === 'PUT')) {
      const isAssigned = await doctorPatientAccessModel.wasVisitAssignedBeforeDeactivation(
        doctorId,
        Number(visitMatch[1]),
        doctorDeactivatedAt
      );
      if (isAssigned) return true;
    }

    const examMatch = path.match(/^\/api\/exam-requests\/(\d+)(?:\/(result))?$/);
    const examActionAllowed = examMatch && (
      (req.method === 'GET' && !examMatch[2]) ||
      (req.method === 'PUT' && examMatch[2] === 'result')
    );
    if (examActionAllowed) {
      const isAssigned = await doctorPatientAccessModel.wasExamAssignedBeforeDeactivation(
        doctorId,
        Number(examMatch[1]),
        doctorDeactivatedAt
      );
      if (isAssigned) return true;
    }
  }

  res.status(403).json({ error: 'POSITION_DISABLED', message: DISABLED_POSITION_MESSAGE });
  return false;
}

/**
 * Middleware: Require valid JWT token
 * Estrae token da header Authorization
 * Verifica validità
 * Inietta req.user con context
 *
 * Utilizzo: app.use(authMiddleware) oppure router.use(authMiddleware)
 */
export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Estrai token da header
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      logger.warn(`No token provided for ${req.method} ${req.path}`);
      throw new AuthenticationError('Authorization token required');
    }

    // Verifica token
    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (error) {
      logger.warn(
        `Invalid token attempted for ${req.method} ${req.path}: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`
      );
      throw new AuthenticationError(
        error instanceof Error ? error.message : 'Invalid token'
      );
    }

    // Rilegge lo stato corrente: un token già emesso non può aggirare una
    // disattivazione avvenuta dopo il login.
    const currentUser = await userModel.getUserById(payload.userId);
    if (!currentUser) {
      throw new AuthenticationError('Account not found');
    }
    const isMedicalRole =
      currentUser.role === UserRole.DOCTOR || currentUser.role === UserRole.HEAD_DOCTOR;
    const doctor = isMedicalRole
      ? await doctorModel.getDoctorByUserId(currentUser.id)
      : null;
    const isInactiveDoctor = isMedicalRole && (
      currentUser.status === UserStatus.INACTIVE || doctor?.isAvailable === false
    );

    // Inietta user context in request
    req.user = {
      userId: currentUser.id,
      userEmail: currentUser.email,
      userRole: currentUser.role,
      userStatus: currentUser.status,
      doctorId: doctor?.id,
      isInactiveDoctor,
      doctorDeactivatedAt: isInactiveDoctor
        ? (doctor?.deactivatedAt || doctor?.updatedAt || currentUser.updatedAt)
        : undefined
    };

    // Aggiungi transaction ID per tracking
    req.transactionId = `tx-${Date.now()}-${Math.random()
      .toString(36)
      .substr(2, 9)}`;

    if (await enforceInactiveDoctorAccess(req, res)) next();
  } catch (error) {
    if (error instanceof AuthenticationError) {
      res.status(error.statusCode).json({
        error: error.code,
        message: error.message
      });
    } else {
      logger.error('Unexpected error in authMiddleware', error);
      res.status(500).json({
        error: 'INTERNAL_ERROR',
        message: 'Unexpected authentication error'
      });
    }
  }
}

/**
 * Optional: Middleware che verifica token ma non fallisce se assente
 * Utile per endpoint che possono essere pubblici o autenticati
 */
export async function optionalAuthMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      // Token assente - continua senza user
      next();
      return;
    }

    // Token presente - verifica
    try {
      const payload = verifyAccessToken(token);
      req.user = {
        userId: payload.userId,
        userEmail: payload.email,
        userRole: payload.role,
        userStatus: UserStatus.ACTIVE,
        isInactiveDoctor: false
      };
    } catch (error) {
      // Token invalido ma opzionale - log e continua
      logger.warn('Invalid optional token provided');
    }

    next();
  } catch (error) {
    logger.error('Unexpected error in optionalAuthMiddleware', error);
    next();
  }
}
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
