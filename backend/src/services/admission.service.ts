/**
 * Admission Service - ORCHESTRATOR
 * Coordina l'intero flusso di ricovero/dimissione/trasferimento
 */

import { pool } from '../config/database';
import { logger } from '../utils/logger';
import { BedAllocationService } from './bed-allocation.service';
import * as admissionModel from '../models/admission.model';
import * as patientModel from '../models/patient.model';
import * as assignmentModel from '../models/bed-assignment.model';
import { Admission, AdmissionStatus, DischargeOutcome } from '../models/admission.model';
import { ConflictError, NotFoundError, ValidationError } from '../types/errors';

export interface AdmitPatientInput {
  patientId: string;
  doctorId: string;
  wardId: string;
  reason: string;
  diagnosis?: string;
  notes?: string;
}

export interface DischargePatientInput {
  admissionId: string;
  outcome: DischargeOutcome;
  notes?: string;
  dischargeDate?: Date;
}

export interface TransferPatientInput {
  admissionId: string;
  newWardId: string;
  reason?: string;
  force?: boolean;
}

export class AdmissionService {
  /**
   * ADMIT PATIENT - Orchestrates multiple steps
   * 
   * Flow:
   * 1. Validate input
   * 2. Check patient not already admitted
 * 3. Check ward has available beds
 * 4. Allocate bed via BedAllocationService
 * 5. Create admission record
 * 6. Log audit trail
 * 7. Return admission with bed info
 * 
 * ALL or NOTHING: Transaction required
 */
  static async admitPatient(input: AdmitPatientInput): Promise<any> {
    const conn = await pool!.getConnection();
    try {
      await conn.beginTransaction();

      // Step 1: Validate IDs and ensure patient exists
      const patientId = Number(input.patientId);
      const doctorId = Number(input.doctorId);
      const wardId = Number(input.wardId);

      if (Number.isNaN(patientId) || Number.isNaN(doctorId) || Number.isNaN(wardId)) {
        throw new ValidationError('Invalid numeric IDs provided for patient/doctor/ward');
      }

      const patient = await patientModel.getPatientById(patientId);
      if (!patient) {
        throw new NotFoundError('Patient', String(patientId));
      }

      // Verify doctor exists and is active
      const { getDoctorById } = await import('../models/doctor.model');
      const doctor = await getDoctorById(doctorId);
      if (!doctor) {
        throw new NotFoundError('Doctor', String(doctorId));
      }
      if (!doctor.isAvailable) {
        throw new ValidationError(`Doctor ${doctorId} is not active and cannot admit patients`);
      }
      logger.info(`Doctor verified and active: ${doctorId}`);

      const existingAdmission = await admissionModel.getActiveAdmissionByPatient(patientId, conn, true);
      if (existingAdmission) {
        throw new Error(
          `Patient ${patientId} already has an active admission (${existingAdmission.id})`
        );
      }

      // Step 2: Check ward has available beds
      const availableCount = await BedAllocationService.getAvailableBedsCount(wardId);
      if (availableCount === 0) {
        throw new Error(`No available beds in ward ${wardId}`);
      }

      logger.info(
        `Admitting patient ${patientId} to ward ${wardId} (${availableCount} beds available)`
      );

      // Step 3: Create admission record FIRST (to get ID for bed assignment)
      const admission = await admissionModel.createAdmission(
        patientId,
        doctorId,
        wardId,
        input.reason,
        input.diagnosis,
        input.notes,
        conn
      );

      // Step 4: Allocate bed via BedAllocationService (uses transaction internally)
      const bedAllocation = await BedAllocationService.allocateBed(
        wardId,
        patientId,
        admission.id,
        conn
      );

      if (!bedAllocation) {
        await conn.rollback();
        throw new Error(`Failed to allocate bed in ward ${input.wardId}`);
      }

      // Step 5: Commit transaction
      await conn.commit();

      logger.info(
        `✅ Patient ${input.patientId} admitted to ward ${input.wardId}, bed ${bedAllocation.bedNumber}`
      );

      // Step 6: Return full admission detail
      const fullAdmission = await admissionModel.getAdmissionDetail(admission.id);
      return fullAdmission;

    } catch (error) {
      await conn.rollback();
      logger.error(`Failed to admit patient ${input.patientId}:`, error);
      throw error;
    } finally {
      conn.release();
    }
  }

