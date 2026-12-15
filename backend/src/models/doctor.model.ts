/**
 * Doctor Model
 */
import { query, queryOne } from '../config/database';
import { PoolConnection } from 'mysql2/promise';
import { Doctor } from '../types';
import { logger } from '../utils/logger';

interface DoctorRow {
  id: number;
  user_id?: number | null;
  name: string;
  email: string;
  phone?: string;
  specialization_id: number | null;
  license_number?: string;
  office_location?: string;
  is_available: 0 | 1;
  deactivated_at?: Date | null;
  created_at: Date;
  updated_at: Date;
  specialization_name?: string | null;
  ward_ids?: string | null;
  ward_names?: string | null;
}

function parseAvailabilityValue(data: Partial<Doctor> | Record<string, any>): 0 | 1 | undefined {
  const anyData = data as any;
  if (typeof anyData.isAvailable === 'boolean') {
    return anyData.isAvailable ? 1 : 0;
  }

  if (typeof anyData.is_available === 'boolean') {
    return anyData.is_available ? 1 : 0;
  }

  if (typeof anyData.is_available === 'number') {
    return anyData.is_available === 1 ? 1 : 0;
  }

  if (typeof anyData.status === 'string') {
    const normalizedStatus = anyData.status.trim().toLowerCase();

    if (normalizedStatus === 'attivo' || normalizedStatus === 'active') {
      return 1;
    }

    if (normalizedStatus === 'inattivo' || normalizedStatus === 'inactive') {
      return 0;
    }
  }

  return undefined;
}

function parseWards(row: DoctorRow) {
  if (!row.ward_ids || !row.ward_names) return [];
  const ids = row.ward_ids.split(',').map((value) => Number(value.trim())).filter(Boolean);
  const names = row.ward_names.split(',').map((value) => value.trim());
  return ids.map((id, index) => ({ id, name: names[index] || '' }));
}

function mapRow(r: DoctorRow): Doctor {
  const wardIds = r.ward_ids ? r.ward_ids.split(',').map((value) => Number(value.trim())).filter(Boolean) : [];
  const wards = parseWards(r);

  return {
    id: r.id,
    userId: r.user_id || undefined,
    name: r.name,
    email: r.email,
    phone: r.phone,
    specializationId: r.specialization_id || undefined,
    licenseNumber: r.license_number,
    officeLocation: r.office_location,
    isAvailable: Boolean(r.is_available),
    deactivatedAt: r.deactivated_at || undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    specializationName: r.specialization_name || undefined,
    specialization: r.specialization_name ? r.specialization_name : undefined,
    wardIds: wardIds.length ? wardIds : undefined,
    wards: wards.length ? wards : undefined
  } as Doctor;
}

