/**
 * Bed Routes
 * Endpoints per bed management
 */

import { Router } from 'express';
import * as bedController from '../controllers/bed.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { validate } from '../middleware/validation.middleware';
import * as bedValidator from '../validators/bed.validator';
import { requireRole } from '../middleware/rbac.middleware';
import { UserRole } from '../types';

const router = Router();

/**
 * Require authentication for all bed endpoints
 */
router.use(authMiddleware);

/**
 * GET /api/beds/ward/:wardId
 * Get all beds in a ward
 */
router.get('/ward/:wardId', bedController.getBedsByWard);

/**
 * GET /api/beds/ward/:wardId/available
 * Get available beds and occupancy stats
 */
router.get('/ward/:wardId/available', bedController.getAvailableBeds);

/**
 * GET /api/beds/ward/:wardId/occupancy
 * Get occupancy stats for ward
 */
router.get('/ward/:wardId/occupancy', bedController.getWardOccupancy);

/**
 * POST /api/beds
 * Create new bed
 */
router.post(
  '/',
  validate(bedValidator.createBedSchema, 'body'),
  bedController.createBed
);

/**
 * GET /api/beds/:id
 * Get bed detail with current patient
 */
router.get('/:id', bedController.getBedDetail);

/**
 * PUT /api/beds/:id/status
 * Update bed status
 */
router.put(
  '/:id/status',
  requireRole(UserRole.ADMIN, UserRole.HEAD_DOCTOR),
  validate(bedValidator.updateBedStatusSchema, 'body'),
  bedController.updateBedStatus
);

/**
 * GET /api/beds/:id/history
 * Get assignment history for bed
 */
router.get('/:id/history', bedController.getBedHistory);

/**
 * POST /api/beds/:bedId/allocate
 * Allocate bed to patient
 */
router.post(
  '/:bedId/allocate',
  validate(bedValidator.allocateBedSchema, 'body'),
  bedController.allocateBed
);

/**
 * POST /api/beds/:bedId/deallocate
 * Deallocate bed (patient discharged)
 */
router.post('/:bedId/deallocate', bedController.deallocateBed);

/**
 * POST /api/beds/:bedId/transfer
 * Transfer patient to different bed/ward
 */
router.post(
  '/:bedId/transfer',
  validate(bedValidator.allocateBedSchema, 'body'),
  bedController.transferPatient
);

export default router;
