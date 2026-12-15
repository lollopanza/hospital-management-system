import { Request, Response } from 'express';
import * as patientService from '../services/patient.service';
import { PatientGender } from '../types';
import { asyncHandler } from '../middleware/error.middleware';
import { logger } from '../utils/logger';
import * as doctorPatientAccessModel from '../models/doctor-patient-access.model';

async function getAllowedPatientIds(req: Request): Promise<number[] | undefined> {
  if (!req.user?.isInactiveDoctor) return undefined;
  if (!req.user.doctorId || !req.user.doctorDeactivatedAt) return [];
  return doctorPatientAccessModel.getPatientIdsAssignedBeforeDeactivation(
    req.user.doctorId,
    req.user.doctorDeactivatedAt
  );
}

export const listPatients = asyncHandler(async (req: Request, res: Response) => {
  const limit = parseInt(String(req.query.limit || '50'), 10);
  const offset = parseInt(String(req.query.offset || '0'), 10);
  const allowedPatientIds = await getAllowedPatientIds(req);
  const result = await patientService.searchByName(String(req.query.q || ''), allowedPatientIds);
  // If q not provided, use list
  if (!req.query.q) {
    const data = await (await import('../models/patient.model')).listPatients({ limit, offset, allowedPatientIds });
    res.status(200).json({ success: true, data });
    return;
  }

  res.status(200).json({ success: true, data: result });
});

export const createPatient = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body || {};

  // Normalize field names (support snake_case from frontend)
  const name = body.name || body.first_name || body.nome;
  const surname = body.surname || body.last_name || body.cognome;
  const dateOfBirth = body.dateOfBirth || body.date_of_birth || body.dob;
  const fiscalCode = body.fiscalCode || body.fiscal_code || body.cf;
  const nationality = body.nationality || 'IT';

  // Normalize gender values to PatientGender enum
  let genderRaw = (body.gender || body.sesso || '').toString();
  genderRaw = genderRaw.toLowerCase();
  let gender: PatientGender | undefined;
  if (genderRaw === 'm' || genderRaw === 'male' || genderRaw === 'maschio') gender = PatientGender.MALE;
  if (genderRaw === 'f' || genderRaw === 'female' || genderRaw === 'femmina') gender = PatientGender.FEMALE;
  if (genderRaw === 'other' || genderRaw === 'o' || genderRaw === 'altro') gender = PatientGender.OTHER;

  if (!name || !surname || !dateOfBirth || !fiscalCode || !gender) {
    res.status(400).json({ success: false, error: 'INVALID_INPUT', message: 'Missing or invalid patient fields (name, surname, dateOfBirth, gender, fiscalCode)'});
    return;
  }

  const payload: Record<string, any> = {
    name,
    surname,
    dateOfBirth,
    gender,
    fiscalCode,
    nationality
  };

  // Medical information (optional fields)
  const phone = body.phone || undefined;
  const email = body.email || body.mail || undefined;
  const status = body.status || 'Attivo';
  const bloodType = body.bloodType || body.blood_type || undefined;
  const medicalHistory = body.medicalHistory || body.medical_history || undefined;
  const allergies = body.allergies || undefined;
  const emergencyContactName = body.emergencyContactName || body.emergency_contact_name || undefined;
  const emergencyContactPhone = body.emergencyContactPhone || body.emergency_contact_phone || undefined;

  if (phone !== undefined) payload.phone = phone;
  if (email !== undefined) payload.email = email;
  if (status !== undefined) payload.status = status;
  if (bloodType !== undefined) payload.blood_type = bloodType;
  const normalizedAnamnesis = { ...(body.anamnesis || {}) };
  if (medicalHistory !== undefined) normalizedAnamnesis.familyHistory = medicalHistory;
  if (allergies !== undefined) normalizedAnamnesis.allergies = allergies;
  if (req.user?.userId) normalizedAnamnesis.recordedByUserId = req.user.userId;
  if (Object.keys(normalizedAnamnesis).length > 0) payload.anamnesis = normalizedAnamnesis;
  if (emergencyContactName !== undefined) payload.emergency_contact_name = emergencyContactName;
  if (emergencyContactPhone !== undefined) payload.emergency_contact_phone = emergencyContactPhone;

  const created = await patientService.createPatient(payload as any);
  res.status(201).json({ success: true, data: created });
});

