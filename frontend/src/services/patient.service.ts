import apiClient from './api.service';

export interface Patient {
  id: number;
  name: string;
  surname: string;
  dateOfBirth?: string;
  date_of_birth?: string;
  gender: 'M' | 'F' | 'Other';
  fiscalCode?: string;
  fiscal_code?: string;
  nationality?: string;
  email?: string;
  phone?: string;
  status?: 'Attivo' | 'Inattivo' | 'Deceduto';
  bloodType?: string;
  blood_type?: string;
  emergencyContactName?: string;
  emergency_contact_name?: string;
  emergencyContactPhone?: string;
  emergency_contact_phone?: string;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
}

export interface PatientListResponse {
  success: boolean;
  data: Patient[];
  count: number;
}

export interface PatientDetailResponse {
  success: boolean;
  data: Patient;
}

export interface PatientVisitHistoryEntry {
  id: number;
  doctorName?: string;
  doctorSpecialization?: string;
  visitDate?: string;
  visitTime?: string;
  reason?: string;
  diagnosis?: string;
  status?: string;
  outcome?: string;
}

export interface PatientExamHistoryEntry {
  requestId: number;
  examTypeId?: number;
  examTypeName?: string;
  examCost?: number;
  requestedBy?: number;
  doctorName?: string;
  requestDate?: string;
  status?: string;
  result?: {
    id?: number;
    value?: string;
    interpretation?: string;
    executedDate?: string;
    normalRange?: string;
    unit?: string;
  } | null;
}

export interface PatientAnamnesis {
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
  updatedAt?: string;
}

export interface PatientClinicalHistory {
  patient: Patient;
  anamnesis: PatientAnamnesis | null;
  procedures: PatientProcedure[];
}

export interface PatientProcedure {
  patientId: number;
  procedureName: string;
  performedAt?: string;
  doctorId?: number;
  doctorName?: string;
  outcome?: string;
  notes?: string;
  createdAt: string;
}

export interface PatientAnamnesisInput {
  allergies?: string;
  allergyReaction?: string;
  allergySeverity?: 'mild' | 'moderate' | 'severe' | 'critical' | 'unknown';
  allergyStatus?: 'active' | 'resolved' | 'entered_in_error';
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
}

export interface CreatePatientPayload {
  name: string;
  surname: string;
  dateOfBirth: string;
  gender: 'M' | 'F' | 'Other';
  fiscalCode: string;
  nationality?: string;
  phone?: string;
  email?: string;
  status?: 'Attivo' | 'Inattivo' | 'Deceduto';
  bloodType?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  anamnesis?: PatientAnamnesisInput;
}

export interface UpdatePatientPayload extends Partial<CreatePatientPayload> {
  id: number;
}

/**
 * Patient Service - API client for patient operations
 */
class PatientService {
  private static extractPatients(response: any): Patient[] {
    const payload = response?.data?.data;
    if (Array.isArray(payload)) return payload;
    if (payload?.patients && Array.isArray(payload.patients)) return payload.patients;
    return [];
  }

  static async getAllPatients(): Promise<Patient[]> {
    try {
      const response = await apiClient.get<PatientListResponse>('/api/patients');
      return PatientService.extractPatients(response);
    } catch (error) {
      console.error('Failed to fetch patients:', error);
      throw error;
    }
  }

  static async getPatientById(id: number): Promise<Patient> {
    try {
      const response = await apiClient.get<PatientDetailResponse>(`/api/patients/${id}`);
      return response.data.data;
    } catch (error) {
      console.error(`Failed to fetch patient ${id}:`, error);
      throw error;
    }
  }

  static async searchPatients(query: string): Promise<Patient[]> {
    try {
      const response = await apiClient.get<PatientListResponse>('/api/patients', {
        params: { q: query }
      });
      return PatientService.extractPatients(response);
    } catch (error) {
      console.error('Failed to search patients:', error);
      throw error;
    }
  }

  static async createPatient(data: CreatePatientPayload): Promise<Patient> {
    try {
      const response = await apiClient.post<PatientDetailResponse>('/api/patients', data);
      return response.data.data;
    } catch (error) {
      console.error('Failed to create patient:', error);
      throw error;
    }
  }

  static async updatePatient(id: number, data: Partial<CreatePatientPayload>): Promise<Patient> {
    try {
      const response = await apiClient.put<PatientDetailResponse>(`/api/patients/${id}`, data);
      return response.data.data;
    } catch (error) {
      console.error(`Failed to update patient ${id}:`, error);
      throw error;
    }
  }

  static async deletePatient(id: number): Promise<void> {
    try {
      await apiClient.delete(`/api/patients/${id}`);
    } catch (error) {
      console.error(`Failed to delete patient ${id}:`, error);
      throw error;
    }
  }

  static async getPatientVisitHistory(id: number): Promise<PatientVisitHistoryEntry[]> {
    try {
      const response = await apiClient.get(`/api/visits/patients/${id}/visits`);
      return response.data?.data?.visits ?? [];
    } catch (error) {
      console.error(`Failed to fetch visit history for patient ${id}:`, error);
      throw error;
    }
  }

  static async getPatientExamHistory(id: number): Promise<PatientExamHistoryEntry[]> {
    try {
      const response = await apiClient.get(`/api/patients/${id}/exams`);
      return response.data?.data?.history ?? [];
    } catch (error) {
      console.error(`Failed to fetch exam history for patient ${id}:`, error);
      throw error;
    }
  }

  static async getPatientClinicalHistory(id: number): Promise<PatientClinicalHistory> {
    try {
      const response = await apiClient.get<{ success: boolean; data: PatientClinicalHistory }>(
        `/api/patients/${id}/history`
      );
      return response.data.data;
    } catch (error) {
      console.error(`Failed to fetch clinical history for patient ${id}:`, error);
      throw error;
    }
  }
}

export default PatientService;
