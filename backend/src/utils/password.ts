/**
 * Utilities per password hashing e verifica
 * Utilizza bcryptjs per security
 */

import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { logger } from './logger';

/**
 * Hash password con bcrypt
 * @param password Plain text password
 * @returns Password hash
 * @throws Error se hashing fallisce
 */
export async function hashPassword(password: string): Promise<string> {
  try {
    const salt = await bcrypt.genSalt(env.security.bcryptRounds);
    const hash = await bcrypt.hash(password, salt);
    return hash;
  } catch (error) {
    logger.error('Password hashing failed', error);
    throw error;
  }
}

/**
 * Verifica password contro hash
 * @param password Plain text password to verify
 * @param hash Stored password hash
 * @returns true se password matches
 */
export async function comparePassword(
  password: string,
  hash: string
): Promise<boolean> {
  try {
    return await bcrypt.compare(password, hash);
  } catch (error) {
    logger.error('Password comparison failed', error);
    return false;
  }
}

/**
 * Valida complessità password
 * Requisiti:
 * - Minimo 8 caratteri
 * - Almeno 1 maiuscola
 * - Almeno 1 minuscola
 * - Almeno 1 numero
 */
export function validatePasswordStrength(password: string): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (password.length < 8) {
    errors.push('Password must be at least 8 characters');
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }

  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }

  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}