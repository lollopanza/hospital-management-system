import { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { Anamnesis } from '../types';
import { ValidationError } from '../types/errors';

interface StructuredHistoryRow {
  patient_id: number;
  chronic_conditions?: string | null;
  condition_code?: string | null;
  condition_diagnosed_at?: string | null;
  condition_status?: 'active' | 'resolved' | 'inactive' | null;
  condition_notes?: string | null;
  surgeries?: string | null;
  procedure_performed_at?: string | null;
  procedure_doctor_id?: number | null;
  procedure_outcome?: string | null;
  procedure_notes?: string | null;
  medications?: string | null;
  medication_dosage?: string | null;
  medication_frequency?: string | null;
  medication_started_at?: string | null;
  medication_ended_at?: string | null;
  medication_status?: 'active' | 'completed' | 'suspended' | null;
  allergies?: string | null;
  allergy_reaction?: string | null;
  allergy_severity?: 'mild' | 'moderate' | 'severe' | 'critical' | 'unknown' | null;
  allergy_status?: 'active' | 'resolved' | 'entered_in_error' | null;
  notes?: string | null;
  updated_at?: Date;
}

interface PatientProcedureRow extends RowDataPacket {
  patient_id: number;
  procedure_name: string;
  performed_at?: Date | null;
  doctor_id?: number | null;
  doctor_name?: string | null;
  outcome?: string | null;
  notes?: string | null;
  created_at: Date;
}

function mapRow(row: StructuredHistoryRow): Anamnesis {
  return {
    id: row.patient_id,
    patientId: row.patient_id,
    allergies: row.allergies || undefined,
    allergyReaction: row.allergy_reaction || undefined,
    allergySeverity: row.allergy_severity || undefined,
    allergyStatus: row.allergy_status || undefined,
    chronicConditions: row.chronic_conditions || undefined,
    conditionCode: row.condition_code || undefined,
    conditionDiagnosedAt: row.condition_diagnosed_at || undefined,
    conditionStatus: row.condition_status || undefined,
    conditionNotes: row.condition_notes || undefined,
    surgicalProcedures: row.surgeries || undefined,
    procedurePerformedAt: row.procedure_performed_at || undefined,
    procedureDoctorId: row.procedure_doctor_id || undefined,
    procedureOutcome: row.procedure_outcome || undefined,
    procedureNotes: row.procedure_notes || undefined,
    permanentMedications: row.medications || undefined,
    medicationDosage: row.medication_dosage || undefined,
    medicationFrequency: row.medication_frequency || undefined,
    medicationStartedAt: row.medication_started_at || undefined,
    medicationEndedAt: row.medication_ended_at || undefined,
    medicationStatus: row.medication_status || undefined,
    familyHistory: row.notes || undefined,
    updatedAt: row.updated_at || new Date()
  };
}

async function loadHistory(patientId: number, connection?: PoolConnection) {
  const db = connection || pool!;
  const [rows] = await db.execute<any[]>(
    `SELECT p.id AS patient_id,
       (SELECT condition_name FROM patient_conditions WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS chronic_conditions,
       (SELECT condition_code FROM patient_conditions WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS condition_code,
       (SELECT diagnosed_at FROM patient_conditions WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS condition_diagnosed_at,
       (SELECT status FROM patient_conditions WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS condition_status,
       (SELECT notes FROM patient_conditions WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS condition_notes,
       (SELECT procedure_name FROM patient_procedures WHERE patient_id = p.id ORDER BY COALESCE(performed_at, created_at) DESC, created_at DESC LIMIT 1) AS surgeries,
       (SELECT performed_at FROM patient_procedures WHERE patient_id = p.id ORDER BY COALESCE(performed_at, created_at) DESC, created_at DESC LIMIT 1) AS procedure_performed_at,
       (SELECT doctor_id FROM patient_procedures WHERE patient_id = p.id ORDER BY COALESCE(performed_at, created_at) DESC, created_at DESC LIMIT 1) AS procedure_doctor_id,
       (SELECT outcome FROM patient_procedures WHERE patient_id = p.id ORDER BY COALESCE(performed_at, created_at) DESC, created_at DESC LIMIT 1) AS procedure_outcome,
       (SELECT notes FROM patient_procedures WHERE patient_id = p.id ORDER BY COALESCE(performed_at, created_at) DESC, created_at DESC LIMIT 1) AS procedure_notes,
       (SELECT medication_name FROM patient_medications WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS medications,
       (SELECT dosage FROM patient_medications WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS medication_dosage,
       (SELECT frequency FROM patient_medications WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS medication_frequency,
       (SELECT started_at FROM patient_medications WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS medication_started_at,
       (SELECT ended_at FROM patient_medications WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS medication_ended_at,
       (SELECT status FROM patient_medications WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS medication_status,
       (SELECT substance FROM patient_allergies WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS allergies,
       (SELECT reaction FROM patient_allergies WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS allergy_reaction,
       (SELECT severity FROM patient_allergies WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS allergy_severity,
       (SELECT status FROM patient_allergies WHERE patient_id = p.id ORDER BY updated_at DESC, created_at DESC LIMIT 1) AS allergy_status,
       (SELECT content FROM clinical_notes
        WHERE patient_id = p.id AND note_type = 'anamnesis'
        ORDER BY recorded_at DESC, id DESC LIMIT 1) AS notes,
       GREATEST(p.updated_at,
         COALESCE((SELECT MAX(recorded_at) FROM clinical_notes WHERE patient_id = p.id), p.updated_at)
       ) AS updated_at
     FROM patients p WHERE p.id = ? AND p.deleted_at IS NULL`,
    [patientId]
  );
  return rows[0] as StructuredHistoryRow | undefined;
}

async function replaceAllergy(
  patientId: number,
  value: string | undefined,
  data: Partial<Anamnesis>,
  connection: PoolConnection
) {
  if (value === undefined) return;
  await connection.execute(
    `UPDATE patient_allergies SET status = 'entered_in_error' WHERE patient_id = ? AND status = 'active'`,
    [patientId]
  );
  if (!value.trim()) return;
  await connection.execute(
    `INSERT INTO patient_allergies
       (patient_id, substance, reaction, severity, status, recorded_by_user_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [patientId, value.trim(), data.allergyReaction || null, data.allergySeverity || 'unknown',
      data.allergyStatus || 'active', data.recordedByUserId || null]
  );
}

async function replaceCondition(patientId: number, value: string | undefined, data: Partial<Anamnesis>, connection: PoolConnection) {
  if (value === undefined) return;
  await connection.execute(
    `UPDATE patient_conditions SET status = 'inactive' WHERE patient_id = ? AND status = 'active'`,
    [patientId]
  );
  if (!value.trim()) return;
  await connection.execute(
    `INSERT INTO patient_conditions
       (patient_id, condition_name, condition_code, diagnosed_at, status, notes, recorded_by_user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [patientId, value.trim(), data.conditionCode || null, data.conditionDiagnosedAt || null,
      data.conditionStatus || 'active', data.conditionNotes || null,
      data.recordedByUserId || null]
  );
}

async function replaceMedication(patientId: number, value: string | undefined, data: Partial<Anamnesis>, connection: PoolConnection) {
  if (value === undefined) return;
  await connection.execute(
    `UPDATE patient_medications SET status = 'suspended' WHERE patient_id = ? AND status = 'active'`,
    [patientId]
  );
  if (!value.trim()) return;
  await connection.execute(
    `INSERT INTO patient_medications
       (patient_id, medication_name, dosage, frequency, started_at, ended_at, status, recorded_by_user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [patientId, value.trim(), data.medicationDosage || null, data.medicationFrequency || null,
      data.medicationStartedAt || null, data.medicationEndedAt || null,
      data.medicationStatus || 'active', data.recordedByUserId || null]
  );
}

async function validateProcedureDate(
  patientId: number,
  performedAt: string | undefined,
  connection: PoolConnection
): Promise<void> {
  if (!performedAt) return;

  const procedureDate = new Date(performedAt);
  if (Number.isNaN(procedureDate.getTime())) {
    throw new ValidationError('La data dell’intervento non è valida', 'INVALID_PROCEDURE_DATE');
  }

  const [rows] = await connection.execute<any[]>(
    `SELECT DATE_FORMAT(date_of_birth, '%Y-%m-%d') AS date_of_birth
     FROM patients WHERE id = ? AND deleted_at IS NULL`,
    [patientId]
  );
  const dateOfBirth = rows[0]?.date_of_birth as string | undefined;
  const procedureCalendarDate = /^\d{4}-\d{2}-\d{2}/.exec(performedAt)?.[0]
    || procedureDate.toISOString().slice(0, 10);

  if (dateOfBirth && procedureCalendarDate < dateOfBirth) {
    throw new ValidationError(
      'La data dell’intervento non può essere precedente alla data di nascita del paziente',
      'PROCEDURE_BEFORE_BIRTH'
    );
  }
}

async function persistStructuredHistory(
  patientId: number,
  data: Partial<Anamnesis>,
  connection: PoolConnection
) {
  await replaceCondition(patientId, data.chronicConditions, data, connection);
  await replaceMedication(patientId, data.permanentMedications, data, connection);
  await replaceAllergy(patientId, data.allergies, data, connection);

  const procedureName = data.surgicalProcedures?.trim();
  const hasProcedureDetails = Boolean(
    data.procedurePerformedAt ||
    data.procedureDoctorId ||
    data.procedureOutcome?.trim() ||
    data.procedureNotes?.trim()
  );

  if (hasProcedureDetails && !procedureName) {
    throw new ValidationError(
      'Indicare il nome dell’intervento prima di compilare data, medico, esito o note',
      'PROCEDURE_NAME_REQUIRED'
    );
  }

  if (procedureName) {
    await validateProcedureDate(patientId, data.procedurePerformedAt, connection);
    await connection.execute(
      `INSERT INTO patient_procedures
         (patient_id, procedure_name, performed_at, doctor_id, outcome, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [patientId, procedureName, data.procedurePerformedAt || null,
        data.procedureDoctorId || null, data.procedureOutcome || null, data.procedureNotes || null]
    );
  }

  const note = data.familyHistory ?? (data as any).notes;
  if (note !== undefined && String(note).trim()) {
    await connection.execute(
      `INSERT INTO clinical_notes (patient_id, note_type, content, recorded_by_user_id)
       VALUES (?, 'anamnesis', ?, ?)`,
      [patientId, String(note).trim(), data.recordedByUserId || null]
    );
  }

}

export async function createAnamnesis(
  patientId: number,
  data: Partial<Anamnesis>,
  connection?: PoolConnection
): Promise<Anamnesis> {
  const conn = connection || await pool!.getConnection();
  try {
    await persistStructuredHistory(patientId, data, conn);
    const row = await loadHistory(patientId, conn);
    return mapRow(row!);
  } finally {
    if (!connection) conn.release();
  }
}

export async function getAnamnesisByPatientId(patientId: number): Promise<Anamnesis | null> {
  const row = await loadHistory(patientId);
  return row ? mapRow(row) : null;
}

export async function getProceduresByPatientId(patientId: number) {
  const [rows] = await pool!.execute<PatientProcedureRow[]>(
    `SELECT pp.patient_id, pp.procedure_name, pp.performed_at, pp.doctor_id,
       d.name AS doctor_name, pp.outcome, pp.notes, pp.created_at
     FROM patient_procedures pp
     LEFT JOIN doctors d ON d.id = pp.doctor_id
     WHERE pp.patient_id = ?
     ORDER BY COALESCE(pp.performed_at, pp.created_at) DESC, pp.created_at DESC`,
    [patientId]
  );

  return rows.map((row) => ({
    patientId: row.patient_id,
    procedureName: row.procedure_name,
    performedAt: row.performed_at || undefined,
    doctorId: row.doctor_id || undefined,
    doctorName: row.doctor_name || undefined,
    outcome: row.outcome || undefined,
    notes: row.notes || undefined,
    createdAt: row.created_at
  }));
}

export async function updateAnamnesis(
  patientId: number,
  data: Partial<Anamnesis>
): Promise<Anamnesis> {
  const conn = await pool!.getConnection();
  try {
    await conn.beginTransaction();
    await persistStructuredHistory(patientId, data, conn);
    const row = await loadHistory(patientId, conn);
    await conn.commit();
    return mapRow(row!);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
