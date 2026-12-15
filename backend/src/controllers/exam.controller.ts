import { Request, Response, NextFunction } from 'express';
import { ExamService } from '../services/exam.service';
import { logger } from '../utils/logger';
import * as examRequestModel from '../models/exam-request.model';

/**
 * Get exam types catalog
 */
export const getExamTypes = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await ExamService.getExamCatalog();

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

export const createExamType = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const examType = await ExamService.createExamType(req.body);
    res.status(201).json({
      success: true,
      message: 'Exam type created successfully',
      data: examType
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Prescribe exam for patient
 */
export const prescribeExam = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { patientId, examTypeId, requestedBy, notes } = req.body;

    const result = await ExamService.prescribeExam({
      patientId,
      examTypeId,
      requestedBy,
      notes
    });

    logger.info(`Exam prescribed: ${result.id}`);
    res.status(201).json({
      success: true,
      message: 'Exam prescribed successfully',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get exam request detail
 */
export const getExamRequest = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const requestId = parseInt(id, 10);

    if (isNaN(requestId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid exam request ID'
      });
    }

    const result = await ExamService.getExamRequest(requestId);

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Record exam result
 */
export const recordResult = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const requestId = parseInt(id, 10);
    const { value, interpretation, notes, items } = req.body;

    if (isNaN(requestId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid exam request ID'
      });
    }

    const result = await ExamService.recordResult({
      requestId,
      value,
      interpretation,
      notes,
      items,
      performedByUserId: req.user?.userId
    });

    logger.info(`Exam result recorded: ${result.id}`);
    res.status(200).json({
      success: true,
      message: 'Exam result recorded successfully',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get patient's exams
 */
export const getPatientExams = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const patientId = parseInt(id, 10);

    if (isNaN(patientId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid patient ID'
      });
    }

    const result = await ExamService.getExamHistory(patientId);

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get pending exam requests
 */
export const getPendingExams = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { patientId } = req.query;

    let requests;

    if (req.user?.isInactiveDoctor && req.user.doctorId && req.user.doctorDeactivatedAt) {
      requests = await examRequestModel.getPendingExamRequests(
        undefined,
        req.user.doctorId,
        req.user.doctorDeactivatedAt
      );
    } else if (patientId && typeof patientId === 'string') {
      const patientIdNum = parseInt(patientId, 10);
      if (isNaN(patientIdNum)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid patient ID'
        });
      }
      requests = await examRequestModel.getPendingExamRequests(patientIdNum);
    } else {
      requests = await examRequestModel.getPendingExamRequests();
    }

    res.status(200).json({
      success: true,
      count: requests.length,
      data: requests.map((req) => ({
        id: req.id,
        patientId: req.patient_id,
        patientName: req.patient_name,
        examTypeId: req.exam_type_id,
        examTypeName: req.exam_type_name,
        examCost: req.exam_cost,
        requestedBy: req.requested_by,
        doctorName: req.doctor_name,
        requestDate: req.request_date,
        status: req.status,
        referenceValuesMin: req.exam_reference_min?.trim() || undefined,
        referenceValuesMax: req.exam_reference_max?.trim() || undefined,
        unit: req.exam_unit || undefined,
        normalRange: req.exam_normal_range || undefined
      }))
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Cancel exam request
 */
export const cancelExam = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const requestId = parseInt(id, 10);

    if (isNaN(requestId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid exam request ID'
      });
    }

    const result = await ExamService.cancelExamRequest(requestId, reason);

    logger.info(`Exam request cancelled: ${requestId}`);
    res.status(200).json({
      success: true,
      message: 'Exam request cancelled successfully',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get pending exams for patient
 */
export const getPatientPendingExams = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const patientId = parseInt(id, 10);

    if (isNaN(patientId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid patient ID'
      });
    }

    const result = await ExamService.getPendingExamsByPatient(patientId);

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};
