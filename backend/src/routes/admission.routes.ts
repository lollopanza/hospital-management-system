/**
 * Admission Routes
 * Endpoints per admission management
 */

import { Router } from 'express';
import * as admissionController from '../controllers/admission.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';
import { UserRole } from '../types';
import { validate } from '../middleware/validation.middleware';
import * as admissionValidator from '../validators/admission.validator';

const router = Router();

/**
 * Require authentication for all admission endpoints
 */
router.use(authMiddleware);

/**
 * POST /api/admissions
 * Admit patient - requires DOCTOR or ADMIN
 */
router.post(
  '/',
  requireRole(UserRole.DOCTOR, UserRole.HEAD_DOCTOR, UserRole.ADMIN),
  validate(admissionValidator.admitPatientSchema, 'body'),
  admissionController.admitPatient
);

/**
 * GET /api/admissions
 * List admissions - accessible to all authenticated users
 */
router.get('/', admissionController.listAdmissions);

/**
 * GET /api/admissions/:id
 * Get admission detail
 */
router.get('/:id', admissionController.getAdmissionDetail);

/**
 * PUT /api/admissions/:id/discharge
 * Discharge patient - requires DOCTOR or ADMIN
 */
router.put(
  '/:id/discharge',
  requireRole(UserRole.DOCTOR, UserRole.HEAD_DOCTOR, UserRole.ADMIN),
  validate(admissionValidator.dischargePatientSchema, 'body'),
  admissionController.dischargePatient
);

/**
 * PUT /api/admissions/:id/transfer
 * Transfer patient - requires HEAD_DOCTOR or ADMIN
 */
router.put(
  '/:id/transfer',
  requireRole(UserRole.HEAD_DOCTOR, UserRole.ADMIN),
  validate(admissionValidator.transferPatientSchema, 'body'),
  admissionController.transferPatient
);

export default router;