export const getPatient = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const patient = await patientService.getPatient(id);
  if (!patient) {
    res.status(404).json({ success: false, error: 'NOT_FOUND' });
    return;
  }
  res.status(200).json({ success: true, data: patient });
});

export const updatePatient = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const body = req.body || {};

  const updates: Record<string, any> = {};
  const name = body.name || body.first_name || body.nome;
  const surname = body.surname || body.last_name || body.cognome;
  const dateOfBirth = body.dateOfBirth || body.date_of_birth || body.dob;
  const fiscalCode = body.fiscalCode || body.fiscal_code || body.cf;
  const nationality = body.nationality || body.nazione;
  const genderRaw = (body.gender || body.sesso || '').toString().toLowerCase();
  let gender: any;
  if (genderRaw === 'm' || genderRaw === 'male' || genderRaw === 'maschio') gender = 'M';
  if (genderRaw === 'f' || genderRaw === 'female' || genderRaw === 'femmina') gender = 'F';
  if (genderRaw === 'other' || genderRaw === 'o' || genderRaw === 'altro') gender = 'Other';

  if (name !== undefined) updates.name = name;
  if (surname !== undefined) updates.surname = surname;
  if (dateOfBirth !== undefined) updates.dateOfBirth = dateOfBirth;
  if (fiscalCode !== undefined) updates.fiscalCode = fiscalCode;
  if (nationality !== undefined) updates.nationality = nationality;
  if (gender !== undefined) updates.gender = gender;

  if (body.phone !== undefined) updates.phone = body.phone;
  if (body.email !== undefined) updates.email = body.email;
  if (body.status !== undefined) updates.status = body.status;
  if (body.bloodType !== undefined) updates.blood_type = body.bloodType;
  if (body.blood_type !== undefined) updates.blood_type = body.blood_type;
  const normalizedAnamnesis = { ...(body.anamnesis || {}) };
  if (body.medicalHistory !== undefined) normalizedAnamnesis.familyHistory = body.medicalHistory;
  if (body.medical_history !== undefined) normalizedAnamnesis.familyHistory = body.medical_history;
  if (body.allergies !== undefined) normalizedAnamnesis.allergies = body.allergies;
  if (req.user?.userId) normalizedAnamnesis.recordedByUserId = req.user.userId;
  if (body.emergencyContactName !== undefined) updates.emergency_contact_name = body.emergencyContactName;
  if (body.emergency_contact_name !== undefined) updates.emergency_contact_name = body.emergency_contact_name;
  if (body.emergencyContactPhone !== undefined) updates.emergency_contact_phone = body.emergencyContactPhone;
  if (body.emergency_contact_phone !== undefined) updates.emergency_contact_phone = body.emergency_contact_phone;
  if (Object.keys(normalizedAnamnesis).length > 0) updates.anamnesis = normalizedAnamnesis;

  const updated = await patientService.updatePatient(id, updates);
  res.status(200).json({ success: true, data: updated });
});

export const searchByCF = asyncHandler(async (req: Request, res: Response) => {
  const cf = String(req.query.cf || '');
  const patient = await patientService.searchByFiscalCode(cf, await getAllowedPatientIds(req));
  res.status(200).json({ success: true, data: patient });
});

export const getHistory = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const history = await patientService.getPatientHistory(id);
  if (!history) {
    res.status(404).json({ success: false, error: 'NOT_FOUND' });
    return;
  }
  res.status(200).json({ success: true, data: history });
});

export const deletePatient = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  await patientService.deletePatient(id);
  res.status(204).send();
});
