import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validation.middleware';
import { UserRole } from '../types';
import * as patientController from '../controllers/patient.controller';
import * as patientValidator from '../validators/patient.validator';
import anamnesisRoutes from './anamnesis.routes';

const router = Router();

router.get('/', authMiddleware, patientController.listPatients);
router.post('/', authMiddleware, validate(patientValidator.createPatientSchema, 'body'), patientController.createPatient);
router.get('/search', authMiddleware, validate(patientValidator.searchPatientSchema, 'query'), patientController.searchByCF);
router.get('/:id', authMiddleware, patientController.getPatient);
router.put('/:id', authMiddleware, validate(patientValidator.updatePatientSchema, 'body'), patientController.updatePatient);
router.delete('/:id', authMiddleware, requireRole(UserRole.ADMIN, UserRole.DIRECTOR), patientController.deletePatient);
router.get('/:id/history', authMiddleware, patientController.getHistory);

// Mount anamnesis subroutes
router.use('/:patientId/anamnesis', anamnesisRoutes);

export default router;
