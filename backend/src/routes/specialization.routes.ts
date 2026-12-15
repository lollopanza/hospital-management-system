import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';
import { UserRole } from '../types';
import * as specializationController from '../controllers/specialization.controller';

const router = Router();

// Il catalogo serve anche al form pubblico di registrazione dei medici.
router.get('/', specializationController.listSpecializations);
router.get('/:id', authMiddleware, specializationController.getSpecialization);
router.post('/', authMiddleware, requireRole(UserRole.ADMIN, UserRole.DIRECTOR, UserRole.HEAD_DOCTOR), specializationController.createSpecialization);

export default router;
