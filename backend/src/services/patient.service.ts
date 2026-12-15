import * as patientModel from '../models/patient.model';
import * as anamnesisModel from '../models/anamnesis.model';
import { transaction } from '../config/database';
import { Anamnesis, Patient } from '../types';
import { PatientGender } from '../types';
import { ConflictError, ValidationError } from '../types/errors';

const MINIMUM_PATIENT_BIRTH_DATE = new Date('1900-01-01T00:00:00.000Z');

function validatePatientBirthDate(value: string | Date): void {
  const dateOfBirth = new Date(value);
  if (
    Number.isNaN(dateOfBirth.getTime()) ||
    dateOfBirth < MINIMUM_PATIENT_BIRTH_DATE
  ) {
    throw new ValidationError(
      'La data di nascita non può essere precedente al 1° gennaio 1900'
    );
  }
}

export async function createPatient(data: {
  name: string;
  surname: string;
  dateOfBirth: string | Date;
  gender: PatientGender;
  fiscalCode: string;
  nationality?: string;
  email?: string;
  anamnesis?: Partial<Anamnesis>;
}) : Promise<Patient> {
  const { anamnesis, ...patientData } = data;

  validatePatientBirthDate(patientData.dateOfBirth);
  patientData.fiscalCode = patientData.fiscalCode.trim().toUpperCase();

  // Business rule: unique fiscal code enforced at DB level but check here to return friendly error
  const existing = await patientModel.getPatientByFiscalCode(patientData.fiscalCode);
  if (existing) throw new ValidationError('Fiscal code already exists');

  if (patientData.email) {
    patientData.email = patientData.email.trim().toLowerCase();
    const patientWithEmail = await patientModel.getPatientByEmail(patientData.email);
    if (patientWithEmail) {
      throw new ConflictError('Email già associata a un altro paziente', 'PATIENT_EMAIL_EXISTS');
    }
  }

  // Use transaction to create patient and initial anamnesis
  return await transaction(async (conn) => {
    const created = await patientModel.createPatient(patientData, conn);
    await anamnesisModel.createAnamnesis(created.id, anamnesis || {}, conn);
    return created;
  });
}

export async function updatePatient(id: number, updates: any): Promise<Patient> {
  const anamnesis = updates.anamnesis as Partial<Anamnesis> | undefined;
  delete updates.anamnesis;

  if (updates.dateOfBirth !== undefined) {
    validatePatientBirthDate(updates.dateOfBirth);
  }

  // Cannot update fiscal code
  if (updates.fiscalCode) delete updates.fiscalCode;

  if (updates.email) {
    updates.email = updates.email.trim().toLowerCase();
    const patientWithEmail = await patientModel.getPatientByEmail(updates.email, id);
    if (patientWithEmail) {
      throw new ConflictError('Email già associata a un altro paziente', 'PATIENT_EMAIL_EXISTS');
    }
  }

  const updated = await patientModel.updatePatient(id, updates);
  if (anamnesis !== undefined) {
    await anamnesisModel.updateAnamnesis(id, anamnesis);
  }
  return updated;
}

export async function getPatient(id: number): Promise<Patient | null> {
  return await patientModel.getPatientById(id);
}

export async function getPatientHistory(id: number) {
  const patient = await patientModel.getPatientById(id);
  if (!patient) return null;
  const [anamnesis, procedures] = await Promise.all([
    anamnesisModel.getAnamnesisByPatientId(id),
    anamnesisModel.getProceduresByPatientId(id)
  ]);
  return { patient, anamnesis, procedures };
}

export async function searchByFiscalCode(cf: string, allowedPatientIds?: number[]): Promise<Patient | null> {
  return await patientModel.getPatientByFiscalCode(cf.trim().toUpperCase(), allowedPatientIds);
}

export async function searchByName(name: string, allowedPatientIds?: number[]) {
  return await patientModel.searchPatients(name, allowedPatientIds);
}

export async function deletePatient(id: number): Promise<void> {
  await patientModel.deletePatient(id);
}