export async function createDoctor(data: Partial<Doctor>, connection?: PoolConnection) : Promise<Doctor> {
  const sql = `INSERT INTO doctors (user_id, name, email, phone, specialization_id, license_number, office_location, is_available)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
  const values = [
    data.userId || null,
    data.name,
    data.email,
    data.phone || null,
    data.specializationId || null,
    (data as any).licenseNumber || null,
    (data as any).officeLocation || null,
    parseAvailabilityValue(data) ?? (data.isAvailable ? 1 : 0)
  ];
  const res = connection
    ? ((await connection.execute(sql, values))[0] as any)
    : await queryOne(sql, values);
  const insertId = res.lastInsertId || res.insertId;
  const row = connection
    ? ((await connection.execute('SELECT * FROM doctors WHERE id = ?', [insertId]))[0] as DoctorRow[])
    : await query<DoctorRow>('SELECT * FROM doctors WHERE id = ?', [insertId]);
  logger.info(`✅ Doctor created ID ${insertId}`);
  return mapRow(row[0]);
}

export async function findDoctorRegistrationConflict(email: string, licenseNumber: string) {
  const rows = await query<Pick<DoctorRow, 'email' | 'license_number'>>(
    'SELECT email, license_number FROM doctors WHERE LOWER(email) = LOWER(?) OR license_number = ? LIMIT 1',
    [email, licenseNumber]
  );
  return rows[0] || null;
}

export async function getDoctorById(id: number, connection?: PoolConnection): Promise<Doctor | null> {
  const sql = `
    SELECT d.*, s.name AS specialization_name,
      GROUP_CONCAT(w.id ORDER BY w.id) AS ward_ids,
      GROUP_CONCAT(w.name ORDER BY w.id) AS ward_names
    FROM doctors d
    LEFT JOIN specializations s ON s.id = d.specialization_id
    LEFT JOIN doctor_wards dw ON dw.doctor_id = d.id
    LEFT JOIN wards w ON w.id = dw.ward_id
    WHERE d.id = ?
    GROUP BY d.id
  `;
  const rows = connection
    ? ((await connection.execute(sql, [id]))[0] as DoctorRow[])
    : await query<DoctorRow>(sql, [id]);
  if (!rows.length) return null;
  return mapRow(rows[0]);
}

export async function getDoctorByUserId(userId: number): Promise<Doctor | null> {
  const rows = await query<{ id: number }>(
    'SELECT id FROM doctors WHERE user_id = ? LIMIT 1',
    [userId]
  );
  return rows.length > 0 ? getDoctorById(rows[0].id) : null;
}

export async function updateDoctor(
  id: number,
  data: Partial<Doctor>,
  connection?: PoolConnection
): Promise<Doctor | null> {
  const fields: string[] = [];
  const values: any[] = [];

  if (data.name !== undefined) {
    fields.push('name = ?');
    values.push(data.name);
  }

  if (data.email !== undefined) {
    fields.push('email = ?');
    values.push(data.email);
  }

  if (data.phone !== undefined) {
    fields.push('phone = ?');
    values.push(data.phone || null);
  }

  if (data.specializationId !== undefined) {
    fields.push('specialization_id = ?');
    values.push(data.specializationId);
  }

  if ((data as any).licenseNumber !== undefined) {
    fields.push('license_number = ?');
    values.push((data as any).licenseNumber || null);
  }

  if ((data as any).officeLocation !== undefined) {
    fields.push('office_location = ?');
    values.push((data as any).officeLocation || null);
  }

  const availabilityValue = parseAvailabilityValue(data);
  if (availabilityValue !== undefined) {
    fields.push('is_available = ?');
    values.push(availabilityValue);
    fields.push(
      `deactivated_at = ${availabilityValue === 0 ? 'COALESCE(deactivated_at, NOW())' : 'NULL'}`
    );
  }

  if (!fields.length) {
    return getDoctorById(id, connection);
  }

  values.push(id);
  const sql = `UPDATE doctors SET ${fields.join(', ')} WHERE id = ?`;
  if (connection) {
    await connection.execute(sql, values);
  } else {
    await queryOne(sql, values);
  }
  return getDoctorById(id, connection);
}

export async function listDoctors(limit = 100) {
  const sql = `
    SELECT d.*, s.name AS specialization_name,
      GROUP_CONCAT(w.id ORDER BY w.id) AS ward_ids,
      GROUP_CONCAT(w.name ORDER BY w.id) AS ward_names
    FROM doctors d
    LEFT JOIN specializations s ON s.id = d.specialization_id
    LEFT JOIN doctor_wards dw ON dw.doctor_id = d.id
    LEFT JOIN wards w ON w.id = dw.ward_id
    GROUP BY d.id
    ORDER BY d.name
    LIMIT ?
  `;
  const rows = await query<DoctorRow>(sql, [limit]);
  return rows.map(mapRow);
}

export async function getDoctorsBySpecialization(specializationId: number) {
  const sql = `
    SELECT d.*, s.name AS specialization_name,
      GROUP_CONCAT(w.id ORDER BY w.id) AS ward_ids,
      GROUP_CONCAT(w.name ORDER BY w.id) AS ward_names
    FROM doctors d
    LEFT JOIN specializations s ON s.id = d.specialization_id
    LEFT JOIN doctor_wards dw ON dw.doctor_id = d.id
    LEFT JOIN wards w ON w.id = dw.ward_id
    WHERE d.specialization_id = ?
    GROUP BY d.id
    ORDER BY d.name
  `;
  const rows = await query<DoctorRow>(sql, [specializationId]);
  return rows.map(mapRow);
}
