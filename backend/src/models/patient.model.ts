/**
 * Patient Model - database access for patients
 */

import { query, queryOne } from '../config/database';
import { PatientGender, PatientStatus } from '../types';
import { Patient } from '../types';
import { logger } from '../utils/logger';
import { PoolConnection } from 'mysql2/promise';

interface PatientRow {
  id: number;
  name: string;
  surname: string;
  date_of_birth: Date | string | null;
  gender: PatientGender;
  fiscal_code: string;
  nationality: string;
  status: PatientStatus;
  email?: string | null;
  phone?: string | null;
  blood_type?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  created_at: Date | string;
  updated_at?: Date | string | null;
  deleted_at?: Date | string | null;
}

function mapRow(row: PatientRow): Patient {
  return {
    id: row.id,
    name: row.name,
    surname: row.surname,
    dateOfBirth: row.date_of_birth as any,
    gender: row.gender,
    fiscalCode: row.fiscal_code,
    nationality: row.nationality,
    status: row.status,
    email: row.email || undefined,
    phone: row.phone || undefined,
    bloodType: row.blood_type || undefined,
    emergencyContactName: row.emergency_contact_name || undefined,
    emergencyContactPhone: row.emergency_contact_phone || undefined,
    createdAt: row.created_at as any,
    updatedAt: row.updated_at as any
  } as Patient;
}

export async function createPatient(patientData: {
  name: string;
  surname: string;
  dateOfBirth: string | Date | null;
  gender: PatientGender;
  fiscalCode: string;
  nationality?: string;
  phone?: string | null;
  email?: string | null;
  status?: PatientStatus | string;
  blood_type?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
}, connection?: PoolConnection): Promise<Patient> {
  const fields: string[] = ['name', 'surname', 'date_of_birth', 'gender', 'fiscal_code', 'nationality'];
  const placeholders: string[] = ['?', '?', '?', '?', '?', '?'];
  const values: any[] = [
    patientData.name,
    patientData.surname,
    patientData.dateOfBirth ? (typeof patientData.dateOfBirth === 'string' ? new Date(patientData.dateOfBirth) : patientData.dateOfBirth) : null,
    patientData.gender,
    patientData.fiscalCode,
    patientData.nationality || 'IT'
  ];

  if (patientData.phone !== undefined) { fields.push('phone'); placeholders.push('?'); values.push(patientData.phone); }
  if (patientData.email !== undefined) { fields.push('email'); placeholders.push('?'); values.push(patientData.email); }
  if (patientData.status !== undefined) { fields.push('status'); placeholders.push('?'); values.push(patientData.status); }
  if (patientData.blood_type !== undefined) { fields.push('blood_type'); placeholders.push('?'); values.push(patientData.blood_type); }
  if (patientData.emergency_contact_name !== undefined) { fields.push('emergency_contact_name'); placeholders.push('?'); values.push(patientData.emergency_contact_name); }
  if (patientData.emergency_contact_phone !== undefined) { fields.push('emergency_contact_phone'); placeholders.push('?'); values.push(patientData.emergency_contact_phone); }

  const sql = `INSERT INTO patients (${fields.join(', ')}) VALUES (${placeholders.join(', ')})`;
  // Ensure no `undefined` values are passed to MySQL driver — convert to null
  const safeValues = values.map(v => v === undefined ? null : v);
  const result = connection
    ? ((await connection.execute(sql, safeValues))[0] as any)
    : await queryOne(sql, safeValues);
  const insertId = result.lastInsertId || result.insertId;
  if (!insertId) {
    throw new Error('Failed to retrieve insertId from patient creation');
  }
  const created = await getPatientById(insertId, connection);
  if (!created) throw new Error('Failed to create patient');
  logger.info(`✅ Patient created: ID ${created.id}`);
  return created;
}

export async function getPatientById(id: number, connection?: PoolConnection): Promise<Patient | null> {
  const sql = 'SELECT * FROM patients WHERE id = ? AND deleted_at IS NULL';
  const rows = connection
    ? ((await connection.execute(sql, [id]))[0] as PatientRow[])
    : await query<PatientRow>(sql, [id]);
  if (rows.length === 0) return null;
  return mapRow(rows[0]);
}

export async function getPatientByFiscalCode(cf: string, allowedPatientIds?: number[]): Promise<Patient | null> {
  if (allowedPatientIds && allowedPatientIds.length === 0) return null;
  let sql = 'SELECT * FROM patients WHERE fiscal_code = ? AND deleted_at IS NULL';
  const params: any[] = [cf];
  if (allowedPatientIds) {
    sql += ` AND id IN (${allowedPatientIds.map(() => '?').join(', ')})`;
    params.push(...allowedPatientIds);
  }
  const rows = await query<PatientRow>(sql, params);
  if (rows.length === 0) return null;
  return mapRow(rows[0]);
}

