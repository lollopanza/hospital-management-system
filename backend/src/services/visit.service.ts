import { pool } from '../config/database';
import { logger } from '../utils/logger';
import * as visitModel from '../models/visit.model';
import * as patientModel from '../models/patient.model';
import * as doctorModel from '../models/doctor.model';
import * as specializationModel from '../models/specialization.model';
import { getPatientEligibleForClinicalActivity } from './patient-eligibility.service';
import { ValidationError } from '../types/errors';

export interface ScheduleVisitInput {
  patientId: number;
  doctorId: number;
  visitDate: string; // YYYY-MM-DD
  visitTime: string; // HH:MM
  reason: string;
}

export interface RecordVisitOutcomeInput {
  visitId: number;
  diagnosis: string;
  treatment: string;
  notes?: string;
  outcome: visitModel.VisitOutcome;
}

export interface AvailableSlot {
  time: string;
  available: boolean;
}

const VISIT_DURATION_MINUTES = 30; // Each visit takes 30 minutes
const WORKING_HOURS_START = '08:00';
const WORKING_HOURS_END = '17:00';

export class VisitService {
  /**
   * Schedule a new visit with overlap checking
   */
  static async scheduleVisit(input: ScheduleVisitInput) {
    const conn = await pool!.getConnection();

    try {
      await conn.beginTransaction();

      // Step 1: Verify patient exists
      await getPatientEligibleForClinicalActivity(input.patientId);
      logger.info(`Patient verified: ${input.patientId}`);

      // Step 2: Verify doctor exists and is active
      const doctor = await doctorModel.getDoctorById(input.doctorId);
      if (!doctor) {
        throw new Error(`Doctor ${input.doctorId} not found`);
      }
      if (!doctor.isAvailable) {
        throw new ValidationError(
          `Il medico ${input.doctorId} non è attivo e non può ricevere nuove visite`,
          'DOCTOR_INACTIVE'
        );
      }
      logger.info(`Doctor verified: ${input.doctorId}`);

      // Step 3: Check for overlapping visits
      const hasOverlap = await visitModel.hasOverlappingVisit(
        input.doctorId,
        input.visitDate,
        input.visitTime,
        undefined,
        conn
      );

      if (hasOverlap) {
        throw new Error(
          `Doctor ${input.doctorId} already has a visit at ${input.visitTime} on ${input.visitDate}`
        );
      }
      logger.info(`No overlapping visits found for doctor ${input.doctorId}`);

      // Step 4: Validate visit date is in future
      const visitDateTime = new Date(`${input.visitDate}T${input.visitTime}`);
      if (visitDateTime < new Date()) {
        throw new Error('Visit date/time must be in the future');
      }
      logger.info(`Visit date is valid: ${input.visitDate} ${input.visitTime}`);

      // Step 5: Create the visit
      const visit = await visitModel.createVisit(
        input.patientId,
        input.doctorId,
        input.visitDate,
        input.visitTime,
        input.reason,
        conn
      );

      await conn.commit();
      logger.info(`Visit scheduled successfully: ${visit.id}`);

      return {
        id: visit.id,
        patientId: visit.patient_id,
        doctorId: visit.doctor_id,
        visitDate: visit.visit_date,
        visitTime: visit.visit_time,
        reason: visit.reason,
        status: visit.status,
        createdAt: visit.created_at
      };
    } catch (error) {
      await conn.rollback();
      logger.error(`Failed to schedule visit: ${error}`);
      throw error;
    } finally {
      conn.release();
    }
  }

  /**
   * Record visit outcome (diagnosis, treatment, result)
   */
  static async recordVisitOutcome(input: RecordVisitOutcomeInput) {
    const conn = await pool!.getConnection();

    try {
      await conn.beginTransaction();

      // Step 1: Get visit
      const visit = await visitModel.getVisitById(input.visitId, conn, true);
      if (!visit) {
        throw new Error(`Visit ${input.visitId} not found`);
      }
      logger.info(`Visit found: ${input.visitId}`);

      // Step 2: Verify visit is not already completed
      if (visit.status === visitModel.VisitStatus.COMPLETED) {
        throw new Error(`Visit ${input.visitId} is already completed`);
      }
      logger.info(`Visit status valid for update: ${visit.status}`);

      // Step 3: Verify visit date is in past
      const visitDateTime = new Date(`${visit.visit_date}T${visit.visit_time}`);
      if (visitDateTime > new Date()) {
        throw new ValidationError(
          'Non puoi registrare l’esito prima della data e dell’orario della visita.',
          'FUTURE_VISIT_OUTCOME'
        );
      }
      logger.info(`Visit date is in past, outcome can be recorded`);

      // Step 4: Update visit with outcome
      const updatedVisit = await visitModel.updateVisit(
        input.visitId,
        input.diagnosis,
        input.treatment,
        input.notes || undefined,
        input.outcome,
        conn
      );

      await conn.commit();
      logger.info(`Visit outcome recorded: ${input.visitId}`);

      return {
        id: updatedVisit!.id,
        patientId: updatedVisit!.patient_id,
        doctorId: updatedVisit!.doctor_id,
        status: updatedVisit!.status,
        outcome: updatedVisit!.outcome,
        diagnosis: updatedVisit!.diagnosis,
        treatment: updatedVisit!.treatment,
        updatedAt: updatedVisit!.updated_at
      };
    } catch (error) {
      await conn.rollback();
      if (error instanceof ValidationError) {
        logger.warn(`Visit outcome rejected: ${error.message}`);
      } else {
        logger.error(`Failed to record visit outcome: ${error}`);
      }
      throw error;
    } finally {
      conn.release();
    }
  }

