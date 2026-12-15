import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { logger } from '../utils/logger';

export interface ExamType extends RowDataPacket {
  id: number;
  name: string;
  description?: string;
  cost: number;
  executionTimeMinutes: number;
  referenceValuesMin?: string;
  referenceValuesMax?: string;
  unit?: string;
  normalRange?: string;
  created_at: Date;
  updated_at: Date;
}

const EXAM_TYPE_SELECT = `
  id, name, description, cost,
  execution_time_minutes AS executionTimeMinutes,
  reference_values_min AS referenceValuesMin,
  reference_values_max AS referenceValuesMax,
  unit,
  normal_range AS normalRange,
  created_at, updated_at
`;

/**
 * Create an exam type (admin only)
 */
export async function createExamType(
  name: string,
  cost: number,
  executionTimeMinutes: number,
  description?: string,
  referenceValuesMin?: string,
  referenceValuesMax?: string,
  unit?: string,
  normalRange?: string
): Promise<ExamType> {
  const conn = await pool!.getConnection();
  try {
    const [result] = await conn.execute(
      `INSERT INTO exam_types 
        (name, cost, execution_time_minutes, description, reference_values_min, reference_values_max, unit, normal_range) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [name.trim(), cost, executionTimeMinutes, description?.trim() || null, referenceValuesMin ?? null, referenceValuesMax ?? null, unit?.trim() || null, normalRange?.trim() || null]
    );

    const insertId = (result as any).insertId;
    const examType = await getExamTypeById(insertId);
    logger.info(`Exam type created: ${insertId} - ${name}`);
    return examType!;
  } finally {
    conn.release();
  }
}

export async function getExamTypeByName(name: string): Promise<ExamType | null> {
  const conn = await pool!.getConnection();
  try {
    const [rows] = await conn.execute(
      `SELECT ${EXAM_TYPE_SELECT}
       FROM exam_types
       WHERE LOWER(name) = LOWER(?)
       LIMIT 1`,
      [name.trim()]
    );
    return (rows as ExamType[])[0] || null;
  } finally {
    conn.release();
  }
}

/**
 * Get exam type by ID
 */
export async function getExamTypeById(id: number): Promise<ExamType | null> {
  const conn = await pool!.getConnection();
  try {
    const [rows] = await conn.execute(
      `SELECT ${EXAM_TYPE_SELECT}
       FROM exam_types
       WHERE id = ?`,
      [id]
    );

    const results = rows as ExamType[];
    return results.length > 0 ? results[0] : null;
  } finally {
    conn.release();
  }
}

/**
 * List all exam types (catalog)
 */
export async function listExamTypes(): Promise<ExamType[]> {
  const conn = await pool!.getConnection();
  try {
    const [rows] = await conn.execute(
      `SELECT ${EXAM_TYPE_SELECT}
       FROM exam_types
       ORDER BY name ASC`
    );

    return rows as ExamType[];
  } finally {
    conn.release();
  }
}

/**
 * Search exam types by name
 */
export async function searchExamTypes(searchTerm: string): Promise<ExamType[]> {
  const conn = await pool!.getConnection();
  try {
    const [rows] = await conn.execute(
      `SELECT ${EXAM_TYPE_SELECT}
       FROM exam_types
       WHERE name LIKE ? OR description LIKE ?
       ORDER BY name ASC`,
      [`%${searchTerm}%`, `%${searchTerm}%`]
    );

    return rows as ExamType[];
  } finally {
    conn.release();
  }
}
