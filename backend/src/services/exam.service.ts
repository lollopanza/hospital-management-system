import { pool } from '../config/database';
import { logger } from '../utils/logger';
import * as examTypeModel from '../models/exam-type.model';
import * as examRequestModel from '../models/exam-request.model';
import * as examResultModel from '../models/exam-result.model';
import * as patientModel from '../models/patient.model';
import * as doctorModel from '../models/doctor.model';
import { getPatientEligibleForClinicalActivity } from './patient-eligibility.service';
import { ConflictError, ValidationError } from '../types/errors';

export interface PrescribeExamInput {
  patientId: number;
  examTypeId: number;
  requestedBy: number; // Doctor ID
  notes?: string;
}

export interface RecordExamResultInput {
  requestId: number;
  value: string;
  interpretation: examResultModel.ResultInterpretation;
  notes?: string;
  items?: examResultModel.ExamResultItemInput[];
  performedByUserId?: number;
}

function numericReference(value?: string): number | undefined {
  if (!value?.trim()) return undefined;
  const parsed = Number(value.trim());
  return Number.isFinite(parsed) ? parsed : undefined;
}

function validateReferenceRange(referenceMin?: string, referenceMax?: string) {
  const numericMin = numericReference(referenceMin);
  const numericMax = numericReference(referenceMax);
  if (numericMin !== undefined && numericMax !== undefined && numericMin > numericMax) {
    throw new ValidationError(
      'Il valore minimo di riferimento non può superare quello massimo',
      'INVALID_EXAM_REFERENCE_RANGE'
    );
  }
}

export class ExamService {
  static async createExamType(input: {
    name: string;
    description?: string;
    cost: number;
    executionTimeMinutes: number;
    referenceValuesMin?: string;
    referenceValuesMax?: string;
    unit?: string;
    normalRange?: string;
  }) {
    const referenceValuesMin = input.referenceValuesMin?.trim() || undefined;
    const referenceValuesMax = input.referenceValuesMax?.trim() || undefined;
    validateReferenceRange(referenceValuesMin, referenceValuesMax);

    if (await examTypeModel.getExamTypeByName(input.name)) {
      throw new ConflictError(`Exam type ${input.name.trim()} already exists`);
    }

    return examTypeModel.createExamType(
      input.name,
      input.cost,
      input.executionTimeMinutes,
      input.description,
      referenceValuesMin,
      referenceValuesMax,
      input.unit,
      input.normalRange
    );
  }

  /**
   * Prescribe an exam for a patient
   */
  static async prescribeExam(input: PrescribeExamInput) {
    const conn = await pool!.getConnection();

    try {
      await conn.beginTransaction();

      // Step 1: Verify patient exists
      await getPatientEligibleForClinicalActivity(input.patientId);
      logger.info(`Patient verified: ${input.patientId}`);

      // Step 2: Verify exam type exists
      const examType = await examTypeModel.getExamTypeById(input.examTypeId);
      if (!examType) {
        throw new Error(`Exam type ${input.examTypeId} not found`);
      }
      logger.info(`Exam type verified: ${input.examTypeId} - ${examType.name}`);

      // Step 3: Verify doctor exists and is active
      const doctor = await doctorModel.getDoctorById(input.requestedBy);
      if (!doctor) {
        throw new Error(`Doctor ${input.requestedBy} not found`);
      }
      if (!doctor.isAvailable) {
        throw new Error(`Doctor ${input.requestedBy} is not active and cannot prescribe exams`);
      }
      logger.info(`Doctor verified: ${input.requestedBy}`);

      // Step 4: Create exam request
      const examRequest = await examRequestModel.createExamRequest(
        input.patientId,
        input.examTypeId,
        input.requestedBy,
        input.notes,
        conn
      );

      await conn.commit();
      logger.info(`Exam prescribed successfully: request ${examRequest.id}`);

      return {
        id: examRequest.id,
        patientId: examRequest.patient_id,
        examTypeId: examRequest.exam_type_id,
        examTypeName: examType.name,
        requestedBy: examRequest.requested_by,
        requestDate: examRequest.request_date,
        status: examRequest.status
      };
    } catch (error) {
      await conn.rollback();
      logger.error(`Failed to prescribe exam: ${error}`);
      throw error;
    } finally {
      conn.release();
    }
  }

