/**
 * Authentication Service - Business Logic Layer
 * Gestisce login, logout, token refresh
 */

import { 
  hashPassword, 
  comparePassword, 
  validatePasswordStrength 
} from '../utils/password';
import { 
  generateAccessToken, 
  generateRefreshToken, 
  verifyRefreshToken 
} from '../utils/jwt';
import * as userModel from '../models/user.model';
import * as doctorModel from '../models/doctor.model';
import * as specializationModel from '../models/specialization.model';
import { transaction } from '../config/database';
import { 
  AuthenticationError, 
  ValidationError, 
  ConflictError 
} from '../types/errors';
import { JWTPayload, LoginResponse, UserRole, User, UserStatus } from '../types';
import { logger } from '../utils/logger';

/**
 * Login utente con email e password
 * @param email Email utente
 * @param password Password plain text
 * @returns Tokens e dati utente
 */
export async function login(
  email: string,
  password: string
): Promise<LoginResponse> {
  // Validazione input
  if (!email || !password) {
    throw new ValidationError('Email and password required');
  }

  // Trova utente per email
  const user = await userModel.getUserByEmail(email);
  if (!user) {
    logger.warn(`Login attempt with non-existent email: ${email}`);
    throw new AuthenticationError('Invalid email or password');
  }

  // Verifica password
  const isPasswordValid = await comparePassword(password, user.passwordHash);
  if (!isPasswordValid) {
    logger.warn(`Failed login attempt for user: ${email}`);
    throw new AuthenticationError('Invalid email or password');
  }

  // Registra ultimo login
  await userModel.recordLastLogin(user.id);

  const isMedicalRole = user.role === UserRole.DOCTOR || user.role === UserRole.HEAD_DOCTOR;
  const doctor = isMedicalRole ? await doctorModel.getDoctorByUserId(user.id) : null;
  const isInactiveDoctor = isMedicalRole && (
    user.status === UserStatus.INACTIVE || doctor?.isAvailable === false
  );

  // Genera tokens
  const jwtPayload: JWTPayload = {
    userId: user.id,
    email: user.email,
    role: user.role
  };

  const accessToken = generateAccessToken(jwtPayload);
  const refreshToken = generateRefreshToken(jwtPayload);

  logger.info(`✅ User logged in: ${email}`);

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      surname: user.surname,
      role: user.role,
      status: user.status,
      isInactiveDoctor,
      doctorId: doctor?.id
    }
  };
}

/**
 * Refresh access token usando refresh token
 * @param refreshToken Refresh token da usare
 * @returns Nuovo access token
 */
export async function refreshAccessToken(refreshToken: string): Promise<string> {
  if (!refreshToken) {
    throw new ValidationError('Refresh token required');
  }

  // Verifica refresh token
  let payload: JWTPayload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch (error) {
    throw new AuthenticationError('Invalid or expired refresh token');
  }

  // Genera nuovo access token
  const newAccessToken = generateAccessToken({
    userId: payload.userId,
    email: payload.email,
    role: payload.role
  });

  logger.info(`✅ Access token refreshed for user: ${payload.email}`);

  return newAccessToken;
}

/**
 * Registra nuovo utente (admin only function)
 * Validazioni:
 * - Email non deve esistere
 * - Password deve essere forte
 */
export async function registerUser(
  email: string,
  name: string,
  surname: string,
  password: string,
  role: UserRole
): Promise<User> {
  // Validazione input
  if (!email || !name || !surname || !password) {
    throw new ValidationError('All fields required');
  }

  // Valida email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new ValidationError('Invalid email format');
  }

  // Verifica email non esista
  const existingUser = await userModel.getUserByEmail(email);
  if (existingUser) {
    throw new ConflictError(`User with email ${email} already exists`);
  }

  // Valida complessità password
  const passwordValidation = validatePasswordStrength(password);
  if (!passwordValidation.isValid) {
    throw new ValidationError(
      `Password too weak: ${passwordValidation.errors.join(', ')}`
    );
  }

  // Hash password
  const passwordHash = await hashPassword(password);

  // Crea utente
  const user = await userModel.createUser(
    email,
    name,
    surname,
    passwordHash,
    role
  );

  logger.info(`✅ New user registered: ${email} (Role: ${role})`);

  return user;
}

/**
 * Iscrizione nuovo utente (public self-signup)
 * Validazioni:
 * - Email non deve esistere
 * - Password deve essere forte
 * - Ruolo scelto dall'utente tra quelli consentiti
 */
