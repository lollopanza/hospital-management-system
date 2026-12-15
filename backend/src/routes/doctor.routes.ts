import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';
import { UserRole } from '../types';
import * as doctorController from '../controllers/doctor.controller';

const router = Router();

router.get('/', authMiddleware, doctorController.listDoctors);
router.post('/', authMiddleware, requireRole(UserRole.ADMIN), doctorController.createDoctor);

router.get('/by-specialization/:specId', authMiddleware, doctorController.getBySpecialization);

router.get('/:id/wards', authMiddleware, doctorController.getWardsForDoctor);
router.patch(
  '/:id/status',
  authMiddleware,
  requireRole(UserRole.ADMIN, UserRole.DIRECTOR, UserRole.HEAD_DOCTOR),
  doctorController.updateDoctorStatus
);
router.put('/:id/assign-ward', authMiddleware, doctorController.assignWard);

router.get('/:id', authMiddleware, doctorController.getDoctor);
router.put('/:id', authMiddleware, requireRole(UserRole.ADMIN, UserRole.DIRECTOR, UserRole.HEAD_DOCTOR), doctorController.updateDoctor);
router.delete('/:id', authMiddleware, requireRole(UserRole.ADMIN, UserRole.DIRECTOR), doctorController.deleteDoctor);

export default router;
