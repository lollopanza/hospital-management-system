/**
 * Ward model
 */
import { query, queryOne } from '../config/database';
import { logger } from '../utils/logger';
import { PoolConnection, RowDataPacket } from 'mysql2/promise';

interface WardRow {
  id: number;
  name: string;
  description?: string;
  capacity: number;
  head_doctor_id?: number;
  head_doctor_name?: string;
  head_doctor_surname?: string;
}

export async function createWard(name: string, capacity: number, connection: PoolConnection) {
  const [result] = await connection.execute<any>(
    'INSERT INTO wards (name, authorized_capacity) VALUES (?, ?)',
    [name, capacity]
  );
  const [rows] = await connection.execute<(WardRow & RowDataPacket)[]>(
    'SELECT * FROM wards WHERE id = ?',
    [result.insertId]
  );
  logger.info(`✅ Ward created: ${name} (ID ${result.insertId})`);
  return rows[0];
}

export async function getWardById(id: number) {
  const sql = `SELECT w.*, w.authorized_capacity AS capacity,
                      wh.doctor_id AS head_doctor_id,
                      d.name as head_doctor_name, NULL as head_doctor_surname
               FROM wards w
               LEFT JOIN ward_head_assignments wh ON wh.ward_id = w.id AND wh.ends_at IS NULL
               LEFT JOIN doctors d ON d.id = wh.doctor_id
               WHERE w.id = ?`;
  const rows = await query<WardRow>(sql, [id]);
  return rows.length ? rows[0] : null;
}

export async function listWards() {
  const sql = `SELECT w.*, w.authorized_capacity AS capacity,
                      wh.doctor_id AS head_doctor_id,
                      d.name as head_doctor_name, NULL as head_doctor_surname
               FROM wards w
               LEFT JOIN ward_head_assignments wh ON wh.ward_id = w.id AND wh.ends_at IS NULL
               LEFT JOIN doctors d ON d.id = wh.doctor_id
               ORDER BY w.name`;
  return await query<WardRow>(sql);
}

export async function updateWardCapacity(id: number, capacity: number) {
  const sql = 'UPDATE wards SET authorized_capacity = ? WHERE id = ?';
  const res = await queryOne(sql, [capacity, id]);
  if (res.affectedRows === 0) throw new Error('Ward not found');
  const rows = await query<WardRow>('SELECT * FROM wards WHERE id = ?', [id]);
  return rows[0];
}
