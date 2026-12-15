import apiClient from './api.service';

export interface ExamType {
  id: number;
  name: string;
  description?: string;
  cost?: number;
  executionTimeMinutes?: number;
  referenceValuesMin?: string;
  referenceValuesMax?: string;
  unit?: string;
  normalRange?: string;
}

export interface CreateExamTypePayload {
  name: string;
  description?: string;
  cost: number;
  executionTimeMinutes: number;
  referenceValuesMin?: string;
  referenceValuesMax?: string;
  unit?: string;
  normalRange?: string;
}

export interface ExamRequest {
  id: number;
  patientId: number;
  patientName: string;
  examTypeId: number;
  examTypeName: string;
  examCost?: number;
  doctorName: string;
  status: string;
  requestDate: string;
  notes?: string;
  referenceValuesMin?: string;
  referenceValuesMax?: string;
  unit?: string;
  normalRange?: string;
}

export interface PrescribeExamPayload {
  patientId: number;
  examTypeId: number;
  requestedBy: number;
  notes?: string;
}

export interface RecordExamResultPayload {
  value: string;
  interpretation: string;
  notes?: string;
  items?: Array<{
    analyteCode?: string;
    analyteName: string;
    numericValue?: number;
    textValue?: string;
    unit?: string;
    referenceMin?: string;
    referenceMax?: string;
    referenceText?: string;
    interpretation?: string;
    notes?: string;
  }>;
}

const examService = {
  getExamTypes: async (): Promise<ExamType[]> => {
    const response = await apiClient.get('/api/exam-types');
    const payload = response.data.data;
    if (payload && Array.isArray(payload.exams)) {
      return payload.exams as ExamType[];
    }
    return [];
  },

  getPendingExamRequests: async (): Promise<ExamRequest[]> => {
    const response = await apiClient.get('/api/exam-requests');
    return Array.isArray(response.data.data) ? response.data.data : [];
  },

  createExamType: async (payload: CreateExamTypePayload): Promise<ExamType> => {
    const response = await apiClient.post('/api/exam-types', payload);
    return response.data.data as ExamType;
  },

  prescribeExam: async (payload: PrescribeExamPayload): Promise<ExamRequest> => {
    const response = await apiClient.post('/api/exam-requests', payload);
    return response.data.data as ExamRequest;
  },

  recordExamResult: async (requestId: number, payload: RecordExamResultPayload): Promise<ExamRequest> => {
    const response = await apiClient.put(`/api/exam-requests/${requestId}/result`, payload);
    return response.data.data as ExamRequest;
  }
};

export default examService;
