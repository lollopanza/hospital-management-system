import apiClient from './api.service';

// ─── Interfaces per ogni vista ──────────────────────────────────────────────

/** v_ward_occupancy */
export interface WardOccupancy {
  id: number;
  name: string;
  total_beds: number;
  occupied_beds: number;
  available_beds: number;
  occupancy_percentage: number;
}

/** v_ward_bed_status */
export interface WardBedStatus {
  ward_id: number;
  ward_name: string;
  available_beds: number;
  occupied_beds: number;
  maintenance_beds: number;
  total_beds: number;
}

/** v_active_admissions_by_ward */
export interface ActiveAdmissionByWard {
  ward_id: number;
  ward_name: string;
  active_admissions: number;
  patient_names: string | null;
}

/** v_admission_status_summary */
export interface AdmissionStatusSummary {
  status: string;
  count: number;
  percentage: number;
}

/** v_doctor_admission_stats */
export interface DoctorAdmissionStat {
  doctor_id: number;
  doctor_name: string;
  total_admissions: number;
  unique_patients: number;
  avg_length_of_stay_days: number | null;
  active_admissions: number;
}

/** v_exam_request_stats */
export interface ExamRequestStat {
  exam_type_id: number;
  exam_type_name: string;
  total_requests: number;
  completed_requests: number;
  pending_requests: number;
  completion_rate: number | null;
  avg_execution_time: number | null;
}

/** v_patient_demographics */
export interface PatientDemographic {
  age_range: string;
  gender: string;
  count: number;
}

/** Risposta dell'endpoint /api/reports/dashboard */
export interface DashboardReport {
  /** v_ward_occupancy */
  wardOccupancy?: WardOccupancy[];
  /** v_admission_status_summary (può essere oggetto o array) */
  admissionStats?: any;
  /** v_exam_request_stats (può essere oggetto o array) */
  examStats?: any;
  /** v_patient_demographics */
  patientDemographics?: PatientDemographic[];
  /** v_doctor_admission_stats */
  topDoctors?: DoctorAdmissionStat[];
  /** v_active_admissions_by_ward */
  activeAdmissions?: ActiveAdmissionByWard[];
}

// ─── Helpers interni ─────────────────────────────────────────────────────────

/** Normalizza la risposta in un array (gestisce sia array diretto sia wrapping) */
const toArray = <T>(data: any, key?: string): T[] => {
  if (Array.isArray(data)) return data as T[];
  if (key && Array.isArray(data?.[key])) return data[key] as T[];
  return [];
};

