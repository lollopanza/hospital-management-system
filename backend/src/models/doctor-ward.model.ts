/**
 * Doctor-Ward association (each doctor can belong to one ward only)
 */
import { query, queryOne } from '../config/database';
import { ValidationError } from '../types/errors';

export async function assignDoctorToWard(doctorId: number, wardId: number, hoursPerWeek = 40) {
  const doctorRows = await query<{ is_available: number }>(
    'SELECT is_available FROM doctors WHERE id = ?',
    [doctorId]
  );
  if (doctorRows.length === 0) {
    throw new ValidationError('Medico non trovato', 'DOCTOR_NOT_FOUND');
  }
  if (!Boolean(doctorRows[0].is_available)) {
    throw new ValidationError(
      'Un medico inattivo non può essere assegnato a un reparto',
      'DOCTOR_INACTIVE'
    );
  }

  const existingAssignments = await query<any>(
    `SELECT dw.*, w.name AS ward_name
       FROM doctor_wards dw
       JOIN wards w ON w.id = dw.ward_id
      WHERE dw.doctor_id = ?
      LIMIT 1`,
    [doctorId]
  );
  if (existingAssignments.length > 0) {
    const currentAssignment = existingAssignments[0];
    if (Number(currentAssignment.ward_id) === wardId) return currentAssignment;

    throw new ValidationError(
      `Il medico è già assegnato al reparto ${currentAssignment.ward_name} e non può essere assegnato a un secondo reparto`,
      'DOCTOR_ALREADY_ASSIGNED_TO_WARD'
    );
  }

  const staffingRows = await query<{
    capacity: number;
    assigned_doctors: number;
  }>(
    `SELECT w.authorized_capacity AS capacity, COUNT(dw.doctor_id) AS assigned_doctors
       FROM wards w
       LEFT JOIN doctor_wards dw ON dw.ward_id = w.id
      WHERE w.id = ?
      GROUP BY w.id, w.authorized_capacity`,
    [wardId]
  );

  if (staffingRows.length === 0) {
    throw new ValidationError('Reparto non trovato', 'WARD_NOT_FOUND');
  }

  const capacity = Number(staffingRows[0].capacity);
  const assignedDoctors = Number(staffingRows[0].assigned_doctors);
  const maximumDoctors = Math.ceil(capacity / 5);

  if (assignedDoctors >= maximumDoctors) {
    throw new ValidationError(
      `Limite raggiunto: un reparto con ${capacity} posti letto può avere al massimo ${maximumDoctors} medici, primario compreso.`,
      'WARD_DOCTOR_LIMIT_REACHED'
    );
  }

  const sql = `INSERT INTO doctor_wards (doctor_id, ward_id, hours_per_week) VALUES (?, ?, ?)`;
  try {
    await queryOne(sql, [doctorId, wardId, hoursPerWeek]);
  } catch (error: any) {
    if (error?.code === 'ER_DUP_ENTRY') {
      throw new ValidationError(
        'Il medico è già assegnato a un reparto e non può essere assegnato a un secondo reparto',
        'DOCTOR_ALREADY_ASSIGNED_TO_WARD'
      );
    }
    throw error;
  }
  const rows = await query(
    'SELECT * FROM doctor_wards WHERE doctor_id = ? AND ward_id = ?',
    [doctorId, wardId]
  );
  return rows[0];
}

export async function removeDoctorFromWard(doctorId: number, wardId: number) {
  const sql = `DELETE FROM doctor_wards WHERE doctor_id = ? AND ward_id = ?`;
  const res = await queryOne(sql, [doctorId, wardId]);
  return res.affectedRows > 0;
}

export async function listWardsForDoctor(doctorId: number) {
  return await query('SELECT * FROM doctor_wards WHERE doctor_id = ?', [doctorId]);
}

export async function listDoctorsForWard(wardId: number) {
  // Join doctor_wards with doctors table to retrieve doctor metadata (name, license, email)
  const sql = `SELECT dw.doctor_id, dw.ward_id, dw.hours_per_week, dw.created_at as assigned_date,
                      d.name as doctor_name, NULL as doctor_surname, d.email as doctor_email, d.license_number as doctor_license
               FROM doctor_wards dw
               LEFT JOIN doctors d ON d.id = dw.doctor_id
               WHERE dw.ward_id = ?`;
  return await query(sql, [wardId]);
}

export async function listWardsForDoctorWithDetails(doctorId: number) {
  // Join doctor_wards with wards table to retrieve ward metadata (name, capacity, etc.)
  const sql = `SELECT dw.doctor_id, dw.ward_id, dw.hours_per_week, dw.created_at as assigned_date,
                      w.id, w.name, w.authorized_capacity AS capacity,
                      wh.doctor_id AS head_doctor_id
               FROM doctor_wards dw
               LEFT JOIN wards w ON w.id = dw.ward_id
               LEFT JOIN ward_head_assignments wh ON wh.ward_id = w.id AND wh.ends_at IS NULL
               WHERE dw.doctor_id = ?`;
  return await query(sql, [doctorId]);
}
