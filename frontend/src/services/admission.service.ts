import apiClient from './api.service';

export interface Doctor {
  id: number;
  name: string;
  surname: string;
  specialization?: string;
  isAvailable?: boolean;
  wardIds?: number[];
  wards?: Ward[];
}

export interface Ward {
  id: number;
  name: string;
  capacity?: number;
  totalBeds?: number;
}

export interface Admission {
  id: string;
  patient_id: string;
  doctor_id: string;
  ward_id: string;
  reason: string;
  diagnosis?: string | null;
  notes?: string | null;
  status: string;
  admission_date: string;
  discharge_date?: string | null;
  discharge_outcome?: string | null;
  patient_name?: string;
  patient_surname?: string;
  doctor_name?: string;
  ward_name?: string;
  bed_number?: string | null;
  transfer_without_bed?: boolean | number;
  operational_exception?: string | null;
}

export interface CreateAdmissionPayload {
  patientId: string;
  doctorId: string;
  wardId: string;
  reason: string;
  diagnosis?: string;
  notes?: string;
}

export interface DischargeAdmissionPayload {
  outcome: 'discharged_home' | 'transferred_facility' | 'deceased';
  notes?: string;
  dischargeDate?: string;
}

export interface TransferAdmissionPayload {
  newWardId: string;
  reason?: string;
  force?: boolean;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
}

class AdmissionService {
  private static extractAdmissions(response: any): Admission[] {
    const payload = response?.data?.data;
    if (Array.isArray(payload)) return payload;
    if (payload?.admissions && Array.isArray(payload.admissions)) return payload.admissions;
    return [];
  }

  static async getDoctors(): Promise<Doctor[]> {
    const response = await apiClient.get<ApiResponse<Doctor[]>>('/api/doctors');
    return Array.isArray(response.data.data) ? response.data.data : [];
  }

  static async getWards(): Promise<Ward[]> {
    const response = await apiClient.get<ApiResponse<Ward[]>>('/api/wards');
    return Array.isArray(response.data.data) ? response.data.data : [];
  }

  static async getWardsForDoctor(doctorId: number): Promise<Ward[]> {
    try {
      const response = await apiClient.get<ApiResponse<any[]>>(`/api/doctors/${doctorId}/wards`);
      const wardsData = Array.isArray(response.data.data) ? response.data.data : [];
      return wardsData.map((w: any) => ({
        id: w.ward_id,
        name: w.name
      }));
    } catch (error) {
      console.error('Errore nel caricamento reparti del medico:', error);
      return [];
    }
  }

  static async listAdmissions(filters: {
    doctorId?: string;
    wardId?: string;
    page?: number;
    limit?: number;
  }): Promise<Admission[]> {
    const params: Record<string, string | number> = {};
    if (filters.wardId) params.ward_id = filters.wardId;
    if (filters.doctorId && !filters.wardId) params.doctor_id = filters.doctorId;
    if (filters.page) params.page = filters.page;
    if (filters.limit) params.limit = filters.limit;

    if (!params.doctor_id && !params.ward_id) {
      return [];
    }

    const response = await apiClient.get<ApiResponse<any>>('/api/admissions', { params });

    return AdmissionService.extractAdmissions(response);
  }

  static async admitPatient(data: CreateAdmissionPayload): Promise<Admission> {
    const payload = {
      patient_id: data.patientId,
      doctor_id: data.doctorId,
      ward_id: data.wardId,
      reason: data.reason,
      diagnosis: data.diagnosis || null,
      notes: data.notes || null
    };

    try {
      const response = await apiClient.post<ApiResponse<Admission>>('/api/admissions', payload);
      return response.data.data;
    } catch (error: any) {
      const status = error?.response?.status;
      const apiMessage = error?.response?.data?.message;

      if (status === 403) {
        throw new Error(
          'Non puoi effettuare un nuovo ricovero: questa operazione è riservata a medici, primari e amministratori.'
        );
      }

      throw new Error(apiMessage || 'Impossibile ricoverare il paziente. Riprova più tardi.');
    }
  }

  static async dischargeAdmission(id: string, data: DischargeAdmissionPayload): Promise<void> {
    try {
      await apiClient.put(`/api/admissions/${id}/discharge`, {
        outcome: data.outcome,
        notes: data.notes,
        discharge_date: data.dischargeDate || new Date().toISOString().split('T')[0]
      });
    } catch (error: any) {
      throw new Error(
        error?.response?.data?.message ||
        'Impossibile completare la dimissione.'
      );
    }
  }

  static async transferAdmission(id: string, data: TransferAdmissionPayload): Promise<void> {
    try {
      // Send transfer request with force:true so backend will update ward_id
      // even if there are no available beds (backend will handle allocation or skip it).
      await apiClient.put(`/api/admissions/${id}/transfer`, {
        new_ward_id: data.newWardId,
        reason: data.reason || null,
        force: data.force || false
      });
    } catch (error: any) {
      const apiErrorCode = error?.response?.data?.error;
      const apiMessage = error?.response?.data?.message || error?.message;

      if (
        apiErrorCode === 'NO_AVAILABLE_BEDS'
        || /no (?:available )?beds|failed to allocate bed/i.test(apiMessage || '')
      ) {
        throw new Error('Trasferimento non possibile: nessun letto disponibile nel reparto di destinazione.');
      }

      throw new Error(apiMessage || 'Errore durante il trasferimento del ricovero.');
    }
  }
}

export default AdmissionService;
