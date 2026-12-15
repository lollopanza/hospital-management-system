import { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { logger } from '../utils/logger';

export enum VisitStatus {
  SCHEDULED = 'scheduled',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  NO_SHOW = 'no_show',
  RESCHEDULED = 'rescheduled'
}

export enum VisitOutcome {
  RECOVERED = 'recovered',
  IMPROVED = 'improved',
  UNCHANGED = 'unchanged',
  DETERIORATED = 'deteriorated',
  REFERRED = 'referred'
}

export interface Visit extends RowDataPacket {
  id: number;
  patient_id: number;
  doctor_id: number;
  visit_date: string;
  visit_time: string;
  reason: string;
  diagnosis?: string;
  treatment?: string;
  notes?: string;
  status: VisitStatus;
  outcome?: VisitOutcome;
  created_at: Date;
  updated_at: Date;
}

export interface VisitDetail extends Visit {
  patient_name: string;
  patient_email: string;
  doctor_name: string;
  doctor_specialization: string | null;
}

const detailSelect = `
  SELECT a.id, a.patient_id, a.doctor_id,
         DATE_FORMAT(a.starts_at, '%Y-%m-%d') AS visit_date,
         TIME_FORMAT(a.starts_at, '%H:%i') AS visit_time,
         a.reason, ce.diagnosis, ce.treatment, ce.notes, a.status, ce.outcome,
         a.created_at, GREATEST(a.updated_at, COALESCE(ce.updated_at, a.updated_at)) AS updated_at,
         p.name AS patient_name, p.email AS patient_email,
         d.name AS doctor_name, s.name AS doctor_specialization
  FROM appointments a
  JOIN patients p ON a.patient_id = p.id
  JOIN doctors d ON a.doctor_id = d.id
  LEFT JOIN specializations s ON d.specialization_id = s.id
  LEFT JOIN clinical_encounters ce ON ce.appointment_id = a.id`;

export async function createVisit(
  patientId: number,
  doctorId: number,
  visitDate: string,
  visitTime: string,
  reason: string,
  connection?: PoolConnection
): Promise<Visit> {
  const db = connection || pool!;
  const startsAt = `${visitDate} ${visitTime}:00`;
  const [result] = await db.execute<any>(
    `INSERT INTO appointments
       (patient_id, doctor_id, starts_at, ends_at, reason, status)
     VALUES (?, ?, ?, DATE_ADD(?, INTERVAL 30 MINUTE), ?, ?)`,
    [patientId, doctorId, startsAt, startsAt, reason, VisitStatus.SCHEDULED]
  );
  const visit = await getVisitById(result.insertId, connection);
  logger.info(`Appointment created: ${result.insertId}`);
  return visit!;
}

export async function getVisitById(
  id: number,
  connection?: PoolConnection,
  forUpdate: boolean = false
): Promise<VisitDetail | null> {
  const db = connection || pool!;
  const [rows] = await db.execute<VisitDetail[]>(
    `${detailSelect} WHERE a.id = ?${forUpdate ? ' FOR UPDATE' : ''}`,
    [id]
  );
  return rows[0] || null;
}

export async function getVisitsByPatient(patientId: number): Promise<VisitDetail[]> {
  const [rows] = await pool!.execute<VisitDetail[]>(
    `${detailSelect} WHERE a.patient_id = ? ORDER BY a.starts_at DESC`,
    [patientId]
  );
  return rows;
}

export async function getVisitsByDoctor(
  doctorId: number,
  visitDate?: string,
  assignedBefore?: Date
): Promise<VisitDetail[]> {
  const params: any[] = [doctorId];
  let sql = `${detailSelect} WHERE a.doctor_id = ?`;
  if (visitDate) {
    sql += ' AND DATE(a.starts_at) = ?';
    params.push(visitDate);
  }
  if (assignedBefore) {
    sql += ' AND a.created_at <= ?';
    params.push(assignedBefore);
  }
  sql += ' ORDER BY a.starts_at ASC';
  const [rows] = await pool!.execute<VisitDetail[]>(sql, params);
  return rows;
}

export async function hasOverlappingVisit(
  doctorId: number,
  visitDate: string,
  visitTime: string,
  excludeVisitId?: number,
  connection?: PoolConnection
): Promise<boolean> {
  const db = connection || pool!;
  const startsAt = `${visitDate} ${visitTime}:00`;
  const params: any[] = [doctorId, startsAt, startsAt];
  let sql = `SELECT COUNT(*) AS count
             FROM appointments
             WHERE doctor_id = ?
               AND starts_at < DATE_ADD(?, INTERVAL 30 MINUTE)
               AND ends_at > ?
               AND status IN ('scheduled', 'confirmed')`;
  if (excludeVisitId) {
    sql += ' AND id <> ?';
    params.push(excludeVisitId);
  }
  const [rows] = await db.execute<any[]>(sql, params);
  return Number(rows[0]?.count || 0) > 0;
}

export async function updateVisit(
  id: number,
  diagnosis?: string,
  treatment?: string,
  notes?: string,
  outcome?: VisitOutcome,
  connection?: PoolConnection
): Promise<VisitDetail | null> {
  const db = connection || pool!;
  const visit = await getVisitById(id, connection, true);
  if (!visit) return null;

  await db.execute(
    `INSERT INTO clinical_encounters
       (appointment_id, diagnosis, treatment, notes, outcome)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       diagnosis = VALUES(diagnosis), treatment = VALUES(treatment),
       notes = VALUES(notes), outcome = VALUES(outcome), updated_at = NOW()`,
    [id, diagnosis || null, treatment || null, notes || null, outcome || null]
  );

  if (outcome !== undefined) {
    await db.execute(
      'UPDATE appointments SET status = ?, updated_at = NOW() WHERE id = ?',
      [VisitStatus.COMPLETED, id]
    );
  }
  return getVisitById(id, connection);
}

export async function listVisitsByDate(
  visitDate: string,
  doctorId?: number,
  status?: VisitStatus
): Promise<VisitDetail[]> {
  const params: any[] = [visitDate];
  let sql = `${detailSelect} WHERE DATE(a.starts_at) = ?`;
  if (doctorId) {
    sql += ' AND a.doctor_id = ?';
    params.push(doctorId);
  }
  if (status) {
    sql += ' AND a.status = ?';
    params.push(status);
  }
  sql += ' ORDER BY a.starts_at ASC';
  const [rows] = await pool!.execute<VisitDetail[]>(sql, params);
  return rows;
}

export async function cancelVisit(
  id: number,
  connection?: PoolConnection
): Promise<VisitDetail | null> {
  const db = connection || pool!;
  await db.execute(
    `UPDATE appointments
     SET status = ?, updated_at = NOW()
     WHERE id = ?`,
    [VisitStatus.CANCELLED, id]
  );
  return getVisitById(id, connection);
}

export async function deleteVisit(id: number): Promise<boolean> {
  const conn = await pool!.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute('DELETE FROM clinical_encounters WHERE appointment_id = ?', [id]);
    const [result] = await conn.execute('DELETE FROM appointments WHERE id = ?', [id]);
    await conn.commit();
    return (result as any).affectedRows > 0;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
