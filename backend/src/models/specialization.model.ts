/**
 * Specialization Model
 */
import { query, queryOne } from '../config/database';
import { logger } from '../utils/logger';

interface SpecRow {
  id: number;
  name: string;
  description?: string;
}

export async function createSpecialization(name: string, description?: string) {
  const sql = `INSERT INTO specializations (name, description) VALUES (?, ?)`;
  const normalizedName = name.trim();
  const res = await queryOne(sql, [normalizedName, description?.trim() || null]);
  const rows = await query<SpecRow>('SELECT * FROM specializations WHERE id = ?', [res.lastInsertId]);
  logger.info(`✅ Specialization created: ${name} (ID ${res.lastInsertId})`);
  return rows[0];
}

export async function getSpecializationById(id: number) {
  const rows = await query<SpecRow>('SELECT * FROM specializations WHERE id = ?', [id]);
  return rows.length ? rows[0] : null;
}

export async function getSpecializationByName(name: string) {
  const rows = await query<SpecRow>('SELECT * FROM specializations WHERE LOWER(name) = LOWER(?) LIMIT 1', [name.trim()]);
  return rows.length ? rows[0] : null;
}

export async function listSpecializations() {
  return await query<SpecRow>('SELECT * FROM specializations ORDER BY name');
}
