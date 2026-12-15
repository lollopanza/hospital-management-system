import * as Joi from 'joi';
import { PatientGender } from '../types';

const fiscalCodeRegex = /^[A-Z0-9]{16}$/; // simple Italian fiscal code format
const minimumPatientBirthDate = new Date('1900-01-01T00:00:00.000Z');

const anamnesisSchema = Joi.object({
  allergies: Joi.string().allow('').optional(),
  allergyReaction: Joi.string().max(500).allow('').optional(),
  allergySeverity: Joi.string().valid('mild', 'moderate', 'severe', 'critical', 'unknown').optional(),
  allergyStatus: Joi.string().valid('active', 'resolved', 'entered_in_error').optional(),
  chronicConditions: Joi.string().allow('').optional(),
  conditionCode: Joi.string().max(50).allow('').optional(),
  conditionDiagnosedAt: Joi.date().allow('').optional(),
  conditionStatus: Joi.string().valid('active', 'resolved', 'inactive').optional(),
  conditionNotes: Joi.string().allow('').optional(),
  surgicalProcedures: Joi.string().allow('').optional(),
  procedurePerformedAt: Joi.date().allow('').optional(),
  procedureDoctorId: Joi.number().integer().positive().allow(null).optional(),
  procedureOutcome: Joi.string().max(500).allow('').optional(),
  procedureNotes: Joi.string().allow('').optional(),
  permanentMedications: Joi.string().allow('').optional(),
  medicationDosage: Joi.string().max(100).allow('').optional(),
  medicationFrequency: Joi.string().max(100).allow('').optional(),
  medicationStartedAt: Joi.date().allow('').optional(),
  medicationEndedAt: Joi.date().allow('').optional(),
  medicationStatus: Joi.string().valid('active', 'completed', 'suspended').optional(),
  familyHistory: Joi.string().allow('').optional()
});

export const createPatientSchema = Joi.object({
  name: Joi.string().min(2).required(),
  surname: Joi.string().min(2).required(),
  dateOfBirth: Joi.date().min(minimumPatientBirthDate).less('now').required(),
  gender: Joi.string()
    .valid(...Object.values(PatientGender))
    .required(),
  fiscalCode: Joi.string().uppercase().pattern(fiscalCodeRegex).required(),
  nationality: Joi.string().min(2).optional(),
  phone: Joi.string().pattern(/^[0-9+\- ]{7,20}$/).optional(),
  email: Joi.string().email().optional(),
  status: Joi.string().valid('Attivo', 'Inattivo', 'Deceduto').optional(),
  bloodType: Joi.string().optional(),
  blood_type: Joi.string().optional(),
  medicalHistory: Joi.string().optional(),
  medical_history: Joi.string().optional(),
  allergies: Joi.string().optional(),
  emergencyContactName: Joi.string().optional(),
  emergency_contact_name: Joi.string().optional(),
  emergencyContactPhone: Joi.string().optional(),
  emergency_contact_phone: Joi.string().optional(),
  anamnesis: anamnesisSchema.optional()
});

export const updatePatientSchema = Joi.object({
  name: Joi.string().min(2).optional(),
  surname: Joi.string().min(2).optional(),
  dateOfBirth: Joi.date().min(minimumPatientBirthDate).less('now').optional(),
  gender: Joi.string().valid(...Object.values(PatientGender)).optional(),
  fiscalCode: Joi.string().uppercase().pattern(fiscalCodeRegex).optional(),
  nationality: Joi.string().min(2).optional(),
  phone: Joi.string().pattern(/^[0-9+\- ]{7,20}$/).optional(),
  email: Joi.string().email().optional(),
  status: Joi.string().valid('Attivo', 'Inattivo', 'Deceduto').optional(),
  bloodType: Joi.string().optional(),
  blood_type: Joi.string().optional(),
  medicalHistory: Joi.string().optional(),
  medical_history: Joi.string().optional(),
  allergies: Joi.string().optional(),
  emergencyContactName: Joi.string().optional(),
  emergency_contact_name: Joi.string().optional(),
  emergencyContactPhone: Joi.string().optional(),
  emergency_contact_phone: Joi.string().optional(),
  anamnesis: anamnesisSchema.optional()
}).or(
  'name',
  'surname',
  'dateOfBirth',
  'gender',
  'fiscalCode',
  'nationality',
  'phone',
  'email',
  'status',
  'bloodType',
  'blood_type',
  'medicalHistory',
  'medical_history',
  'allergies',
  'emergencyContactName',
  'emergency_contact_name',
  'emergencyContactPhone',
  'emergency_contact_phone',
  'anamnesis'
);
export const searchPatientSchema = Joi.object({
  cf: Joi.string().uppercase().pattern(fiscalCodeRegex).optional(),
  name: Joi.string().min(2).optional(),
  surname: Joi.string().min(2).optional(),
  limit: Joi.number().integer().min(1).max(200).optional(),
  offset: Joi.number().integer().min(0).optional()
});

export default createPatientSchema;
