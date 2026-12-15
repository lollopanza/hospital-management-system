/**
 * Authentication Controller
 * Gestisce HTTP requests/responses per auth
 */

import { Request, Response } from 'express';
import * as authService from '../services/auth.service';
import { asyncHandler } from '../middleware/error.middleware';
import { logger } from '../utils/logger';

/**
 * POST /api/auth/login
 * Body: { email, password }
 * Response: { accessToken, refreshToken, user }
 */
export const login = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { email, password } = req.body;

    const result = await authService.login(email, password);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: result
    });
  }
);

/**
 * POST /api/auth/refresh
 * Body: { refreshToken }
 * Response: { accessToken }
 */
export const refreshToken = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { refreshToken } = req.body;

    const accessToken = await authService.refreshAccessToken(refreshToken);

    res.status(200).json({
      success: true,
      message: 'Token refreshed',
      data: { accessToken }
    });
  }
);

/**
 * POST /api/auth/register
 * Body: { email, name, surname, password, role }
 * Role only creatable by ADMIN
 * Response: { user }
 */
export const register = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { email, name, surname, password, role } = req.body;

    const user = await authService.registerUser(
      email,
      name,
      surname,
      password,
      role
    );

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        id: user.id,
        email: user.email,
        name: user.name,
        surname: user.surname,
        role: user.role
      }
    });
  }
);

/**
 * POST /api/auth/signup
 * Public endpoint - Self registration
 * Body: { email, name, surname, password, role }
 * Response: { accessToken, refreshToken, user }
 */
export const signup = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { email, name, surname, password, role, phone, licenseNumber, specializationId } = req.body;

    await authService.signupUser(
      email,
      name,
      surname,
      password,
      role,
      role === 'doctor' || role === 'head_doctor'
        ? { phone, licenseNumber, specializationId }
        : undefined
    );

    const result = await authService.login(email, password);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: result
    });
  }
);

/**
 * POST /api/auth/change-password
 * Requires: Authentication
 * Body: { currentPassword, newPassword }
 * Response: { message }
 */
export const changePassword = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { currentPassword, newPassword } = req.body;

    await authService.changePassword(
      req.user.userId,
      currentPassword,
      newPassword
    );

    res.status(200).json({
      success: true,
      message: 'Password changed successfully'
    });
  }
);

/**
 * POST /api/auth/logout
 * Requires: Authentication
 * Response: { message }
 */
export const logout = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    await authService.logout(req.user.userId);

    res.status(200).json({
      success: true,
      message: 'Logout successful'
    });
  }
);

/**
 * GET /api/auth/me
 * Requires: Authentication
 * Response: { user }
 */
export const getCurrentUser = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        userId: req.user.userId,
        email: req.user.userEmail,
        role: req.user.userRole,
        status: req.user.userStatus,
        isInactiveDoctor: req.user.isInactiveDoctor,
        doctorId: req.user.doctorId
      }
    });
  }
);