export async function signupUser(
  email: string,
  name: string,
  surname: string,
  password: string,
  role: UserRole,
  doctorData?: {
    phone: string;
    licenseNumber: string;
    specializationId: number;
  }
): Promise<User> {
  // Validazione input
  if (!email || !name || !surname || !password || !role) {
    throw new ValidationError('All fields required');
  }

  const allowedSelfSignupRoles: UserRole[] = [
    UserRole.DIRECTOR,
    UserRole.HEAD_DOCTOR,
    UserRole.DOCTOR,
    UserRole.NURSE,
    UserRole.RECEPTIONIST
  ];

  if (!allowedSelfSignupRoles.includes(role)) {
    throw new ValidationError('Invalid role selected');
  }

  const isMedicalRole = role === UserRole.DOCTOR || role === UserRole.HEAD_DOCTOR;

  if (isMedicalRole && !doctorData) {
    throw new ValidationError('Doctor details are required');
  }

  if (!isMedicalRole && doctorData) {
    throw new ValidationError('Doctor details are only allowed for doctor registration');
  }

  // Valida email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new ValidationError('Invalid email format');
  }

  // Verifica email non esista
  const existingUser = await userModel.getUserByEmail(email);
  if (existingUser) {
    throw new ConflictError(`User with email ${email} already exists`);
  }

  if (doctorData) {
    const specialization = await specializationModel.getSpecializationById(doctorData.specializationId);
    if (!specialization) {
      throw new ValidationError('Invalid specialization selected');
    }

    const doctorConflict = await doctorModel.findDoctorRegistrationConflict(
      email,
      doctorData.licenseNumber
    );
    if (doctorConflict?.email.toLowerCase() === email.toLowerCase()) {
      throw new ConflictError(`Doctor with email ${email} already exists`);
    }
    if (doctorConflict?.license_number === doctorData.licenseNumber) {
      throw new ConflictError('License number already registered');
    }
  }

  // Valida complessità password
  const passwordValidation = validatePasswordStrength(password);
  if (!passwordValidation.isValid) {
    throw new ValidationError(
      `Password too weak: ${passwordValidation.errors.join(', ')}`
    );
  }

  // Hash password
  const passwordHash = await hashPassword(password);

  // Crea account e profilo medico in un'unica transazione.
  const user = await transaction(async (connection) => {
    const createdUser = await userModel.createUser(
      email,
      name,
      surname,
      passwordHash,
      role,
      undefined,
      connection
    );

    if (doctorData) {
      await doctorModel.createDoctor({
        userId: createdUser.id,
        name: `${name} ${surname}`.trim(),
        email,
        phone: doctorData.phone,
        licenseNumber: doctorData.licenseNumber,
        specializationId: doctorData.specializationId,
        isAvailable: true
      }, connection);
    }

    return createdUser;
  });

  logger.info(`✅ New user signed up: ${email} (Role: ${role})`);

  return user;
}

/**
 * Cambia password (richiede password attuale)
 * @param userId ID utente
 * @param currentPassword Password attuale
 * @param newPassword Nuova password
 */
export async function changePassword(
  userId: number,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  // Validazione input
  if (!currentPassword || !newPassword) {
    throw new ValidationError('Current and new password required');
  }

  // Trova utente
  const user = await userModel.getUserById(userId);
  if (!user) {
    throw new Error('User not found');
  }

  // Verifica password attuale
  const isPasswordValid = await comparePassword(
    currentPassword,
    user.passwordHash
  );
  if (!isPasswordValid) {
    throw new AuthenticationError('Current password is incorrect');
  }

  // Valida nuova password
  const passwordValidation = validatePasswordStrength(newPassword);
  if (!passwordValidation.isValid) {
    throw new ValidationError(
      `New password too weak: ${passwordValidation.errors.join(', ')}`
    );
  }

  // Hash nuova password
  const newPasswordHash = await hashPassword(newPassword);

  // Aggiorna
  await userModel.updateUser(userId, { passwordHash: newPasswordHash });

  logger.info(`✅ Password changed for user: ${user.email}`);
}

/**
 * Reset password (admin only)
 * Imposta password temporanea
 */
export async function resetPassword(
  userId: number,
  temporaryPassword: string
): Promise<void> {
  if (!temporaryPassword) {
    throw new ValidationError('Temporary password required');
  }

  const user = await userModel.getUserById(userId);
  if (!user) {
    throw new Error('User not found');
  }

  const passwordHash = await hashPassword(temporaryPassword);
  await userModel.updateUser(userId, { passwordHash });

  logger.info(`✅ Password reset for user: ${user.email}`);
}

/**
 * Logout (principalmente lato client - rimuove tokens)
 * Lato server potrebbe invalidare token (richiede redis/blacklist)
 */
export async function logout(userId: number): Promise<void> {
  const user = await userModel.getUserById(userId);
  if (!user) {
    throw new Error('User not found');
  }

  // TODO: Implementare token blacklist se necessario
  logger.info(`✅ User logged out: ${user.email}`);
}