const pickValue = (row: any, keys: string[]): any => {
  for (const key of keys) {
    const value = row?.[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
};

const normalizeWardOccupancyRows = (data: any): WardOccupancy[] => {
  const rows = toArray<any>(data, 'wards');
  return rows.map((row: any) => ({
    id: Number(pickValue(row, ['id', 'wardId', 'ward_id']) ?? 0),
    name: pickValue(row, ['name', 'wardName', 'ward_name']) ?? '—',
    total_beds: Number(pickValue(row, ['total_beds', 'totalBeds', 'total_beds']) ?? 0),
    occupied_beds: Number(pickValue(row, ['occupied_beds', 'occupiedBeds', 'occupied_beds']) ?? 0),
    available_beds: Number(pickValue(row, ['available_beds', 'availableBeds', 'available_beds']) ?? 0),
    occupancy_percentage: Number(pickValue(row, ['occupancy_percentage', 'occupancyPercentage', 'occupancy_percentage']) ?? 0),
  }));
};

const normalizeActiveAdmissionRows = (data: any): ActiveAdmissionByWard[] => {
  const rows = toArray<any>(data, 'wards');
  return rows.map((row: any) => ({
    ward_id: Number(pickValue(row, ['ward_id', 'wardId', 'id']) ?? 0),
    ward_name: pickValue(row, ['ward_name', 'wardName', 'name']) ?? '—',
    active_admissions: Number(pickValue(row, ['active_admissions', 'activeAdmissions', 'activeCount', 'active_count']) ?? 0),
    patient_names: pickValue(row, ['patient_names', 'patientNames', 'patients']) ?? null,
  }));
};

const normalizeDoctorRows = (data: any): DoctorAdmissionStat[] => {
  const rows = toArray<any>(data, 'doctors');
  return rows.map((row: any) => ({
    doctor_id: Number(pickValue(row, ['doctor_id', 'doctorId', 'id']) ?? 0),
    doctor_name: pickValue(row, ['doctor_name', 'doctorName', 'name']) ?? '—',
    total_admissions: Number(pickValue(row, ['total_admissions', 'totalAdmissions', 'admissions']) ?? 0),
    unique_patients: Number(pickValue(row, ['unique_patients', 'uniquePatients', 'patientsManaged']) ?? 0),
    avg_length_of_stay_days: Number(pickValue(row, ['avg_length_of_stay_days', 'avgLengthOfStayDays', 'avgAdmissionDuration']) ?? 0),
    active_admissions: Number(pickValue(row, ['active_admissions', 'activeAdmissions']) ?? 0),
  }));
};

const normalizeExamRows = (data: any): ExamRequestStat[] => {
  const rows = toArray<any>(data, 'exams');
  return rows.map((row: any) => ({
    exam_type_id: Number(pickValue(row, ['exam_type_id', 'examTypeId', 'id']) ?? 0),
    exam_type_name: pickValue(row, ['exam_type_name', 'examTypeName', 'name']) ?? '—',
    total_requests: Number(pickValue(row, ['total_requests', 'totalRequests', 'count']) ?? 0),
    completed_requests: Number(pickValue(row, ['completed_requests', 'completedRequests']) ?? 0),
    pending_requests: Number(pickValue(row, ['pending_requests', 'pendingRequests']) ?? 0),
    completion_rate: Number(pickValue(row, ['completion_rate', 'completionRate']) ?? 0),
    avg_execution_time: Number(pickValue(row, ['avg_execution_time', 'avgExecutionTimeMinutes', 'avgExecutionTime']) ?? 0),
  }));
};

const normalizePatientDemographyRows = (data: any): PatientDemographic[] => {
  if (!data || typeof data !== 'object') return [];

  if (Array.isArray(data)) {
    return data.map((row: any) => ({
      age_range: pickValue(row, ['age_range', 'ageRange']) ?? 'N/D',
      gender: pickValue(row, ['gender', 'genderDistribution']) ?? 'N/D',
      count: Number(pickValue(row, ['count', 'value']) ?? 0),
    }));
  }

  const ageRows = Array.isArray(data.ageDistribution)
    ? data.ageDistribution
    : Array.isArray(data.age_distribution)
      ? data.age_distribution
      : [];

  const genderRows = Array.isArray(data.genderDistribution)
    ? data.genderDistribution
    : Array.isArray(data.gender_distribution)
      ? data.gender_distribution
      : [];

  const rows: PatientDemographic[] = [];

  ageRows.forEach((row: any) => {
    rows.push({
      age_range: pickValue(row, ['ageRange', 'age_range']) ?? 'N/D',
      gender: 'Totale',
      count: Number(pickValue(row, ['count', 'value']) ?? 0),
    });
  });

  genderRows.forEach((row: any) => {
    rows.push({
      age_range: 'Totale',
      gender: pickValue(row, ['gender']) ?? 'N/D',
      count: Number(pickValue(row, ['count', 'value']) ?? 0),
    });
  });

  if (rows.length === 0) {
    const fallbackRows = toArray<any>(data, 'data');
    return fallbackRows.map((row: any) => ({
      age_range: pickValue(row, ['age_range', 'ageRange']) ?? 'N/D',
      gender: pickValue(row, ['gender', 'genderDistribution']) ?? 'N/D',
      count: Number(pickValue(row, ['count', 'value']) ?? 0),
    }));
  }

  return rows;
};

const normalizeAdmissionStats = (data: any): any => {
  if (Array.isArray(data)) {
    return {
      statusBreakdown: data.map((row: any) => ({
        status: pickValue(row, ['status']) ?? 'unknown',
        count: Number(pickValue(row, ['count']) ?? 0),
        percentage: Number(pickValue(row, ['percentage']) ?? 0),
      })),
    };
  }

  const source = data && typeof data === 'object' ? data : {};
  const active = Number(pickValue(source, ['activeAdmissions', 'active_admissions', 'active']) ?? 0);
  const discharged = Number(pickValue(source, ['dischargedAdmissions', 'discharged_admissions', 'discharged']) ?? 0);
  const total = Number(pickValue(source, ['totalAdmissions', 'total_admissions', 'total']) ?? 0);

  return {
    ...source,
    totalAdmissions: total,
    activeAdmissions: active,
    dischargedAdmissions: discharged,
    statusBreakdown: [
      { status: 'active', count: active, percentage: total > 0 ? Math.round((active / total) * 100) : 0 },
      { status: 'discharged', count: discharged, percentage: total > 0 ? Math.round((discharged / total) * 100) : 0 },
    ],
  };
};

const normalizeExamStats = (data: any): any => {
  if (Array.isArray(data)) {
    const breakdown = normalizeExamRows(data);
    const totalRequests = breakdown.reduce((sum, row) => sum + Number(row.total_requests ?? 0), 0);
    const completedRequests = breakdown.reduce((sum, row) => sum + Number(row.completed_requests ?? 0), 0);
    const pendingRequests = breakdown.reduce((sum, row) => sum + Number(row.pending_requests ?? 0), 0);

    return {
      totalRequests,
      totalExams: totalRequests,
      completedRequests,
      pendingRequests,
      completion_rate: totalRequests > 0 ? Math.round((completedRequests / totalRequests) * 100) : 0,
      avg_execution_time: breakdown.length > 0
        ? Math.round(breakdown.reduce((sum, row) => sum + Number(row.avg_execution_time ?? 0), 0) / breakdown.length)
        : 0,
      examBreakdown: breakdown,
    };
  }

  const source = data && typeof data === 'object' ? data : {};
  const breakdown = normalizeExamRows(pickValue(source, ['examBreakdown', 'breakdown', 'data', 'exams', 'mostCommonExams', 'most_common_exams']));
  const totalRequests = Number(pickValue(source, ['totalRequests', 'total_requests', 'totalExams', 'total_exams']) ?? 0);
  const completedRequests = Number(pickValue(source, ['completedRequests', 'completed_requests', 'completed']) ?? 0);
  const pendingRequests = Number(pickValue(source, ['pendingRequests', 'pending_requests', 'pending']) ?? 0);
  const completionRate = Number(pickValue(source, ['completionRate', 'completion_rate']) ?? 0);
  const avgExecutionTime = Number(pickValue(source, ['avgExecutionTimeMinutes', 'avg_execution_time_minutes', 'avgExecutionTime', 'avg_execution_time']) ?? 0);

  return {
    ...source,
    totalRequests,
    totalExams: totalRequests,
    completedRequests,
    pendingRequests,
    completion_rate: completionRate,
    avg_execution_time: avgExecutionTime,
    examBreakdown: breakdown,
  };
};

export const normalizeDashboardReport = (data: any): DashboardReport => {
  const normalizedAdmissionStats = normalizeAdmissionStats(data?.admissionStats ?? data?.admission_stats);
  const normalizedExamStats = normalizeExamStats(data?.examStats ?? data?.exam_stats);

  return {
    wardOccupancy: normalizeWardOccupancyRows(data?.wardOccupancy ?? data?.ward_occupancy),
    admissionStats: normalizedAdmissionStats,
    examStats: normalizedExamStats,
    patientDemographics: normalizePatientDemographyRows(data?.patientDemographics ?? data?.patient_demographics),
    topDoctors: normalizeDoctorRows(data?.topDoctors ?? data?.top_doctors ?? data?.doctorPerformance ?? data?.doctor_performance),
    activeAdmissions: normalizeActiveAdmissionRows(data?.activeAdmissions ?? data?.active_admissions),
  };
};

// ─── Service ─────────────────────────────────────────────────────────────────

const reportService = {
  /**
   * Carica il report aggregato del dashboard.
   * Contiene dati da: v_ward_occupancy, v_admission_status_summary,
   * v_exam_request_stats, v_patient_demographics,
   * v_doctor_admission_stats, v_active_admissions_by_ward
   */
  getDashboard: async (): Promise<DashboardReport> => {
    const response = await apiClient.get('/api/reports/dashboard');
    return normalizeDashboardReport(response.data.data);
  },

  /**
   * v_ward_occupancy – occupazione letti per reparto
   */
  getWardOccupancy: async (): Promise<WardOccupancy[]> => {
    const response = await apiClient.get('/api/reports/ward-occupancy');
    return normalizeWardOccupancyRows(response.data.data);
  },

  /**
   * v_ward_bed_status – stato letti (disponibili / occupati / manutenzione)
   */
  getWardBedStatus: async (): Promise<WardBedStatus[]> => {
    const response = await apiClient.get('/api/reports/ward-bed-status');
    return toArray<WardBedStatus>(response.data.data, 'wards');
  },

  /**
   * v_active_admissions_by_ward – ricoveri attivi per reparto
   */
  getActiveAdmissionsByWard: async (): Promise<ActiveAdmissionByWard[]> => {
    const response = await apiClient.get('/api/reports/active-admissions');
    return normalizeActiveAdmissionRows(response.data.data);
  },

  /**
   * v_admission_status_summary – riepilogo stati ricoveri con percentuali
   */
  getAdmissionStatusSummary: async (): Promise<AdmissionStatusSummary[]> => {
    const response = await apiClient.get('/api/reports/admissions');
    const normalized = normalizeAdmissionStats(response.data.data);
    return Array.isArray(normalized?.statusBreakdown) ? normalized.statusBreakdown : [];
  },

  /**
   * v_doctor_admission_stats – statistiche ricoveri per medico
   */
  getDoctorAdmissionStats: async (): Promise<DoctorAdmissionStat[]> => {
    const response = await apiClient.get('/api/reports/doctor-performance');
    return normalizeDoctorRows(response.data.data);
  },

  /**
   * v_exam_request_stats – statistiche richieste esami per tipo
   */
  getExamRequestStats: async (): Promise<ExamRequestStat[]> => {
    const response = await apiClient.get('/api/reports/exams');
    return normalizeExamRows(response.data.data);
  },

  /**
   * v_patient_demographics – distribuzione demografica pazienti
   */
  getPatientDemographics: async (): Promise<PatientDemographic[]> => {
    const response = await apiClient.get('/api/reports/patient-demographics');
    return normalizePatientDemographyRows(response.data.data);
  },
};

export default reportService;