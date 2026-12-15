/**
 * Bed Model
 * Queries e types per gestire i posti letto
 */

import { pool } from '../config/database';
import { RowDataPacket } from 'mysql2/promise';

// Enums
export enum BedStatus {
  AVAILABLE = 'available',
  OCCUPIED = 'occupied',
  MAINTENANCE = 'maintenance'
}

// Types
export interface Bed extends RowDataPacket {
  id: number;
  ward_id: number;
  bed_number: string;
  status: BedStatus;
  operational_status: 'active' | 'maintenance' | 'out_of_service' | 'sanitizing';
  created_at: Date;
  updated_at: Date;
}

export interface BedOccupancy {
  ward_id: number;
  available: number;
  occupied: number;
  maintenance: number;
  total: number;
}

/**
 * Create new bed
 * @param wardId Ward identifier
 * @param bedNumber Bed identifier within the ward
 */
export async function createBed(
  wardId: number,
  bedNumber: string
): Promise<Bed> {
  const conn = await pool!.getConnection();
  try {
    const [result] = await conn.execute<any>(
      `INSERT INTO beds (ward_id, bed_number, operational_status, created_at, updated_at)
       VALUES (?, ?, 'active', NOW(), NOW())`,
      [wardId, bedNumber]
    );

    const insertId = (result as any).insertId as number;
    const created = await getBedById(insertId);
    return created!;
  } finally {
    conn.release();
  }
}

/**
 * Get bed by ID
 */
export async function getBedById(id: number): Promise<Bed | null> {
  const [rows] = await pool!.execute<Bed[]>(
    `SELECT b.*,
       CASE
         WHEN b.operational_status <> 'active' THEN 'maintenance'
         WHEN ba.id IS NOT NULL THEN 'occupied'
         ELSE 'available'
       END AS status
     FROM beds b
     LEFT JOIN bed_assignments ba ON ba.bed_id = b.id AND ba.check_out IS NULL
     WHERE b.id = ?`,
    [id]
  );
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Get all beds in a ward
 */
export async function getBedsByWard(wardId: number): Promise<Bed[]> {
  const [rows] = await pool!.execute<Bed[]>(
    `SELECT b.*,
       CASE
         WHEN b.operational_status <> 'active' THEN 'maintenance'
         WHEN ba.id IS NOT NULL THEN 'occupied'
         ELSE 'available'
       END AS status
     FROM beds b
     LEFT JOIN bed_assignments ba ON ba.bed_id = b.id AND ba.check_out IS NULL
     WHERE b.ward_id = ? ORDER BY b.bed_number`,
    [wardId]
  );
  return rows;
}

/**
 * Get available beds in a ward
 * Ordered by creation time (FIFO)
 */
export async function getAvailableBeds(wardId: number): Promise<Bed[]> {
  const [rows] = await pool!.execute<Bed[]>(
    `SELECT b.*, 'available' AS status
     FROM beds b
     WHERE b.ward_id = ? AND b.operational_status = 'active'
       AND NOT EXISTS (
         SELECT 1 FROM bed_assignments ba
         WHERE ba.bed_id = b.id AND ba.check_out IS NULL
       )
     ORDER BY b.created_at ASC`,
    [wardId]
  );
  return rows;
}

/**
 * Get available beds count for a ward
 */
export async function getAvailableBedsCount(wardId: number): Promise<number> {
  const [rows] = await pool!.execute<any[]>(
    `SELECT COUNT(*) as count FROM beds b
     WHERE b.ward_id = ? AND b.operational_status = 'active'
       AND NOT EXISTS (
         SELECT 1 FROM bed_assignments ba
         WHERE ba.bed_id = b.id AND ba.check_out IS NULL
       )`,
    [wardId]
  );
  return rows[0]?.count || 0;
}

/**
 * Update bed status
 */
export async function updateBedStatus(bedId: number, status: BedStatus): Promise<void> {
  const operationalStatus = status === BedStatus.MAINTENANCE ? 'maintenance' : 'active';
  await pool!.execute(
    `UPDATE beds SET operational_status = ?, updated_at = NOW() WHERE id = ?`,
    [operationalStatus, bedId]
  );
}

/**
 * Get occupancy stats for a ward
 */
export async function getBedOccupancyByWard(wardId: number): Promise<BedOccupancy> {
  const [rows] = await pool!.execute<any[]>(
    `SELECT 
       COUNT(*) as total,
       SUM(CASE WHEN b.operational_status = 'active' AND ba.id IS NULL THEN 1 ELSE 0 END) as available,
       SUM(CASE WHEN b.operational_status = 'active' AND ba.id IS NOT NULL THEN 1 ELSE 0 END) as occupied,
       SUM(CASE WHEN b.operational_status <> 'active' THEN 1 ELSE 0 END) as maintenance
     FROM beds b
     LEFT JOIN bed_assignments ba ON ba.bed_id = b.id AND ba.check_out IS NULL
     WHERE b.ward_id = ?`,
    [wardId]
  );

  return {
    ward_id: wardId,
    available: rows[0]?.available || 0,
    occupied: rows[0]?.occupied || 0,
    maintenance: rows[0]?.maintenance || 0,
    total: rows[0]?.total || 0
  };
}

/**
 * Get all beds with their current patient (if occupied)
 */
export async function getBedWithPatient(bedId: number): Promise<any> {
  const [rows] = await pool!.execute<any>(
    `SELECT 
       b.*,
       a.patient_id,
       ba.check_in,
       ba.check_out,
       p.fiscal_code,
       p.name,
       p.surname
     FROM beds b
     LEFT JOIN bed_assignments ba ON b.id = ba.bed_id AND ba.check_out IS NULL
     LEFT JOIN admissions a ON a.id = ba.admission_id
     LEFT JOIN patients p ON a.patient_id = p.id
     WHERE b.id = ?`,
    [bedId]
  );
  return (rows as any[]).length > 0 ? (rows as any[])[0] : null;
}
