/**
 * Role-Based Access Control Middleware
 * Verifica che utente abbia ruolo richiesto
 * Deve essere applicato DOPO authMiddleware
 */

import { Request, Response, NextFunction } from 'express';
import { AppError, isAppError } from '../types/errors';
import { AuthorizationError } from '../types/errors';
import { UserRole } from '../types';
import { logger } from '../utils/logger';

/**
 * Genera middleware che richiede specifici ruoli
 * @param allowedRoles Array di ruoli autorizzati
 * @returns Middleware function
 *
 * Utilizzo:
 * router.post('/admissions', requireRole(UserRole.DOCTOR), admissionController.create)
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    // Verifica che authMiddleware sia stato eseguito
    if (!req.user) {
      logger.warn(
        `RBAC check failed: No user context for ${req.method} ${req.path}`
      );
      res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Authentication required'
      });
      return;
    }

    // Verifica ruolo
    if (!allowedRoles.includes(req.user.userRole)) {
      logger.warn(
        `RBAC denied for user ${req.user.userEmail}: required ${allowedRoles.join(
          ','
        )}, has ${req.user.userRole}`
      );

      res.status(403).json({
        error: 'FORBIDDEN',
        message: `This action requires one of the following roles: ${allowedRoles.join(
          ', '
        )}`,
        requiredRoles: allowedRoles,
        userRole: req.user.userRole
      });
      return;
    }

    logger.debug(
      `RBAC check passed for user ${req.user.userEmail} with role ${req.user.userRole}`
    );
    next();
  };
}

/**
 * Permission matrix - mappa operazioni a ruoli
 * Centralized authorization rules
 */
export const PERMISSIONS = {
  // Admin operations
  'users.create': [UserRole.ADMIN],
  'users.update': [UserRole.ADMIN],
  'users.delete': [UserRole.ADMIN],
  'users.list': [UserRole.ADMIN, UserRole.DIRECTOR],

  // Patient operations
  'patients.create': [
    UserRole.ADMIN,
    UserRole.DOCTOR,
    UserRole.NURSE,
    UserRole.RECEPTIONIST
  ],
  'patients.read': [
    UserRole.ADMIN,
    UserRole.DOCTOR,
    UserRole.NURSE,
    UserRole.RECEPTIONIST
  ],
  'patients.update': [UserRole.ADMIN, UserRole.DOCTOR, UserRole.RECEPTIONIST],
  'patients.delete': [UserRole.ADMIN],

  // Admission operations
  'admissions.create': [UserRole.ADMIN, UserRole.DOCTOR],
  'admissions.read': [
    UserRole.ADMIN,
    UserRole.DOCTOR,
    UserRole.NURSE,
    UserRole.HEAD_DOCTOR
  ],
  'admissions.update': [UserRole.ADMIN, UserRole.DOCTOR],
  'admissions.discharge': [UserRole.ADMIN, UserRole.DOCTOR],
  'admissions.transfer': [UserRole.ADMIN, UserRole.DOCTOR],

  // Ward operations
  'wards.read': [UserRole.ADMIN, UserRole.DIRECTOR, UserRole.HEAD_DOCTOR],
  'wards.update': [UserRole.ADMIN, UserRole.HEAD_DOCTOR],
  'wards.manage_beds': [UserRole.ADMIN, UserRole.HEAD_DOCTOR],

  // Doctor operations
  'doctors.create': [UserRole.ADMIN],
  'doctors.read': [UserRole.ADMIN, UserRole.DIRECTOR, UserRole.HEAD_DOCTOR],
  'doctors.update': [UserRole.ADMIN],

  // Visit operations
  'visits.create': [UserRole.ADMIN, UserRole.DOCTOR],
  'visits.read': [
    UserRole.ADMIN,
    UserRole.DOCTOR,
    UserRole.NURSE,
    UserRole.RECEPTIONIST
  ],
  'visits.update': [UserRole.ADMIN, UserRole.DOCTOR],

  // Exam operations
  'exams.prescribe': [UserRole.ADMIN, UserRole.DOCTOR],
  'exams.read': [
    UserRole.ADMIN,
    UserRole.DOCTOR,
    UserRole.NURSE,
    UserRole.RECEPTIONIST
  ],
  'exams.record_result': [UserRole.ADMIN, UserRole.DOCTOR],

  // Report operations
  'reports.view': [UserRole.ADMIN, UserRole.DIRECTOR, UserRole.HEAD_DOCTOR],
  'reports.export': [UserRole.ADMIN, UserRole.DIRECTOR]
};

/**
 * Check se utente ha permesso per operazione
 * @param userRole Ruolo utente
 * @param permission Operazione richiesta (es. 'patients.create')
 * @returns true se permesso concesso
 */
export function hasPermission(
  userRole: UserRole,
  permission: keyof typeof PERMISSIONS
): boolean {
  const allowedRoles = PERMISSIONS[permission];
  return allowedRoles ? allowedRoles.includes(userRole) : false;
}

/**
 * Middleware factory per controlli permessi granulari
 * @param permission Operazione richiesta
 * @returns Middleware function
 *
 * Utilizzo:
 * router.post('/admissions', requirePermission('admissions.create'), ...)
 */
export function requirePermission(
  permission: keyof typeof PERMISSIONS
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Authentication required'
      });
      return;
    }

    if (!hasPermission(req.user.userRole, permission)) {
      logger.warn(
        `Permission denied for user ${req.user.userEmail}: ${permission}`
      );

      res.status(403).json({
        error: 'FORBIDDEN',
        message: `You do not have permission to ${permission}`,
        permission,
        userRole: req.user.userRole
      });
      return;
    }

    next();
  };
}
export function errorMiddleware(
  error: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const transactionId = req.transactionId || 'unknown';
  const requestInfo = `[${transactionId}] ${req.method} ${req.path}`;

  const databaseError = error as Error & { code?: string };
  const unavailableDatabaseCodes = new Set([
    'ECONNREFUSED',
    'ETIMEDOUT',
    'AUTH_SWITCH_PLUGIN_ERROR',
    'ER_ACCESS_DENIED_ERROR',
    'PROTOCOL_CONNECTION_LOST',
    'PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR'
  ]);

  if (databaseError.code && unavailableDatabaseCodes.has(databaseError.code)) {
    logger.error(`${requestInfo} - Database unavailable`, error);
    res.status(503).json({
      error: 'DATABASE_UNAVAILABLE',
      message: 'Database temporarily unavailable. Verify DB_HOST, DB_PORT, credentials and the MariaDB/MySQL authentication plugin.',
      statusCode: 503
    });
  } else if (isAppError(error)) {
    logger.warn(
      `${requestInfo} - ${error.code} (${error.statusCode}): ${error.message}`
    );

    res.status(error.statusCode).json({
      error: error.code,
      message: error.message,
      statusCode: error.statusCode,
      ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
    });
  } else {
    // Errore non gestito
    logger.error(`${requestInfo} - Unhandled error`, error);

    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message:
        process.env.NODE_ENV === 'production'
          ? 'Internal server error'
          : error.message,
      ...(process.env.NODE_ENV === 'development' && {
        stack: error.stack
      })
    });
  }
}

/**
 * Wrapper per controller asincroni (catch automatico degli errori).
 *
 * Uso: router.get('/', asyncHandler(async (req, res) => { ... }));
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
