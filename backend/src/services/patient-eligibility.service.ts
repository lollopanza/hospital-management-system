import * as patientModel from '../models/patient.model';
import { Patient, PatientStatus } from '../types';
import { NotFoundError, UnprocessableError } from '../types/errors';

/**
 * Returns a patient only when new clinical activities may be created.
 * Historical records remain readable for deceased patients.
 */
export async function getPatientEligibleForClinicalActivity(
  patientId: number
): Promise<Patient> {
  const patient = await patientModel.getPatientById(patientId);

  if (!patient) {
    throw new NotFoundError('Patient', String(patientId));
  }

  if (patient.status === PatientStatus.DECEASED) {
    throw new UnprocessableError(
      'Non è possibile prescrivere esami o pianificare visite per un paziente deceduto',
      'PATIENT_DECEASED'
    );
  }

  return patient;
}
