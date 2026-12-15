import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';
import { UserRole } from '../types';
import * as wardController from '../controllers/ward.controller';

const router = Router();

router.get('/', authMiddleware, wardController.listWards);
router.post('/', authMiddleware, wardController.createWard);
router.get('/:id', authMiddleware, wardController.getWard);
router.put(
  '/:id/capacity',
  authMiddleware,
  requireRole(UserRole.ADMIN, UserRole.HEAD_DOCTOR),
  wardController.increaseWardCapacity
);
router.put('/:id/head-doctor', authMiddleware, wardController.setHeadDoctor);

// Doctor assignments to ward
router.post('/:id/doctors', authMiddleware, wardController.assignDoctorToWard);
router.delete('/:id/doctors', authMiddleware, wardController.removeDoctorFromWard);
router.get('/:id/doctors', authMiddleware, wardController.getDoctorsForWard);

export default router;