  /**
   * Record exam result
   */
  static async recordResult(input: RecordExamResultInput) {
    const conn = await pool!.getConnection();

    try {
      await conn.beginTransaction();

      // Step 1: Get exam request
      const examRequest = await examRequestModel.getExamRequestById(input.requestId, conn);
      if (!examRequest) {
        throw new Error(`Exam request ${input.requestId} not found`);
      }
      logger.info(`Exam request found: ${input.requestId}`);

      // Step 2: Verify request is not already completed
      if (examRequest.status === examRequestModel.ExamRequestStatus.COMPLETED) {
        throw new Error(`Exam request ${input.requestId} is already completed`);
      }

      const catalogReferenceMin = examRequest.exam_reference_min?.trim() || undefined;
      const catalogReferenceMax = examRequest.exam_reference_max?.trim() || undefined;
      const submittedItems: examResultModel.ExamResultItemInput[] = input.items?.length
        ? input.items
        : [{
            analyteName: 'Result',
            textValue: input.value,
            interpretation: input.interpretation,
            notes: input.notes
          }];
      const normalizedItems = submittedItems.map((item) => {
        const referenceMin = (catalogReferenceMin ?? item.referenceMin?.trim()) || undefined;
        const referenceMax = (catalogReferenceMax ?? item.referenceMax?.trim()) || undefined;

        validateReferenceRange(referenceMin, referenceMax);

        return { ...item, referenceMin, referenceMax };
      });

      // Step 3: Check if result already exists for this request
      let resultData: any;
      const existingResult = await examResultModel.getExamResultByRequestId(input.requestId, conn);
      if (existingResult) {
        // Update existing result
        const updatedResult = await examResultModel.updateExamResult(
          existingResult.id,
          input.value,
          input.interpretation,
          input.notes,
          normalizedItems,
          input.performedByUserId,
          conn
        );
        logger.info(`Exam result updated: ${existingResult.id}`);
        resultData = updatedResult;
      } else {
        // Create new result
        const newResult = await examResultModel.createExamResult(
          input.requestId,
          input.value,
          input.interpretation,
          input.notes,
          normalizedItems,
          input.performedByUserId,
          conn
        );
        logger.info(`Exam result created: ${newResult.id}`);
        resultData = newResult;
      }

      // Step 4: Update exam request status to COMPLETED
      await examRequestModel.updateExamRequestStatus(
        input.requestId,
        examRequestModel.ExamRequestStatus.COMPLETED,
        undefined,
        conn
      );

      await conn.commit();
      logger.info(`Exam result recorded successfully for request ${input.requestId}`);

      return {
        id: resultData!.id,
        requestId: resultData!.request_id,
        value: resultData!.value,
        interpretation: resultData!.interpretation,
        items: resultData!.items,
        executedDate: resultData!.executed_date,
        status: examRequestModel.ExamRequestStatus.COMPLETED
      };
    } catch (error) {
      await conn.rollback();
      logger.error(`Failed to record exam result: ${error}`);
      throw error;
    } finally {
      conn.release();
    }
  }

