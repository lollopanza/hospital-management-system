import apiClient from './api.service';

export interface Visit {
  id: number;
  patientId: number;
  patientName: string;
  doctorId: number;
  doctorName: string;
  visitDate: string;
  visitTime: string;
  reason: string;
  status: string;
  diagnosis?: string;
  treatment?: string;
  notes?: string;
  outcome?: string;
}

export interface ScheduleVisitPayload {
  patientId: number;
  doctorId: number;
  visitDate: string;
  visitTime: string;
  reason: string;
}

export interface VisitOutcomePayload {
  diagnosis: string;
  treatment: string;
  notes?: string;
  outcome: string;
}

const normalizeVisit = (visit: any): Visit => ({
  ...visit,
  id: Number(visit.id),
  patientId: Number(visit.patientId ?? visit.patient_id),
  patientName: visit.patientName ?? visit.patient_name ?? '',
  doctorId: Number(visit.doctorId ?? visit.doctor_id),
  doctorName: visit.doctorName ?? visit.doctor_name ?? '',
  visitDate: visit.visitDate ?? visit.visit_date ?? '',
  visitTime: visit.visitTime ?? visit.visit_time ?? '',
  status: visit.status ?? ''
});

const visitService = {
  listVisits: async (filters: {
    visitDate?: string;
    doctorId?: number;
    patientId?: number;
  }): Promise<Visit[]> => {
    const params: Record<string, string | number> = {};
    if (filters.visitDate) params.visitDate = filters.visitDate;
    if (filters.doctorId) params.doctorId = filters.doctorId;
    if (filters.patientId) params.patientId = filters.patientId;

    const response = await apiClient.get('/api/visits', { params });
    return Array.isArray(response.data.data)
      ? response.data.data.map(normalizeVisit)
      : [];
  },

  scheduleVisit: async (payload: ScheduleVisitPayload): Promise<Visit> => {
    const response = await apiClient.post('/api/visits', payload);
    return normalizeVisit(response.data.data);
  },

  recordOutcome: async (visitId: number, payload: VisitOutcomePayload): Promise<Visit> => {
    const response = await apiClient.put(`/api/visits/${visitId}`, payload);
    return normalizeVisit(response.data.data);
  },

  cancelVisit: async (visitId: number): Promise<Visit> => {
    const response = await apiClient.delete(`/api/visits/${visitId}`);
    return normalizeVisit(response.data.data);
  }
};

export default visitService;
