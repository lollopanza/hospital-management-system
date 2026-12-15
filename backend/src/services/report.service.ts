import { pool } from '../config/database';
import { logger } from '../utils/logger';
import * as admissionModel from '../models/admission.model';
import * as patientModel from '../models/patient.model';
import * as examRequestModel from '../models/exam-request.model';
import * as examResultModel from '../models/exam-result.model';
import * as bedModel from '../models/bed.model';
import * as wardModel from '../models/ward.model';

export interface WardOccupancyReport {
  wardId: number;
  wardName: string;
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  occupancyPercentage: number;
}

export interface AdmissionStatistics {
  totalAdmissions: number;
  activeAdmissions: number;
  dischargedAdmissions: number;
  avgLengthOfStayDays: number;
  admissionsByWard: Array<{
    wardId: number;
    wardName: string;
    count: number;
  }>;
  commonDiagnoses: Array<{
    diagnosis: string;
    count: number;
  }>;
}

export interface ExamStatistics {
  totalRequests: number;
  completedRequests: number;
  pendingRequests: number;
  avgExecutionTimeMinutes: number;
  mostCommonExams: Array<{
    examTypeName: string;
    count: number;
    cost: number;
  }>;
  abnormalResults: number;
  abnormalPercentage: number;
}

export interface PatientDemographics {
  totalPatients: number;
  ageDistribution: Array<{
    ageRange: string;
    count: number;
  }>;
  genderDistribution: Array<{
    gender: string;
    count: number;
  }>;
  chronicConditions: Array<{
    condition: string;
    count: number;
  }>;
}

export interface DoctorPerformance {
  doctorId: number;
  doctorName: string;
  totalAdmissions: number;
  patientsManaged: number;
  avgAdmissionDuration: number;
  totalVisits: number;
  totalExamsPrescribed: number;
}

export class ReportService {
  /**
   * Get real-time ward occupancy report
   */
  static async getWardOccupancy(wardId?: number): Promise<WardOccupancyReport[]> {
    const conn = await pool!.getConnection();
    try {
      let query = `SELECT 
         w.id, w.name,
         COUNT(b.id) as total_beds,
         SUM(CASE WHEN b.operational_status = 'active' AND ba.id IS NOT NULL THEN 1 ELSE 0 END) as occupied_beds,
         SUM(CASE WHEN b.operational_status = 'active' AND ba.id IS NULL THEN 1 ELSE 0 END) as available_beds
       FROM wards w
       LEFT JOIN beds b ON w.id = b.ward_id
       LEFT JOIN bed_assignments ba ON ba.bed_id = b.id AND ba.check_out IS NULL`;

      const params: any[] = [];

      if (wardId) {
        query += ` WHERE w.id = ?`;
        params.push(wardId);
      }

      query += ` GROUP BY w.id, w.name ORDER BY w.name ASC`;

      const [rows] = await conn.execute(query, params);
      const results = rows as any[];

      return results.map((row) => ({
        wardId: row.id,
        wardName: row.name,
        totalBeds: row.total_beds || 0,
        occupiedBeds: row.occupied_beds || 0,
        availableBeds: row.available_beds || 0,
        occupancyPercentage: row.total_beds ? Math.round(((row.occupied_beds || 0) / row.total_beds) * 100) : 0
      }));
    } finally {
      conn.release();
    }
  }

  /**
   * Get admissions by doctor within date range
   */
  static async getAdmissionsByDoctor(
    doctorId: number,
    startDate: string,
    endDate: string
  ): Promise<number> {
    const conn = await pool!.getConnection();
    try {
      const [rows] = await conn.execute(
        `SELECT COUNT(*) as count FROM admissions 
         WHERE doctor_id = ? AND admission_date BETWEEN ? AND ?`,
        [doctorId, startDate, endDate]
      );

      const results = rows as any[];
      return results[0].count || 0;
    } finally {
      conn.release();
    }
  }

  /**
   * Get comprehensive admission statistics
   */
  static async getAdmissionStatistics(): Promise<any[]> {
    const conn = await pool!.getConnection();
    try {
      const [rows] = await conn.query(
        `SELECT status, count, percentage
         FROM v_admission_status_summary
         ORDER BY count DESC`
      );

      logger.info('Admission status summary view retrieved');
      return rows as any[];
    } finally {
      conn.release();
    }
  }

