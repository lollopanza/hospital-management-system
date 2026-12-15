/**
 * Core TypeScript types e interfaces
 * Single source of truth per tipi applicativi
 */

/**
 * Ruoli utenti nel sistema
 * Usati per RBAC (Role-Based Access Control)
 */
export enum UserRole {
  ADMIN = 'admin',              // Full system access
  DIRECTOR = 'director',        // Hospital-wide reports
  HEAD_DOCTOR = 'head_doctor',  // Ward management
  DOCTOR = 'doctor',            // Patient care
  NURSE = 'nurse',              // Read-only visibility
  RECEPTIONIST = 'receptionist' // Patient registration
}

/**
 * Stato attività utente
 */
export enum UserStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  SUSPENDED = 'suspended'
}

/**
 * Genere paziente
 */
export enum PatientGender {
  MALE = 'M',
  FEMALE = 'F',
  OTHER = 'Other'
}

/**
 * Stato paziente
 */
export enum PatientStatus {
  ACTIVE = 'Attivo',
  INACTIVE = 'Inattivo',
  DECEASED = 'Deceduto'
}

/**
 * Stato medico
 */
export enum DoctorStatus {
  ACTIVE = 'Attivo',
  ON_LEAVE = 'In_Congedo',
  RETIRED = 'Pensionato'
}

/**
 * Stato ricovero
 */
export enum AdmissionStatus {
  ACTIVE = 'Attivo',
  DISCHARGED = 'Dimesso',
  TRANSFERRED = 'Trasferito',
  DECEASED = 'Deceduto'
}

/**
 * Outcome dimissione
 */
export enum DischargeOutcome {
  DISCHARGED_HOME = 'Dimesso a casa',
  TRANSFERRED_FACILITY = 'Trasferito struttura',
  DECEASED = 'Deceduto'
}

/**
 * Stato posto letto
 */
export enum BedStatus {
  AVAILABLE = 'Disponibile',
  OCCUPIED = 'Occupato',
  MAINTENANCE = 'Manutenzione'
}

/**
 * Stato visita
 */
export enum VisitStatus {
  SCHEDULED = 'Programmata',
  CONFIRMED = 'Confermata',
  COMPLETED = 'Completata',
  CANCELLED = 'Annullata'
}

/**
 * Stato esame
 */
export enum ExamStatus {
  REQUESTED = 'Richiesto',
  SCHEDULED = 'Programmato',
  COMPLETED = 'Eseguito',
  CANCELLED = 'Annullato'
}

/**
 * Stato risultato esame
 */
export enum ExamResultStatus {
  NEGATIVE = 'Negativo',
  POSITIVE = 'Positivo',
  ABNORMAL = 'Anomalo',
  NORMAL = 'Normale'
}

/**
 * Utente del sistema (staff ospedaliero)
 * Rappresenta una persona che accede al sistema
 */
export interface User {
  id: number;
  email: string;
  name: string;
  surname: string;
  role: UserRole;
  status: UserStatus;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
  lastLogin?: Date;
}

/**
 * Payload JWT dopo login
 * Incluso nel token per identificare utente
 */
export interface JWTPayload {
  userId: number;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

/**
 * Risposta login API
 */
export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: number;
    email: string;
    name: string;
    surname: string;
    role: UserRole;
    status: UserStatus;
    isInactiveDoctor: boolean;
    doctorId?: number;
  };
}

/**
 * Paziente
 */
export interface Patient {
  id: number;
  name: string;
  surname: string;
  dateOfBirth: Date;
  gender: PatientGender;
  fiscalCode: string;
  nationality: string;
  status: PatientStatus;
  email?: string;
  phone?: string;
  createdAt: Date;
  updatedAt?: Date;
}

/**
 * Medico
 */
export interface Doctor {
  id: number;
  userId?: number;
  name: string;
  email: string;
  phone?: string;
  specializationId?: number;
  licenseNumber?: string;
  officeLocation?: string;
  isAvailable?: boolean;
  deactivatedAt?: Date;
  specialization?: string;
  specializationName?: string;
  wards?: Array<{ id: number; name: string }>;
  wardIds?: number[];
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Specializzazione medica
 */
export interface Specialization {
  id: number;
  name: string;
  description?: string;
}

/**
 * Reparto ospedaliero
 */
export interface Ward {
  id: number;
  name: string;
  description?: string;
  totalBeds: number;
  headDoctorId?: number;
  phone?: string;
  openingTime?: string;
  closingTime?: string;
}

/**
 * Posto letto
 */
export interface Bed {
  id: number;
  wardId: number;
  bedNumber: string;
  status: BedStatus;
  installDate?: Date;
  lastMaintenanceDate?: Date;
}

/**
 * Ricovero ospedaliero
 */
export interface Admission {
  id: number;
  patientId: number;
  doctorId: number;
  wardId: number;
  admissionDate: Date;
  dischargeDate?: Date;
  reason: string;
  diagnosis?: string;
  status: AdmissionStatus;
  dischargeOutcome?: DischargeOutcome;
  clinicalReport?: string;
}

/**
 * Visita ambulatoriale
 */
export interface Visit {
  id: number;
  patientId: number;
  doctorId: number;
  visitDate: Date;
  visitTime: string;
  type: 'Ambulatoriale' | 'Ricovero' | 'Seguimiento';
  presumptiveDiagnosis?: string;
  outcome?: string;
  status: VisitStatus;
  visitDuration?: number;
}

/**
 * Tipo esame (catalogo)
 */
export interface ExamType {
  id: number;
  name: string;
  description?: string;
  cost: number;
  averageTime?: number;
  requiresFasting: boolean;
  normalValueMin?: number;
  normalValueMax?: number;
  unit?: string;
}

/**
 * Richiesta esame
 */
export interface ExamRequest {
  id: number;
  examTypeId: number;
  visitId?: number;
  admissionId?: number;
  requestDate: Date;
  executionDate?: Date;
  status: ExamStatus;
  notes?: string;
}

/**
 * Risultato esame
 */
export interface ExamResult {
  id: number;
  examRequestId: number;
  resultDate: Date;
  resultValue: number;
  status: ExamResultStatus;
  notes?: string;
  attachedFile?: string;
}

/**
 * Anamnesi paziente (storia clinica)
 */
export interface Anamnesis {
  id: number;
  patientId: number;
  allergies?: string;
  allergyReaction?: string;
  allergySeverity?: 'mild' | 'moderate' | 'severe' | 'critical' | 'unknown';
  allergyStatus?: 'active' | 'resolved' | 'entered_in_error';
  intolerances?: string;
  chronicConditions?: string;
  conditionCode?: string;
  conditionDiagnosedAt?: string;
  conditionStatus?: 'active' | 'resolved' | 'inactive';
  conditionNotes?: string;
  surgicalProcedures?: string;
  procedurePerformedAt?: string;
  procedureDoctorId?: number;
  procedureOutcome?: string;
  procedureNotes?: string;
  permanentMedications?: string;
  medicationDosage?: string;
  medicationFrequency?: string;
  medicationStartedAt?: string;
  medicationEndedAt?: string;
  medicationStatus?: 'active' | 'completed' | 'suspended';
  familyHistory?: string;
  recordedByUserId?: number;
  updatedAt: Date;
}

/**
 * Request context esteso con user info
 * Aggiunto a Express Request via middleware
 */
export interface RequestContext {
  userId: number;
  userEmail: string;
  userRole: UserRole;
  userStatus: UserStatus;
  doctorId?: number;
  isInactiveDoctor: boolean;
  doctorDeactivatedAt?: Date;
}
