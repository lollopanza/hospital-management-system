/**
 * Utilities per JWT token management
 * Sign, verify, refresh tokens
 */

import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { JWTPayload } from '../types';
import { logger } from './logger';

/**
 * Genera access token JWT
 * @param payload Dati da includere nel token
 * @returns Token firmato
 */
export function generateAccessToken(payload: JWTPayload): string {
  try {
    return jwt.sign(payload, env.jwt.secret as jwt.Secret, {
      expiresIn: env.jwt.expiration,
      algorithm: 'HS256'
    } as jwt.SignOptions);
  } catch (error) {
    logger.error('Failed to generate access token', error);
    throw error;
  }
}

/**
 * Genera refresh token JWT (durata più lunga)
 * @param payload Dati da includere nel token
 * @returns Token firmato
 */
export function generateRefreshToken(payload: JWTPayload): string {
  try {
    return jwt.sign(payload, env.jwt.refreshSecret as jwt.Secret, {
      expiresIn: env.jwt.refreshExpiration,
      algorithm: 'HS256'
    } as jwt.SignOptions);
  } catch (error) {
    logger.error('Failed to generate refresh token', error);
    throw error;
  }
}

/**
 * Verifica e decoda access token
 * @param token Token da verificare
 * @returns Payload decodificato
 * @throws Error se token invalid/expired
 */
export function verifyAccessToken(token: string): JWTPayload {
  try {
    const payload = jwt.verify(token, env.jwt.secret, {
      algorithms: ['HS256']
    }) as JWTPayload;

    return payload;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new Error('Access token expired');
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new Error('Invalid access token');
    }
    throw error;
  }
}

/**
 * Verifica e decoda refresh token
 * @param token Token da verificare
 * @returns Payload decodificato
 * @throws Error se token invalid/expired
 */
export function verifyRefreshToken(token: string): JWTPayload {
  try {
    const payload = jwt.verify(token, env.jwt.refreshSecret, {
      algorithms: ['HS256']
    }) as JWTPayload;

    return payload;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new Error('Refresh token expired');
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new Error('Invalid refresh token');
    }
    throw error;
  }
}

/**
 * Estrai token dall'header Authorization
 * Formato: "Bearer <token>"
 * @param authHeader Authorization header
 * @returns Token o null
 */
export function extractTokenFromHeader(authHeader?: string): string | null {
  if (!authHeader) {
    return null;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }

  return parts[1];
}