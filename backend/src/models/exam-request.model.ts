import { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { logger } from '../utils/logger';

export enum ExamRequestStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

export interface ExamRequest extends RowDataPacket {
  id: number;
  patient_id: number;
  exam_type_id: number;
  requested_by: number; // Doctor ID
  request_date: Date;
  status: ExamRequestStatus;
  notes?: string;
  created_at: Date;
  updated_at: Date;
}

export interface ExamRequestDetail extends ExamRequest {
  patient_name: string;
  exam_type_name: string;
  exam_cost: number;
  exam_reference_min: string | null;
  exam_reference_max: string | null;
  exam_unit: string | null;
  exam_normal_range: string | null;
  doctor_name: string;
}

/**
 * Create an exam request (prescription)
 */
export async function createExamRequest(
  patientId: number,
  examTypeId: number,
  requestedBy: number,
  notes?: string,
  connection?: PoolConnection
): Promise<ExamRequest> {
  const conn = connection || await pool!.getConnection();
  try {
    const [result] = await conn.execute(
      `INSERT INTO exam_requests 
        (patient_id, exam_type_id, requested_by, request_date, status, notes)
       VALUES (?, ?, ?, NOW(), ?, ?)`,
      [patientId, examTypeId, requestedBy, ExamRequestStatus.PENDING, notes || null]
    );

    const insertId = (result as any).insertId;
    const request = await getExamRequestById(insertId, conn);
    logger.info(`Exam request created: ${insertId} for patient ${patientId}`);
    return request!;
  } finally {
    if (!connection) conn.release();
  }
}

/**
 * Get exam request by ID with details
 */
export async function getExamRequestById(
  id: number,
  connection?: PoolConnection
): Promise<ExamRequestDetail | null> {
  const conn = connection || await pool!.getConnection();
  try {
    const [rows] = await conn.execute(
      `SELECT 
         er.id, er.patient_id, er.exam_type_id, er.requested_by, er.request_date,
         er.status, er.notes, er.created_at, er.updated_at,
         p.name AS patient_name,
         et.name AS exam_type_name, et.cost AS exam_cost,
         et.reference_values_min AS exam_reference_min,
         et.reference_values_max AS exam_reference_max,
         et.unit AS exam_unit, et.normal_range AS exam_normal_range,
         d.name AS doctor_name
       FROM exam_requests er
       JOIN patients p ON er.patient_id = p.id
       JOIN exam_types et ON er.exam_type_id = et.id
       JOIN doctors d ON er.requested_by = d.id
       WHERE er.id = ?`,
      [id]
    );

    const results = rows as ExamRequestDetail[];
    return results.length > 0 ? results[0] : null;
  } finally {
    if (!connection) conn.release();
  }
}

/**
 * Get all exam requests for a patient
 */
export async function getExamRequestsByPatient(patientId: number): Promise<ExamRequestDetail[]> {
  const conn = await pool!.getConnection();
  try {
    const [rows] = await conn.execute(
      `SELECT 
         er.id, er.patient_id, er.exam_type_id, er.requested_by, er.request_date,
         er.status, er.notes, er.created_at, er.updated_at,
         p.name AS patient_name,
         et.name AS exam_type_name, et.cost AS exam_cost,
         et.reference_values_min AS exam_reference_min,
         et.reference_values_max AS exam_reference_max,
         et.unit AS exam_unit, et.normal_range AS exam_normal_range,
         d.name AS doctor_name
       FROM exam_requests er
       JOIN patients p ON er.patient_id = p.id
       JOIN exam_types et ON er.exam_type_id = et.id
       JOIN doctors d ON er.requested_by = d.id
       WHERE er.patient_id = ?
       ORDER BY er.request_date DESC`,
      [patientId]
    );

    return rows as ExamRequestDetail[];
  } finally {
    conn.release();
  }
}

/**
 * Get pending exam requests
 */
export async function getPendingExamRequests(
  patientId?: number,
  doctorId?: number,
  assignedBefore?: Date
): Promise<ExamRequestDetail[]> {
  const conn = await pool!.getConnection();
  try {
    let query = `SELECT 
         er.id, er.patient_id, er.exam_type_id, er.requested_by, er.request_date,
         er.status, er.notes, er.created_at, er.updated_at,
         p.name AS patient_name,
         et.name AS exam_type_name, et.cost AS exam_cost,
         et.reference_values_min AS exam_reference_min,
         et.reference_values_max AS exam_reference_max,
         et.unit AS exam_unit, et.normal_range AS exam_normal_range,
         d.name AS doctor_name
       FROM exam_requests er
       JOIN patients p ON er.patient_id = p.id
       JOIN exam_types et ON er.exam_type_id = et.id
       JOIN doctors d ON er.requested_by = d.id
       WHERE er.status = ?`;

    const params: any[] = [ExamRequestStatus.PENDING];

    if (patientId) {
      query += ` AND er.patient_id = ?`;
      params.push(patientId);
    }

    if (doctorId) {
      query += ` AND er.requested_by = ?`;
      params.push(doctorId);
    }

    if (assignedBefore) {
      query += ` AND er.request_date <= ?`;
      params.push(assignedBefore);
    }

    query += ` ORDER BY er.request_date ASC`;

    const [rows] = await conn.execute(query, params);
    return rows as ExamRequestDetail[];
  } finally {
    conn.release();
  }
}

/**
 * Update exam request status
 */
export async function updateExamRequestStatus(
  id: number,
  status: ExamRequestStatus,
  notes?: string,
  connection?: PoolConnection
): Promise<ExamRequestDetail | null> {
  const conn = connection || await pool!.getConnection();
  try {
    let updateQuery = `UPDATE exam_requests SET status = ?`;
    const params: any[] = [status];

    if (notes !== undefined) {
      updateQuery += `, notes = ?`;
      params.push(notes);
    }

    updateQuery += ` WHERE id = ?`;
    params.push(id);

    await conn.execute(updateQuery, params);

    logger.info(`Exam request ${id} status updated to ${status}`);
    return getExamRequestById(id, conn);
  } finally {
    if (!connection) conn.release();
  }
}

/**
 * Cancel an exam request
 */
export async function cancelExamRequest(id: number, reason?: string): Promise<ExamRequestDetail | null> {
  return updateExamRequestStatus(id, ExamRequestStatus.CANCELLED, reason);
}