  /**
   * DISCHARGE PATIENT
   * 
   * Flow:
   * 1. Find active admission
   * 2. Find current bed assignment
   * 3. Deallocate bed
   * 4. Update admission status
   * 5. Log outcome
   */
  static async dischargePatient(input: DischargePatientInput): Promise<void> {
    const conn = await pool!.getConnection();
    try {
      await conn.beginTransaction();

      const admissionId = Number(input.admissionId);

      // Step 1: Find admission
      const admission = await admissionModel.getAdmissionById(admissionId, conn, true);
      if (!admission) {
        throw new Error(`Admission ${admissionId} not found`);
      }

      if (admission.status !== AdmissionStatus.ACTIVE) {
        throw new Error(
          `Admission ${input.admissionId} is not active (status: ${admission.status})`
        );
      }

      const dischargeAt = input.dischargeDate || new Date();
      if (Number.isNaN(dischargeAt.getTime())) {
        throw new ValidationError('La data di dimissione non è valida', 'INVALID_DISCHARGE_DATE');
      }
      if (dischargeAt.getTime() > Date.now() + 60_000) {
        throw new ValidationError('La data di dimissione non può essere futura', 'FUTURE_DISCHARGE_DATE');
      }
      if (dischargeAt.getTime() < new Date(admission.admission_date).getTime()) {
        throw new ValidationError(
          'La dimissione non può precedere la data di ricovero',
          'DISCHARGE_BEFORE_ADMISSION'
        );
      }

      // Step 2: Find and close current bed assignment
      const admissionDetail = await admissionModel.getAdmissionDetail(admissionId, conn);
      if (admissionDetail?.bed_id) {
        const assignment = await assignmentModel.getCurrentAssignment(admissionDetail.bed_id, conn);
        if (assignment) {
          if (dischargeAt.getTime() < new Date(assignment.check_in).getTime()) {
            throw new ValidationError(
              'La dimissione non può precedere l’ultima assegnazione del posto letto',
              'DISCHARGE_BEFORE_BED_ASSIGNMENT'
            );
          }
          await assignmentModel.closeAssignment(assignment.id, dischargeAt, conn);
          logger.info(`Bed assignment ${assignment.id} closed at ${dischargeAt}`);
        }
      }

      // Step 3: Update admission status
      await admissionModel.dischargeAdmission(
        admissionId,
        dischargeAt,
        input.outcome,
        input.notes,
        conn
      );

      await conn.commit();

      logger.info(
        `✅ Patient discharged from admission ${input.admissionId} (outcome: ${input.outcome})`
      );

    } catch (error) {
      await conn.rollback();
      if (error instanceof ValidationError) {
        logger.warn(`Discharge rejected for admission ${input.admissionId}: ${error.message}`);
      } else {
        logger.error(`Failed to discharge patient from admission ${input.admissionId}:`, error);
      }
      throw error;
    } finally {
      conn.release();
    }
  }

