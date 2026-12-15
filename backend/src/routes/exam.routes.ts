import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';
import { validate } from '../middleware/validation.middleware';
import { UserRole } from '../types';
import * as examController from '../controllers/exam.controller';
import * as examValidator from '../validators/exam.validator';

// Router for exam types at /api/exam-types
const examTypesRouter = Router();

/**
 * GET /api/exam-types
 * Get exam types catalog (all authenticated users)
 */
examTypesRouter.get('/', authMiddleware, examController.getExamTypes);
examTypesRouter.post(
  '/',
  authMiddleware,
  requireRole(UserRole.HEAD_DOCTOR, UserRole.DIRECTOR, UserRole.ADMIN),
  validate(examValidator.createExamTypeSchema, 'body'),
  examController.createExamType
);

// Router for exam requests at /api/exam-requests
const examRequestsRouter = Router();

/**
 * POST /api/exam-requests
 * Prescribe exam for patient (Doctor, Head Doctor, Admin)
 */
examRequestsRouter.post(
  '/',
  authMiddleware,
  requireRole(UserRole.DOCTOR, UserRole.HEAD_DOCTOR, UserRole.ADMIN),
  validate(examValidator.prescribeExamSchema, 'body'),
  examController.prescribeExam
);

/**
 * GET /api/exam-requests
 * List exam requests (with optional filters)
 */
examRequestsRouter.get('/', authMiddleware, examController.getPendingExams);

/**
 * GET /api/exam-requests/:id
 * Get exam request detail (all authenticated users)
 */
examRequestsRouter.get('/:id', authMiddleware, examController.getExamRequest);

/**
 * PUT /api/exam-requests/:id/result
 * Record exam result (Doctor, Head Doctor, Admin, Lab Staff)
 */
examRequestsRouter.put(
  '/:id/result',
  authMiddleware,
  requireRole(UserRole.DOCTOR, UserRole.HEAD_DOCTOR, UserRole.ADMIN),
  validate(examValidator.recordResultSchema, 'body'),
  examController.recordResult
);

/**
 * DELETE /api/exam-requests/:id
 * Cancel exam request (Doctor, Head Doctor, Admin)
 */
examRequestsRouter.delete(
  '/:id',
  authMiddleware,
  requireRole(UserRole.DOCTOR, UserRole.HEAD_DOCTOR, UserRole.ADMIN),
  validate(examValidator.cancelExamSchema, 'body'),
  examController.cancelExam
);

// Router for patient exams at /api/patients/:id/...
const patientExamsRouter = Router();

/**
 * GET /api/patients/:id/exams
 * Get patient exam history (all authenticated users)
 */
patientExamsRouter.get('/:id/exams', authMiddleware, examController.getPatientExams);

/**
 * GET /api/patients/:id/pending-exams
 * Get pending exams for patient (all authenticated users)
 */
patientExamsRouter.get('/:id/pending-exams', authMiddleware, examController.getPatientPendingExams);

export { examTypesRouter, examRequestsRouter, patientExamsRouter };
export default examRequestsRouter;
