/**
 * Admission Model
 * Queries e types per gestire i ricoveri
 */

import { pool } from '../config/database';
import { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { recordAuditEvent } from './audit.model';

// Enums
export enum AdmissionStatus {
  ACTIVE = 'active',
  TRANSFERRED = 'transferred',
  DISCHARGED = 'discharged',
  DECEASED = 'deceased'
}

export enum DischargeOutcome {
  DISCHARGED_HOME = 'discharged_home',
  TRANSFERRED_FACILITY = 'transferred_facility',
  DECEASED = 'deceased'
}

// Types
export interface Admission extends RowDataPacket {
  id: number;
  patient_id: number;
  doctor_id: number;
  ward_id: number;
  reason: string;
  diagnosis: string | null;
  notes: string | null;
  transfer_without_bed: 0 | 1;
  operational_exception: string | null;
  status: AdmissionStatus;
  admission_date: Date;
  discharge_date: Date | null;
  discharge_outcome: DischargeOutcome | null;
  created_at: Date;
  updated_at: Date;
}

const latestTransferProjection = `
  COALESCE((
    SELECT t.forced_without_bed
    FROM admission_transfers t
    WHERE t.admission_id = a.id
    ORDER BY t.transferred_at DESC, t.id DESC LIMIT 1
  ), 0) AS transfer_without_bed,
  (
    SELECT t.operational_exception
    FROM admission_transfers t
    WHERE t.admission_id = a.id
    ORDER BY t.transferred_at DESC, t.id DESC LIMIT 1
  ) AS operational_exception`;

/**
 * Create new admission
 */
export async function createAdmission(
  patientId: number,
  doctorId: number,
  wardId: number,
  reason: string,
  diagnosis?: string,
  notes?: string,
  connection?: PoolConnection
): Promise<Admission> {
  const db = connection || pool!;
  const [result] = await db.execute<any>(
    `INSERT INTO admissions 
     (patient_id, doctor_id, ward_id, reason, diagnosis, notes, status, admission_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), NOW())`,
    [patientId, doctorId, wardId, reason, diagnosis || null, notes || null, AdmissionStatus.ACTIVE]
  );

  const insertId = (result as any).insertId as number;
  const created = await getAdmissionById(insertId, connection);
  return created!;
}

/**
 * Get admission by ID
 */
export async function getAdmissionById(
  id: number,
  connection?: PoolConnection,
  forUpdate: boolean = false
): Promise<Admission | null> {
  const db = connection || pool!;
  const [rows] = await db.execute<Admission[]>(
    `SELECT a.*, ${latestTransferProjection}
     FROM admissions a WHERE a.id = ?${forUpdate ? ' FOR UPDATE' : ''}`,
    [id]
  );
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Get admission by patient ID (any status)
 */
export async function getAdmissionByPatientId(patientId: number): Promise<Admission[]> {
  const [rows] = await pool!.execute<Admission[]>(
    `SELECT a.*, ${latestTransferProjection}
     FROM admissions a WHERE a.patient_id = ? ORDER BY a.admission_date DESC`,
    [patientId]
  );
  return rows;
}

/**
 * Get current active admission for patient (only ACTIVE status)
 */
export async function getActiveAdmissionByPatient(
  patientId: number,
  connection?: PoolConnection,
  forUpdate: boolean = false
): Promise<Admission | null> {
  const db = connection || pool!;
  const [rows] = await db.execute<Admission[]>(
    `SELECT a.*, ${latestTransferProjection}
     FROM admissions a
     WHERE a.patient_id = ? AND a.status = ?
     LIMIT 1${forUpdate ? ' FOR UPDATE' : ''}`,
    [patientId, AdmissionStatus.ACTIVE]
  );
  return rows.length > 0 ? rows[0] : null;
}

/**
 * List admissions by ward (paginated)
 */
export async function listAdmissionsByWard(
  wardId: number,
  activeOnly: boolean = true,
  page: number = 1,
  limit: number = 20
): Promise<{ admissions: Admission[]; total: number }> {
  const offset = (page - 1) * limit;
  
  let query = `SELECT a.*, ${latestTransferProjection} FROM admissions a WHERE a.ward_id = ?`;
  const params: any[] = [wardId];

  if (activeOnly) {
    query += ` AND status = ?`;
    params.push(AdmissionStatus.ACTIVE);
  }

  query += ` ORDER BY admission_date DESC LIMIT ? OFFSET ?`;
  params.push(limit, offset);

  const [rows] = await pool!.execute<Admission[]>(query, params);

  // Get total count
  let countQuery = 'SELECT COUNT(*) as count FROM admissions WHERE ward_id = ?';
  const countParams: any[] = [wardId];
  if (activeOnly) {
    countQuery += ` AND status = ?`;
    countParams.push(AdmissionStatus.ACTIVE);
  }

  const [countRows] = await pool!.execute<any[]>(countQuery, countParams);

  return {
    admissions: rows,
    total: countRows[0]?.count || 0
  };
}

/**
 * List admissions by doctor
 */
export async function listAdmissionsByDoctor(
  doctorId: number,
  activeOnly: boolean = true,
  assignedBefore?: Date
): Promise<Admission[]> {
  let query = `SELECT a.*, ${latestTransferProjection} FROM admissions a WHERE a.doctor_id = ?`;
  const params: any[] = [doctorId];

  if (activeOnly) {
    query += ` AND status = ?`;
    params.push(AdmissionStatus.ACTIVE);
  }

  if (assignedBefore) {
    query += ` AND admission_date <= ?`;
    params.push(assignedBefore);
  }

  query += ` ORDER BY admission_date DESC`;

  const [rows] = await pool!.execute<Admission[]>(query, params);
  return rows;
}

/**
 * Update admission
 */
export async function updateAdmission(
  id: number,
  data: Partial<Admission>
): Promise<void> {
  const fields = Object.keys(data)
    .filter(k => !['id', 'created_at'].includes(k))
    .map(k => `${k} = ?`);
  
  const values = Object.keys(data)
    .filter(k => !['id', 'created_at'].includes(k))
    .map(k => (data as any)[k]);

  if (fields.length === 0) return;

  await pool!.execute(
    `UPDATE admissions SET ${fields.join(', ')}, updated_at = NOW() WHERE id = ?`,
    [...values, id]
  );
}

/**
 * Discharge admission
 */
export async function dischargeAdmission(
  id: number,
  dischargDate: Date,
  outcome: DischargeOutcome,
  notes?: string,
  connection?: PoolConnection
): Promise<void> {
  const db = connection || pool!;
  await db.execute(
    `UPDATE admissions 
     SET status = ?, discharge_date = ?, discharge_outcome = ?,
         notes = COALESCE(?, notes), updated_at = NOW()
     WHERE id = ?`,
    [AdmissionStatus.DISCHARGED, dischargDate, outcome, notes || null, id]
  );
}

/**
 * Get admission with patient, doctor, ward, and bed info
 */
export async function getAdmissionDetail(
  admissionId: number,
  connection?: PoolConnection
): Promise<any> {
  const db = connection || pool!;
  const [rows] = await db.execute<any>(
    `SELECT 
       a.*,
       ${latestTransferProjection},
       p.fiscal_code, p.name as patient_name, p.surname as patient_surname, p.date_of_birth,
       d.name as doctor_name,
       w.name as ward_name,
       b.id AS bed_id, b.bed_number,
       ba.check_in, ba.check_out
     FROM admissions a
     LEFT JOIN patients p ON a.patient_id = p.id
     LEFT JOIN doctors d ON a.doctor_id = d.id
     LEFT JOIN wards w ON a.ward_id = w.id
     LEFT JOIN bed_assignments ba ON a.id = ba.admission_id AND ba.check_out IS NULL
     LEFT JOIN beds b ON ba.bed_id = b.id
     WHERE a.id = ?`,
    [admissionId]
  );
  return (rows as any[]).length > 0 ? (rows as any[])[0] : null;
}

/**
 * Transfer admission to new ward
 */
export async function transferAdmission(
  id: number,
  newWardId: number,
  reason?: string,
  forcedWithoutBed: boolean = false,
  connection?: PoolConnection,
  fromBedId?: number | null,
  toBedId?: number | null
): Promise<void> {
  const db = connection || pool!;
  const [currentRows] = await db.execute<any[]>(
    'SELECT ward_id FROM admissions WHERE id = ? FOR UPDATE',
    [id]
  );
  if (!currentRows.length) return;
  const previousWardId = currentRows[0].ward_id;
  const exception = forcedWithoutBed
    ? `Trasferimento forzato senza letto disponibile: ${reason || 'Motivo non specificato'}`
    : null;
  await db.execute(
    `UPDATE admissions 
     SET ward_id = ?, status = ?,
         notes = CONCAT(COALESCE(notes, ''), '\n[TRANSFER] ', ?),
         updated_at = NOW()
     WHERE id = ?`,
    [newWardId, AdmissionStatus.ACTIVE, reason || 'Patient transferred', id]
  );

  if (connection) {
    await recordAuditEvent({
      action: 'admission.transferred',
      entityType: 'admission',
      entityId: id,
      oldValues: { wardId: previousWardId, bedId: fromBedId || null },
      newValues: {
        wardId: newWardId,
        bedId: toBedId || null,
        forcedWithoutBed,
        reason: reason || null
      }
    }, connection);
  }

  await db.execute(
    `INSERT INTO admission_transfers
       (admission_id, from_ward_id, to_ward_id, from_bed_id, to_bed_id, reason,
        forced_without_bed, operational_exception)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      previousWardId,
      newWardId,
      fromBedId || null,
      toBedId || null,
      reason || null,
      forcedWithoutBed ? 1 : 0,
      exception
    ]
  );
}

/**
 * Check if patient is already admitted (active)
 */
export async function isPatientAdmitted(patientId: number): Promise<boolean> {
  const admission = await getActiveAdmissionByPatient(patientId);
  return admission !== null;
}
