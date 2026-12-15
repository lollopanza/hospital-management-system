import apiClient from './api.service';

export interface Ward {
  id: number;
  name: string;
  capacity: number;
  headDoctorId?: number;
  headDoctorName?: string;
  headDoctorSurname?: string;
}

export interface CreateWardPayload {
  name: string;
  capacity: number;
  headDoctorId?: number;
}

export interface DoctorAssignment {
  id: number;
  doctor_id: number;
  doctor_name: string;
  doctor_surname?: string;
  doctor_license?: string;
  ward_id: number;
  hours_per_week: number;
  assigned_date: string;
}

export type BedStatus = 'available' | 'occupied' | 'maintenance';

export interface Bed {
  id: number;
  ward_id: number;
  bed_number: string;
  status: BedStatus;
}

const wardService = {
  getWards: async (): Promise<Ward[]> => {
    const response = await apiClient.get('/api/wards');
    return Array.isArray(response.data.data) ? response.data.data : [];
  },

  createWard: async (payload: CreateWardPayload): Promise<Ward> => {
    const response = await apiClient.post('/api/wards', payload);
    return response.data.data as Ward;
  },

  increaseCapacity: async (wardId: number, additionalBeds: number): Promise<Ward> => {
    const response = await apiClient.put(`/api/wards/${wardId}/capacity`, {
      additionalBeds
    });
    return response.data.data as Ward;
  },

  setHeadDoctor: async (wardId: number, doctorId: number): Promise<Ward> => {
    const response = await apiClient.put(`/api/wards/${wardId}/head-doctor`, { doctorId });
    return response.data.data as Ward;
  },

  assignDoctorToWard: async (wardId: number, doctorId: number, hoursPerWeek: number = 40): Promise<DoctorAssignment> => {
    const response = await apiClient.post(`/api/wards/${wardId}/doctors`, { doctorId, hoursPerWeek });
    return response.data.data as DoctorAssignment;
  },

  getDoctorsForWard: async (wardId: number): Promise<DoctorAssignment[]> => {
    const response = await apiClient.get(`/api/wards/${wardId}/doctors`);
    return Array.isArray(response.data.data) ? response.data.data : [];
  },

  removeDoctorFromWard: async (wardId: number, doctorId: number): Promise<void> => {
    await apiClient.delete(`/api/wards/${wardId}/doctors`, { data: { doctorId } });
  },

  getBedsForWard: async (wardId: number): Promise<Bed[]> => {
    const response = await apiClient.get(`/api/beds/ward/${wardId}`);
    return Array.isArray(response.data.data) ? response.data.data : [];
  },

  updateBedStatus: async (
    bedId: number,
    status: Extract<BedStatus, 'available' | 'maintenance'>
  ): Promise<void> => {
    await apiClient.put(`/api/beds/${bedId}/status`, { status });
  }
};

export default wardService;