export async function getPatientByEmail(
  email: string,
  excludePatientId?: number
): Promise<Patient | null> {
  let sql = 'SELECT * FROM patients WHERE LOWER(email) = LOWER(?)';
  const params: Array<string | number> = [email];

  if (excludePatientId !== undefined) {
    sql += ' AND id <> ?';
    params.push(excludePatientId);
  }

  sql += ' LIMIT 1';
  const rows = await query<PatientRow>(sql, params);
  return rows.length > 0 ? mapRow(rows[0]) : null;
}

export async function searchPatients(queryStr: string, allowedPatientIds?: number[]): Promise<Patient[]> {
  if (allowedPatientIds && allowedPatientIds.length === 0) return [];
  let sql = `SELECT * FROM patients WHERE (fiscal_code LIKE ? OR name LIKE ? OR surname LIKE ?) AND deleted_at IS NULL`;
  const like = `%${queryStr}%`;
  const params: any[] = [like, like, like];
  if (allowedPatientIds) {
    sql += ` AND id IN (${allowedPatientIds.map(() => '?').join(', ')})`;
    params.push(...allowedPatientIds);
  }
  sql += ' ORDER BY created_at DESC LIMIT 100';
  const rows = await query<PatientRow>(sql, params);
  return rows.map(mapRow);
}

export async function updatePatient(id: number, data: Partial<{ name: string; surname: string; nationality: string; gender: PatientGender; email: string | null; phone: string | null; status: PatientStatus | string; dateOfBirth: Date | string | null; blood_type: string | null; emergency_contact_name: string | null; emergency_contact_phone: string | null }>): Promise<Patient> {
  const fields: string[] = [];
  const params: any[] = [];

  if (data.name !== undefined) { fields.push('name = ?'); params.push(data.name); }
  if (data.surname !== undefined) { fields.push('surname = ?'); params.push(data.surname); }
  if (data.nationality !== undefined) { fields.push('nationality = ?'); params.push(data.nationality); }
  if (data.gender !== undefined) { fields.push('gender = ?'); params.push(data.gender); }
  if (data.email !== undefined) { fields.push('email = ?'); params.push(data.email); }
  if (data.phone !== undefined) { fields.push('phone = ?'); params.push(data.phone); }
  if (data.status !== undefined) { fields.push('status = ?'); params.push(data.status); }
  if (data.dateOfBirth !== undefined) { fields.push('date_of_birth = ?'); params.push(data.dateOfBirth); }
  if (data.blood_type !== undefined) { fields.push('blood_type = ?'); params.push(data.blood_type); }
  if (data.emergency_contact_name !== undefined) { fields.push('emergency_contact_name = ?'); params.push(data.emergency_contact_name); }
  if (data.emergency_contact_phone !== undefined) { fields.push('emergency_contact_phone = ?'); params.push(data.emergency_contact_phone); }

  if (fields.length === 0) {
    const p = await getPatientById(id);
    if (!p) throw new Error('Patient not found');
    return p;
  }

  params.push(id);
  const sql = `UPDATE patients SET ${fields.join(', ')}, updated_at = NOW() WHERE id = ? AND deleted_at IS NULL`;
  const res = await queryOne(sql, params);
  if ((res as any).affectedRows === 0) throw new Error('Patient not found');
  const updated = await getPatientById(id);
  if (!updated) throw new Error('Failed to retrieve updated patient');
  logger.info(`✅ Patient updated: ID ${id}`);
  return updated;
}

export async function listPatients(pagination?: { limit?: number; offset?: number; allowedPatientIds?: number[] }): Promise<{ patients: Patient[]; total: number }> {
  if (pagination?.allowedPatientIds && pagination.allowedPatientIds.length === 0) {
    return { patients: [], total: 0 };
  }
  let sql = 'SELECT * FROM patients WHERE deleted_at IS NULL';
  const params: any[] = [];

  if (pagination?.allowedPatientIds) {
    sql += ` AND id IN (${pagination.allowedPatientIds.map(() => '?').join(', ')})`;
    params.push(...pagination.allowedPatientIds);
  }

  const countSql = sql.replace('SELECT *', 'SELECT COUNT(*) as count');
  const countRows = await query<{ count: number }>(countSql, params);
  const total = countRows[0]?.count || 0;

  const limit = pagination?.limit || 50;
  const offset = pagination?.offset || 0;
  sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const rows = await query<PatientRow>(sql, params);
  const patients = rows.map(mapRow);
  return { patients, total };
}

export async function deletePatient(id: number): Promise<void> {
  const sql = 'UPDATE patients SET deleted_at = NOW() WHERE id = ? AND deleted_at IS NULL';
  const res = await queryOne(sql, [id]);
  if ((res as any).affectedRows === 0) throw new Error('Patient not found or already deleted');
  logger.info(`✅ Patient soft-deleted: ID ${id}`);
}
