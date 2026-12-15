import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';
import { UserRole } from '../types';
import * as reportController from '../controllers/report.controller';

const router = Router();

/**
 * GET /api/reports/ward-occupancy
 * Get real-time ward occupancy report (Doctor and above)
 */
router.get(
  '/ward-occupancy',
  authMiddleware,
  requireRole(
    UserRole.DOCTOR,
    UserRole.HEAD_DOCTOR,
    UserRole.DIRECTOR,
    UserRole.ADMIN
  ),
  reportController.getWardOccupancy
);

/**
 * GET /api/reports/admissions
 * Get admission statistics (Director and Admin only)
 */
router.get(
  '/admissions',
  authMiddleware,
  requireRole(UserRole.DIRECTOR, UserRole.ADMIN),
  reportController.getAdmissionStatistics
);

/**
 * GET /api/reports/exams
 * Get exam statistics (Head Doctor and above)
 */
router.get(
  '/exams',
  authMiddleware,
  requireRole(
    UserRole.HEAD_DOCTOR,
    UserRole.DIRECTOR,
    UserRole.ADMIN
  ),
  reportController.getExamStatistics
);

/**
 * GET /api/reports/patient-demographics
 * Get patient demographics (Director and Admin only)
 */
router.get(
  '/patient-demographics',
  authMiddleware,
  requireRole(UserRole.DIRECTOR, UserRole.ADMIN),
  reportController.getPatientDemographics
);

/**
 * GET /api/reports/doctor-performance
 * Get doctor performance metrics (Director and Admin only)
 */
router.get(
  '/doctor-performance',
  authMiddleware,
  requireRole(UserRole.DIRECTOR, UserRole.ADMIN),
  reportController.getDoctorPerformance
);

/**
 * GET /api/reports/active-admissions
 * Get active admissions by ward (Doctor and above)
 */
router.get(
  '/active-admissions',
  authMiddleware,
  requireRole(
    UserRole.DOCTOR,
    UserRole.HEAD_DOCTOR,
    UserRole.DIRECTOR,
    UserRole.ADMIN
  ),
  reportController.getActiveAdmissionsByWard
);

/**
 * GET /api/reports/dashboard
 * Get combined dashboard with all key metrics (Director and Admin only)
 */
router.get(
  '/dashboard',
  authMiddleware,
  requireRole(UserRole.DIRECTOR, UserRole.ADMIN),
  reportController.getDashboard
);
router.get(
    '/ward-bed-status',
  authMiddleware,
  requireRole(UserRole.ADMIN, UserRole.DIRECTOR),
  reportController.getWardBedStatus
    );
export default router;