  /**
   * TRANSFER PATIENT between wards
   * 
   * Flow:
   * 1. Find active admission
   * 2. Check destination ward valid and has beds
   * 3. Deallocate old bed
   * 4. Allocate new bed in destination
   * 5. Update admission ward_id
   */
  static async transferPatient(input: TransferPatientInput): Promise<{ forcedWithoutBed: boolean }> {
    const conn = await pool!.getConnection();
    try {
      await conn.beginTransaction();

      const admissionId = Number(input.admissionId);
      const newWardId = Number(input.newWardId);

      // Step 1: Find active admission
      const admission = await admissionModel.getAdmissionById(admissionId);
      if (!admission) {
        throw new Error(`Admission ${admissionId} not found`);
      }

      if (admission.status !== AdmissionStatus.ACTIVE) {
        throw new Error(
          `Admission ${admissionId} is not active (status: ${admission.status})`
        );
      }

      if (newWardId === admission.ward_id) {
        throw new Error(
          `Patient already in ward ${newWardId} - no transfer needed`
        );
      }

      // Step 2: Check destination has available beds (unless forced)
      const availableCount = await BedAllocationService.getAvailableBedsCount(newWardId);

      // Step 3: Remember the old bed, but release it only after the destination outcome is known.
      const oldBedDetail = await admissionModel.getAdmissionDetail(admissionId);
      const closeOldBed = async () => {
        if (!oldBedDetail?.bed_id) return;
        await conn.execute(
          'UPDATE bed_assignments SET check_out = NOW(), updated_at = NOW() WHERE bed_id = ? AND check_out IS NULL',
          [oldBedDetail.bed_id]
        );
      };

      if (availableCount === 0) {
        if (!input.force) {
          throw new ConflictError(
            'Nessun letto disponibile nel reparto di destinazione.',
            'NO_AVAILABLE_BEDS'
          );
        }
        await closeOldBed();
        await admissionModel.transferAdmission(
          admissionId, newWardId, input.reason, true, conn, oldBedDetail?.bed_id, null
        );
        await conn.commit();
        logger.info(
          `⚠️ Forced transfer: Patient moved from ward ${admission.ward_id} to ${input.newWardId} without new bed allocation`
        );
        return { forcedWithoutBed: true };
      }

      // Step 4: Allocate new bed in destination (normal flow)
      // The old assignment is closed first inside the same transaction. A rollback
      // restores it if allocation fails, while the unique current-patient constraint
      // prevents two simultaneous active assignments.
      await closeOldBed();
      const newBedAllocation = await BedAllocationService.allocateBed(
        newWardId,
        admission.patient_id,
        admissionId,
        conn
      );

      if (!newBedAllocation) {
        // If allocation failed but a force flag is provided, still update the admission
        if (input.force) {
          await admissionModel.transferAdmission(
            admissionId, newWardId, input.reason, true, conn, oldBedDetail?.bed_id, null
          );
          await conn.commit();
          logger.info(
            `⚠️ Transfer (allocation failed but forced): Patient moved from ward ${admission.ward_id} to ${input.newWardId} without new bed allocation`
          );
          return { forcedWithoutBed: true };
        }

        throw new ConflictError(
          'Nessun letto disponibile nel reparto di destinazione.',
          'NO_AVAILABLE_BEDS'
        );
      }

      // Step 5: Release the old bed and update the admission atomically.
      await admissionModel.transferAdmission(
        admissionId,
        newWardId,
        input.reason,
        false,
        conn,
        oldBedDetail?.bed_id,
        newBedAllocation.bedId
      );

      await conn.commit();

      logger.info(
        `✅ Patient transferred from ward ${admission.ward_id} to ${input.newWardId}, new bed: ${newBedAllocation.bedNumber}`
      );

      return { forcedWithoutBed: false };

    } catch (error) {
      await conn.rollback();
      logger.error(`Failed to transfer patient from admission ${input.admissionId}:`, error);
      throw error;
    } finally {
      conn.release();
    }
  }

  /**
   * GET ADMISSION DETAIL
   * Returns: Admission + Current bed info + Patient info + Doctor info
   */
  static async getAdmissionDetail(admissionId: string | number): Promise<any> {
    const detail = await admissionModel.getAdmissionDetail(Number(admissionId));
    if (!detail) {
      throw new Error(`Admission ${admissionId} not found`);
    }
    return detail;
  }

  static async getPatientActiveAdmission(patientId: string | number): Promise<any> {
    const admission = await admissionModel.getActiveAdmissionByPatient(Number(patientId));
    if (!admission) {
      throw new Error(`No active admission found for patient ${patientId}`);
    }
    return admission;
  }

  /**
   * GET ACTIVE ADMISSIONS BY WARD (paginated)
   */
  static async getWardAdmissions(
    wardId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<any> {
    const result = await admissionModel.listAdmissionsByWard(Number(wardId), true, page, limit);

    // Enrich with bed info
    const enriched = await Promise.all(
      result.admissions.map(async (adm) => ({
        ...adm,
        detail: await admissionModel.getAdmissionDetail(adm.id)
      }))
    );

    return {
      admissions: enriched,
      total: result.total,
      page,
      limit,
      pages: Math.ceil(result.total / limit)
    };
  }

  /**
   * GET ADMISSIONS BY DOCTOR
   */
  static async getDoctorAdmissions(
    doctorId: string,
    activeOnly: boolean = true,
    assignedBefore?: Date
  ): Promise<Admission[]> {
    const admissions = await admissionModel.listAdmissionsByDoctor(Number(doctorId), activeOnly, assignedBefore);
    return admissions;
  }
}
