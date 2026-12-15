/**
 * Authentication Routes
 * Definisce tutti gli endpoint auth
 */

import { Router } from 'express';
import { validate } from '../middleware/validation.middleware';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';
import * as authController from '../controllers/auth.controller';
import * as authValidator from '../validators/auth.validator';
import { UserRole } from '../types';

const router = Router();

/**
 * POST /api/auth/login
 * Public endpoint
 * Valida email/password, ritorna JWT tokens
 */
router.post(
  '/login',
  validate(authValidator.loginSchema, 'body'),
  authController.login
);

/**
 * POST /api/auth/signup
 * Public endpoint
 * Self-registration endpoint - disponibile a tutti
 * Registra nuovo utente con ruolo default DOCTOR
 */
router.post(
  '/signup',
  validate(authValidator.signupSchema, 'body'),
  authController.signup
);

/**
 * POST /api/auth/refresh
 * Public endpoint
 * Refresh access token usando refresh token
 */
router.post(
  '/refresh',
  validate(authValidator.refreshTokenSchema, 'body'),
  authController.refreshToken
);

/**
 * POST /api/auth/register
 * Admin only
 * Registra nuovo utente nel sistema
 */
router.post(
  '/register',
  authMiddleware,
  requireRole(UserRole.ADMIN),
  validate(authValidator.registerSchema, 'body'),
  authController.register
);

/**
 * POST /api/auth/change-password
 * Authenticated users
 * Cambia password utente attuale
 */
router.post(
  '/change-password',
  authMiddleware,
  validate(authValidator.changePasswordSchema, 'body'),
  authController.changePassword
);

/**
 * POST /api/auth/logout
 * Authenticated users
 * Effettua logout dell'utente
 */
router.post('/logout', authMiddleware, authController.logout);

/**
 * GET /api/auth/me
 * Authenticated users
 * Ritorna dati dell'utente attuale
 */
router.get('/me', authMiddleware, authController.getCurrentUser);

export default router;