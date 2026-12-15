import { query } from '../config/database';

interface PatientAccessRow {
  patient_id: number;
}

interface AccessCheckRow {
  allowed: number;
}

/**
 * Returns patients that were linked to the doctor before the most recent
 * deactivation. Historical links remain valid; new links do not grant access.
 */
export async function getPatientIdsAssignedBeforeDeactivation(
  doctorId: number,
  deactivatedAt: Date
): Promise<number[]> {
  const rows = await query<PatientAccessRow>(
    `SELECT DISTINCT links.patient_id
     FROM (
       SELECT patient_id, admission_date AS assigned_at
       FROM admissions WHERE doctor_id = ?
       UNION ALL
       SELECT patient_id, created_at AS assigned_at
       FROM appointments WHERE doctor_id = ?
       UNION ALL
       SELECT patient_id, request_date AS assigned_at
       FROM exam_requests WHERE requested_by = ?
       UNION ALL
       SELECT patient_id, created_at AS assigned_at
       FROM patient_procedures WHERE doctor_id = ?
     ) links
     JOIN patients p ON p.id = links.patient_id AND p.deleted_at IS NULL
     WHERE links.assigned_at <= ?`,
    [doctorId, doctorId, doctorId, doctorId, deactivatedAt]
  );

  return rows.map((row) => Number(row.patient_id));
}

export async function wasPatientAssignedBeforeDeactivation(
  doctorId: number,
  patientId: number,
  deactivatedAt: Date
): Promise<boolean> {
  const patientIds = await getPatientIdsAssignedBeforeDeactivation(doctorId, deactivatedAt);
  return patientIds.includes(patientId);
}

export async function wasAdmissionAssignedBeforeDeactivation(
  doctorId: number,
  admissionId: number,
  deactivatedAt: Date
): Promise<boolean> {
  const rows = await query<AccessCheckRow>(
    `SELECT EXISTS(
       SELECT 1 FROM admissions
       WHERE id = ? AND doctor_id = ? AND admission_date <= ?
     ) AS allowed`,
    [admissionId, doctorId, deactivatedAt]
  );
  return Boolean(rows[0]?.allowed);
}

export async function wasVisitAssignedBeforeDeactivation(
  doctorId: number,
  visitId: number,
  deactivatedAt: Date
): Promise<boolean> {
  const rows = await query<AccessCheckRow>(
    `SELECT EXISTS(
       SELECT 1 FROM appointments
       WHERE id = ? AND doctor_id = ? AND created_at <= ?
     ) AS allowed`,
    [visitId, doctorId, deactivatedAt]
  );
  return Boolean(rows[0]?.allowed);
}

export async function wasExamAssignedBeforeDeactivation(
  doctorId: number,
  requestId: number,
  deactivatedAt: Date
): Promise<boolean> {
  const rows = await query<AccessCheckRow>(
    `SELECT EXISTS(
       SELECT 1 FROM exam_requests
       WHERE id = ? AND requested_by = ? AND request_date <= ?
     ) AS allowed`,
    [requestId, doctorId, deactivatedAt]
  );
  return Boolean(rows[0]?.allowed);
}
