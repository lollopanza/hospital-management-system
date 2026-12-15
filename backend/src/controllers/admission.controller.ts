/**
 * Admission Controller
 * HTTP handlers per admission management endpoints
 */

import { Request, Response } from 'express';
import { AdmissionService } from '../services/admission.service';
import * as patientService from '../services/patient.service';
import { asyncHandler } from '../middleware/error.middleware';

function parseDischargeMoment(value?: string): Date | undefined {
  if (!value) return undefined;

  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!dateOnly) return new Date(value);

  const [, year, month, day] = dateOnly;
  const selectedStart = new Date(Number(year), Number(month) - 1, Number(day));
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (selectedStart.getTime() === todayStart.getTime()) return now;
  return new Date(Number(year), Number(month) - 1, Number(day), 23, 59, 59, 999);
}

/**
 * POST /api/admissions
 * Admit patient to ward with automatic bed allocation
 */
export const admitPatient = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    let { patient_id, doctor_id, ward_id, reason, diagnosis, notes, patient } = req.body;

    // If frontend provided full patient object instead of patient_id, create patient first
    if (!patient_id && patient) {
      // Expected patient fields: name, surname, dateOfBirth, gender, fiscalCode[, nationality]
      try {
        const created = await patientService.createPatient({
          name: patient.name,
          surname: patient.surname,
          dateOfBirth: patient.dateOfBirth,
          gender: patient.gender,
          fiscalCode: patient.fiscalCode,
          nationality: patient.nationality
        });
        patient_id = created.id;
      } catch (err: any) {
        // If creation fails, propagate as bad request or server error
        res.status(400).json({ success: false, error: 'INVALID_PATIENT_DATA', message: err.message });
        return;
      }
    }

    const admission = await AdmissionService.admitPatient({
      patientId: patient_id,
      doctorId: doctor_id,
      wardId: ward_id,
      reason,
      diagnosis,
      notes
    });

    res.status(201).json({
      success: true,
      message: 'Patient admitted successfully',
      data: admission
    });
  }
);

/**
 * GET /api/admissions/:id
 * Get admission detail with patient, doctor, ward, and bed info
 */
export const getAdmissionDetail = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;

    const admission = await AdmissionService.getAdmissionDetail(id);

    res.status(200).json({
      success: true,
      data: admission
    });
  }
);

/**
 * PUT /api/admissions/:id/discharge
 * Discharge patient and free bed
 */
export const dischargePatient = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;
    const { outcome, notes, discharge_date } = req.body;

    await AdmissionService.dischargePatient({
      admissionId: id,
      outcome,
      notes,
      dischargeDate: parseDischargeMoment(discharge_date)
    });

    res.status(200).json({
      success: true,
      message: 'Patient discharged successfully'
    });
  }
);

/**
 * PUT /api/admissions/:id/transfer
 * Transfer patient to different ward
 */
export const transferPatient = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
      const { id } = req.params;
      const { new_ward_id, reason, force } = req.body;

      const result = await AdmissionService.transferPatient({
        admissionId: id,
        newWardId: new_ward_id,
        reason,
        force
      });

    res.status(200).json({
      success: true,
      message: result.forcedWithoutBed
        ? 'Patient transferred without a bed: operational exception recorded'
        : 'Patient transferred successfully',
      data: result
    });
  }
);

/**
 * GET /api/admissions
 * List admissions with filters
 * Query params: ward_id, doctor_id, patient_id, status, page, limit
 */
export const listAdmissions = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { ward_id, doctor_id, patient_id, status, page = 1, limit = 20 } = req.query;

    if (req.user?.isInactiveDoctor && req.user.doctorId && req.user.doctorDeactivatedAt) {
      const admissions = await AdmissionService.getDoctorAdmissions(
        String(req.user.doctorId),
        true,
        req.user.doctorDeactivatedAt
      );
      res.status(200).json({ success: true, data: admissions });
      return;
    }

    // TODO: Implement full filtering if needed
    // For now, return ward admissions if ward_id provided
    if (ward_id) {
      const result = await AdmissionService.getWardAdmissions(
        ward_id as string,
        Number(page),
        Number(limit)
      );

      res.status(200).json({
        success: true,
        data: result
      });
      return;
    }

    if (doctor_id) {
      const admissions = await AdmissionService.getDoctorAdmissions(doctor_id as string);

      res.status(200).json({
        success: true,
        data: admissions
      });
      return;
    }

    res.status(400).json({
      error: 'BAD_REQUEST',
      message: 'Provide ward_id or doctor_id to filter admissions'
    });
  }
);

/**
 * GET /api/patients/:patientId/active-admission
 * Get current active admission for a patient
 */
export const getPatientActiveAdmission = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { patientId } = req.params;

    try {
      const admission = await AdmissionService.getAdmissionDetail(patientId);

      if (!admission) {
        res.status(404).json({
          error: 'NOT_FOUND',
          message: `No active admission found for patient ${patientId}`
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: admission
      });
    } catch (error: any) {
      if (error.message.includes('not found')) {
        res.status(404).json({
          error: 'NOT_FOUND',
          message: error.message
        });
      } else {
        throw error;
      }
    }
  }
);
