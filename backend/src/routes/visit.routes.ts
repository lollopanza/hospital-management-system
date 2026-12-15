import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validation.middleware';
import { UserRole } from '../types';
import * as visitController from '../controllers/visit.controller';
import * as visitValidator from '../validators/visit.validator';

const router = Router();

/**
 * POST /api/visits
 * Schedule a new visit (Doctor, Head Doctor, Admin, Receptionist can schedule)
 */
router.post(
  '/',
  authMiddleware,
  requireRole(UserRole.DOCTOR, UserRole.HEAD_DOCTOR, UserRole.ADMIN, UserRole.RECEPTIONIST),
  validate(visitValidator.scheduleVisitSchema, 'body'),
  visitController.scheduleVisit
);

/**
 * GET /api/visits
 * List visits with optional filters (all authenticated users)
 */
router.get('/', authMiddleware, visitController.listVisits);

/**
 * GET /api/visits/:id
 * Get visit detail (all authenticated users)
 */
router.get('/:id', authMiddleware, visitController.getVisitDetail);

/**
 * PUT /api/visits/:id
 * Record visit outcome (Doctor, Head Doctor, Admin)
 */
router.put(
  '/:id',
  authMiddleware,
  requireRole(UserRole.DOCTOR, UserRole.HEAD_DOCTOR, UserRole.ADMIN),
  validate(visitValidator.recordOutcomeSchema, 'body'),
  visitController.recordVisitOutcome
);

/**
 * DELETE /api/visits/:id
 * Cancel a visit (Doctor, Head Doctor, Admin, Receptionist)
 */
router.delete(
  '/:id',
  authMiddleware,
  requireRole(UserRole.DOCTOR, UserRole.HEAD_DOCTOR, UserRole.ADMIN, UserRole.RECEPTIONIST),
  validate(visitValidator.cancelVisitSchema, 'body'),
  visitController.cancelVisit
);

/**
 * GET /api/doctors/:id/schedule
 * Get doctor's schedule for a specific date
 */
router.get(
  '/doctors/:id/schedule',
  authMiddleware,
  visitController.getDoctorSchedule
);

/**
 * GET /api/doctors/:id/available-slots
 * Get available time slots for a doctor on a specific date
 */
router.get(
  '/doctors/:id/available-slots',
  authMiddleware,
  visitController.getAvailableSlots
);

/**
 * GET /api/patients/:id/visits
 * Get patient's visit history
 */
router.get(
  '/patients/:id/visits',
  authMiddleware,
  visitController.getPatientVisitHistory
);

export default router;