  /**
   * Get comprehensive exam statistics
   */
  static async getExamStatistics(): Promise<any[]> {
    const conn = await pool!.getConnection();
    try {
      const [rows] = await conn.query(
        `SELECT exam_type_id, exam_type_name, total_requests, completed_requests,
                pending_requests, completion_rate, avg_execution_time
         FROM v_exam_request_stats
         ORDER BY total_requests DESC, exam_type_name ASC`
      );

      logger.info('Exam request statistics view retrieved');
      return rows as any[];
    } finally {
      conn.release();
    }
  }

  /**
   * Get patient demographics report
   */
  static async getPatientDemographics(): Promise<PatientDemographics> {
    const conn = await pool!.getConnection();
    try {
      // Total patients
      const [countRows] = await conn.execute('SELECT COUNT(*) as total FROM patients');
      const totalPatients = (countRows as any[])[0].total || 0;

      // Age distribution
      const [ageRows] = await conn.execute(
        `SELECT 
           CASE 
             WHEN YEAR(NOW()) - YEAR(date_of_birth) < 18 THEN '0-17'
             WHEN YEAR(NOW()) - YEAR(date_of_birth) < 30 THEN '18-29'
             WHEN YEAR(NOW()) - YEAR(date_of_birth) < 45 THEN '30-44'
             WHEN YEAR(NOW()) - YEAR(date_of_birth) < 60 THEN '45-59'
             WHEN YEAR(NOW()) - YEAR(date_of_birth) < 75 THEN '60-74'
             ELSE '75+'
           END as age_range,
           COUNT(*) as count
         FROM patients
         GROUP BY age_range
         ORDER BY age_range ASC`
      );

      // Gender distribution
      const [genderRows] = await conn.execute(
        `SELECT gender, COUNT(*) as count FROM patients
         GROUP BY gender ORDER BY count DESC`
      );

      // Chronic conditions (from anamnesis)
      const [conditionRows] = await conn.execute(
        `SELECT condition_name as chronicCondition, COUNT(*) as count
         FROM patient_conditions
         WHERE status = 'active'
         GROUP BY condition_name
         ORDER BY count DESC
         LIMIT 10`
      );

      logger.info('Patient demographics generated');

      return {
        totalPatients,
        ageDistribution: (ageRows as any[]).map((row) => ({
          ageRange: row.age_range,
          count: row.count
        })),
        genderDistribution: (genderRows as any[]).map((row) => ({
          gender: row.gender,
          count: row.count
        })),
        chronicConditions: (conditionRows as any[]).map((row) => ({
          condition: row.condition,
          count: row.count
        }))
      };
    } finally {
      conn.release();
    }
  }

  /**
   * Get doctor performance metrics
   */
  static async getDoctorPerformance(doctorId?: number): Promise<any[]> {
    const conn = await pool!.getConnection();
    try {
      let query = `SELECT doctor_id, doctor_name, total_admissions, unique_patients,
                          avg_length_of_stay_days, active_admissions
                   FROM v_doctor_admission_stats`;
      const params: any[] = [];

      if (doctorId) {
        query += ` WHERE doctor_id = ?`;
        params.push(doctorId);
      }

      query += ` ORDER BY total_admissions DESC, doctor_name ASC`;
      const [rows] = await conn.execute(query, params);

      logger.info(`Doctor admission statistics view retrieved${doctorId ? ` for doctor ${doctorId}` : ''}`);
      return rows as any[];
    } finally {
      conn.release();
    }
  }

  /**
   * Get active admissions per ward (real-time)
   */
  static async getActiveAdmissionsByWard(): Promise<any[]> {
    const conn = await pool!.getConnection();
    try {
      const [rows] = await conn.query(
        `SELECT ward_id, ward_name, active_admissions, patient_names
         FROM v_active_admissions_by_ward
         ORDER BY active_admissions DESC, ward_name ASC`
      );

      logger.info('Active admissions by ward view retrieved');
      return rows as any[];
    } finally {
      conn.release();
    }
  }

  static async getWardBedStatus(): Promise<any[]> {
    const conn = await pool!.getConnection();

    try {
      const [rows] = await conn.query(
        `SELECT * FROM v_ward_bed_status`
      );

      logger.info('Ward bed status retrieved');

      return rows as any[];
    } finally {
      conn.release();
    }
  }

  }