  /**
   * Get doctor's schedule for a specific date
   */
  static async getDoctorSchedule(doctorId: number, visitDate: string) {
    // Verify doctor exists
    const doctor = await doctorModel.getDoctorById(doctorId);
    if (!doctor) {
      throw new Error(`Doctor ${doctorId} not found`);
    }
    logger.info(`Fetching schedule for doctor ${doctorId} on ${visitDate}`);

    // Get specialization name if available
    let specializationName = 'N/A';
    if (doctor.specializationId) {
      const specialization = await specializationModel.getSpecializationById(doctor.specializationId);
      if (specialization) {
        specializationName = specialization.name;
      }
    }

    // Get all visits for the doctor on that date
    const visits = await visitModel.getVisitsByDoctor(doctorId, visitDate);

    // Transform to schedule view
    const schedule = visits.map((visit) => ({
      visitId: visit.id,
      time: visit.visit_time,
      duration: VISIT_DURATION_MINUTES,
      patientName: visit.patient_name,
      reason: visit.reason,
      status: visit.status,
      outcome: visit.outcome
    }));

    logger.info(`Doctor ${doctorId} has ${schedule.length} visits on ${visitDate}`);

    return {
      doctorId,
      doctorName: doctor.name,
      specialization: specializationName,
      visitDate,
      visits: schedule
    };
  }

  /**
   * Get available time slots for a doctor on a specific date
   */
  static async getAvailableSlots(doctorId: number, visitDate: string): Promise<AvailableSlot[]> {
    // Verify doctor exists
    const doctor = await doctorModel.getDoctorById(doctorId);
    if (!doctor) {
      throw new Error(`Doctor ${doctorId} not found`);
    }

    logger.info(`Fetching available slots for doctor ${doctorId} on ${visitDate}`);

    // Get all visits for the doctor on that date
    const visits = await visitModel.getVisitsByDoctor(doctorId, visitDate);
    const occupiedTimes = visits.map((v) => v.visit_time);

    // Generate all possible time slots
    const slots: AvailableSlot[] = [];
    const [startHour, startMin] = WORKING_HOURS_START.split(':').map(Number);
    const [endHour, endMin] = WORKING_HOURS_END.split(':').map(Number);

    let currentTime = new Date(2000, 0, 1, startHour, startMin, 0);
    const endTime = new Date(2000, 0, 1, endHour, endMin, 0);

    while (currentTime < endTime) {
      const timeStr = currentTime.toTimeString().slice(0, 5);
      const isAvailable = !occupiedTimes.includes(timeStr);

      slots.push({
        time: timeStr,
        available: isAvailable
      });

      currentTime.setMinutes(currentTime.getMinutes() + VISIT_DURATION_MINUTES);
    }

    logger.info(`Found ${slots.filter((s) => s.available).length} available slots for doctor ${doctorId}`);

    return slots;
  }

  /**
   * Get patient's visit history
   */
  static async getPatientVisitHistory(patientId: number) {
    // Verify patient exists
    const patient = await patientModel.getPatientById(patientId);
    if (!patient) {
      throw new Error(`Patient ${patientId} not found`);
    }

    logger.info(`Fetching visit history for patient ${patientId}`);

    const visits = await visitModel.getVisitsByPatient(patientId);

    return {
      patientId,
      patientName: patient.name,
      totalVisits: visits.length,
      visits: visits.map((visit) => ({
        id: visit.id,
        doctorName: visit.doctor_name,
        doctorSpecialization: visit.doctor_specialization,
        visitDate: visit.visit_date,
        visitTime: visit.visit_time,
        reason: visit.reason,
        diagnosis: visit.diagnosis,
        status: visit.status,
        outcome: visit.outcome
      }))
    };
  }

  /**
   * Cancel a visit
   */
  static async cancelVisit(visitId: number) {
    const visit = await visitModel.getVisitById(visitId);
    if (!visit) {
      throw new Error(`Visit ${visitId} not found`);
    }

    if (visit.status === visitModel.VisitStatus.COMPLETED) {
      throw new Error(`Cannot cancel a completed visit`);
    }

    logger.info(`Cancelling visit ${visitId}`);

    const result = await visitModel.cancelVisit(visitId);

    return {
      id: result!.id,
      status: result!.status
    };
  }
}