  /**
   * Get exam request detail
   */
  static async getExamRequest(requestId: number) {
    const request = await examRequestModel.getExamRequestById(requestId);
    if (!request) {
      throw new Error(`Exam request ${requestId} not found`);
    }

    // Try to get associated result
    const result = await examResultModel.getExamResultByRequestId(requestId);

    return {
      request: {
        id: request.id,
        patientId: request.patient_id,
        patientName: request.patient_name,
        examTypeId: request.exam_type_id,
        examTypeName: request.exam_type_name,
        examCost: request.exam_cost,
        requestedBy: request.requested_by,
        doctorName: request.doctor_name,
        requestDate: request.request_date,
        status: request.status,
        notes: request.notes,
        referenceValuesMin: request.exam_reference_min?.trim() || undefined,
        referenceValuesMax: request.exam_reference_max?.trim() || undefined,
        unit: request.exam_unit || undefined,
        normalRange: request.exam_normal_range || undefined
      },
      result: result ? {
        id: result.id,
        value: result.value,
        interpretation: result.interpretation,
        executedDate: result.executed_date,
        notes: result.notes
        ,items: result.items
      } : null
    };
  }

  /**
   * Get pending exams for a patient
   */
  static async getPendingExamsByPatient(patientId: number) {
    // Verify patient exists
    const patient = await patientModel.getPatientById(patientId);
    if (!patient) {
      throw new Error(`Patient ${patientId} not found`);
    }

    logger.info(`Fetching pending exams for patient ${patientId}`);

    const requests = await examRequestModel.getPendingExamRequests(patientId);

    return {
      patientId,
      patientName: patient.name,
      pendingExams: requests.map((req) => ({
        id: req.id,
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
      })),
      totalPending: requests.length
    };
  }

  /**
   * Get exam history for a patient
   */
  static async getExamHistory(patientId: number) {
    // Verify patient exists
    const patient = await patientModel.getPatientById(patientId);
    if (!patient) {
      throw new Error(`Patient ${patientId} not found`);
    }

    logger.info(`Fetching exam history for patient ${patientId}`);

    const requests = await examRequestModel.getExamRequestsByPatient(patientId);
    const results = await examResultModel.getExamResultsByPatient(patientId);

    // Create history entries with results where available
    const history = requests.map((req) => {
      const result = results.find((r) => r.request_id === req.id);
      return {
        requestId: req.id,
        examTypeId: req.exam_type_id,
        examTypeName: req.exam_type_name,
        examCost: req.exam_cost,
        requestedBy: req.requested_by,
        doctorName: req.doctor_name,
        requestDate: req.request_date,
        status: req.status,
        result: result ? {
          id: result.id,
          value: result.value,
          interpretation: result.interpretation,
          executedDate: result.executed_date,
          normalRange: result.normal_range,
          unit: result.exam_unit
          ,items: result.items
        } : null
      };
    });

    return {
      patientId,
      patientName: patient.name,
      totalExams: history.length,
      completedExams: history.filter((h) => h.result).length,
      history
    };
  }

  /**
   * Cancel an exam request
   */
  static async cancelExamRequest(requestId: number, reason?: string) {
    const request = await examRequestModel.getExamRequestById(requestId);
    if (!request) {
      throw new Error(`Exam request ${requestId} not found`);
    }

    if (request.status === examRequestModel.ExamRequestStatus.COMPLETED) {
      throw new Error(`Cannot cancel a completed exam request`);
    }

    logger.info(`Cancelling exam request ${requestId}`);

    const result = await examRequestModel.cancelExamRequest(requestId, reason);

    return {
      id: result!.id,
      status: result!.status,
      cancelledAt: new Date()
    };
  }

  /**
   * Get exam catalog
   */
  static async getExamCatalog() {
    const examTypes = await examTypeModel.listExamTypes();

    return {
      totalExams: examTypes.length,
      exams: examTypes.map((exam) => ({
        id: exam.id,
        name: exam.name,
        description: exam.description,
        cost: exam.cost,
        executionTimeMinutes: exam.executionTimeMinutes,
        unit: exam.unit,
        normalRange: exam.normalRange,
        referenceValuesMin: exam.referenceValuesMin?.trim() || undefined,
        referenceValuesMax: exam.referenceValuesMax?.trim() || undefined
      }))
    };
  }
}
