/**
 * Bed Assignment Model
 * Queries per storico allocazioni posti letto
 */

import { pool } from '../config/database';
import { PoolConnection, RowDataPacket } from 'mysql2/promise';

export interface BedAssignment extends RowDataPacket {
  id: number;
  bed_id: number;
  patient_id: number;
  admission_id: number;
  check_in: Date;
  check_out: Date | null;
  created_at: Date;
  updated_at: Date;
}

/**
 * Create new bed assignment
 */
export async function createAssignment(
  bedId: number,
  admissionId: number,
  checkIn: Date
): Promise<BedAssignment> {
  const [result] = await pool!.execute<any>(
    `INSERT INTO bed_assignments (bed_id, admission_id, check_in, created_at, updated_at)
     VALUES (?, ?, ?, NOW(), NOW())`,
    [bedId, admissionId, checkIn]
  );

  const insertId = (result as any).insertId as number;
  const created = await getAssignmentById(insertId);
  return created!;
}

/**
 * Get assignment by ID
 */
export async function getAssignmentById(id: number): Promise<BedAssignment | null> {
  const [rows] = await pool!.execute<BedAssignment[]>(
    `SELECT ba.*, a.patient_id
     FROM bed_assignments ba
     JOIN admissions a ON a.id = ba.admission_id
     WHERE ba.id = ?`,
    [id]
  );
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Get current assignment for a bed (check_out IS NULL)
 */
export async function getCurrentAssignment(
  bedId: number,
  connection?: PoolConnection
): Promise<BedAssignment | null> {
  const db = connection || pool!;
  const [rows] = await db.execute<BedAssignment[]>(
    `SELECT ba.*, a.patient_id
     FROM bed_assignments ba
     JOIN admissions a ON a.id = ba.admission_id
     WHERE ba.bed_id = ? AND ba.check_out IS NULL`,
    [bedId]
  );
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Get all assignments for a bed (history)
 */
export async function getAssignmentHistory(bedId: number): Promise<BedAssignment[]> {
  const [rows] = await pool!.execute<BedAssignment[]>(
    `SELECT ba.*, a.patient_id
     FROM bed_assignments ba
     JOIN admissions a ON a.id = ba.admission_id
     WHERE ba.bed_id = ? ORDER BY ba.check_in DESC`,
    [bedId]
  );
  return rows;
}

/**
 * Get assignments for a patient
 */
export async function getPatientAssignments(patientId: number): Promise<BedAssignment[]> {
  const [rows] = await pool!.execute<BedAssignment[]>(
    `SELECT ba.*, a.patient_id
     FROM bed_assignments ba
     JOIN admissions a ON a.id = ba.admission_id
     WHERE a.patient_id = ? ORDER BY ba.check_in DESC`,
    [patientId]
  );
  return rows;
}

/**
 * Close assignment (patient discharged/transferred)
 */
export async function closeAssignment(
  assignmentId: number,
  checkOut: Date,
  connection?: PoolConnection
): Promise<void> {
  const db = connection || pool!;
  await db.execute(
    `UPDATE bed_assignments SET check_out = ?, updated_at = NOW() WHERE id = ?`,
    [checkOut, assignmentId]
  );
}

/**
 * Get assignment with patient and bed details
 */
export async function getAssignmentDetails(assignmentId: number): Promise<any> {
  const [rows] = await pool!.execute<any>(
    `SELECT 
       ba.*,
       b.bed_number,
       w.name as ward_name,
       p.fiscal_code, p.name as patient_name, p.surname as patient_surname
     FROM bed_assignments ba
     JOIN beds b ON ba.bed_id = b.id
     JOIN wards w ON b.ward_id = w.id
     JOIN admissions a ON a.id = ba.admission_id
     JOIN patients p ON a.patient_id = p.id
     WHERE ba.id = ?`,
    [assignmentId]
  );
  return (rows as any[]).length > 0 ? (rows as any[])[0] : null;
}
