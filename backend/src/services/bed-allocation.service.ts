/**
 * Bed Allocation Service
 * Core algorithm per allocare posti letto ai pazienti
 */

import { pool } from '../config/database';
import { PoolConnection } from 'mysql2/promise';
import { logger } from '../utils/logger';
import * as bedModel from '../models/bed.model';
import * as assignmentModel from '../models/bed-assignment.model';
import { BedStatus } from '../models/bed.model';

export interface AllocationResult {
  bedId: number;
  assignmentId: number;
  bedNumber: string;
  checkIn: Date;
}

export class BedAllocationService {
  /**
   * CORE ALGORITHM: Allocate best available bed to patient
   * 
   * Constraints:
   * 1. Bed must be in requested ward
   * 2. Bed status must be AVAILABLE
   * 3. If multiple are available, use FIFO (first created)
   * 4. Handle concurrent allocation with DB lock (SELECT FOR UPDATE)
   * 
   * @param wardId Ward where to allocate bed
   * @param patientId Patient to assign
   * @param admissionId Admission record ID
   * @returns Allocation details or null if no bed available
   */
  static async allocateBed(
    wardId: number,
    patientId: number,
    admissionId: number,
    connection?: PoolConnection
  ): Promise<AllocationResult | null> {
    let conn: PoolConnection | null = connection || null;
    let shouldManageTransaction = false;

    if (!conn) {
      conn = await pool!.getConnection();
      shouldManageTransaction = true;
      await conn.beginTransaction();
    }

    try {
      // Step 1: Find the first available bed (FIFO)
      // Use FOR UPDATE to lock the selected bed row during transaction
      const [bedRows] = await conn.execute<any[]>(
        `SELECT b.* FROM beds b
         WHERE b.ward_id = ? AND b.operational_status = 'active'
           AND NOT EXISTS (
             SELECT 1 FROM bed_assignments ba
             WHERE ba.bed_id = b.id AND ba.check_out IS NULL
           )
         ORDER BY b.created_at ASC
         LIMIT 1 
         FOR UPDATE`,
        [wardId]
      );
    
      if (bedRows.length === 0) {
        if (shouldManageTransaction) {
          await conn.rollback();
        }
        logger.warn(`No available beds in ward ${wardId} for patient ${patientId}`);
        return null;
      }

      const bed = bedRows[0];
      const bedId = bed.id;
      const checkIn = new Date();

      // Step 2: Create assignment record
      const [assignmentResult] = await conn.execute<any>(
        `INSERT INTO bed_assignments (bed_id, admission_id, check_in, created_at, updated_at)
         VALUES (?, ?, ?, NOW(), NOW())`,
        [bedId, admissionId, checkIn]
      );

      const assignmentId = (assignmentResult as any).insertId as number;

      if (shouldManageTransaction) {
        await conn.commit();
      }

      logger.info(`Bed allocated: Patient ${patientId} -> Bed ${bedId} in Ward ${wardId}`);

      return {
        bedId,
        assignmentId,
        bedNumber: bed.bed_number,
        checkIn
      };

    } catch (error) {
      if (shouldManageTransaction && conn) {
        await conn.rollback();
      }
      logger.error(`Failed to allocate bed for patient ${patientId}:`, error);
      throw error;
    } finally {
      if (!connection && conn) {
        conn.release();
      }
    }
  }

  /**
   * Deallocate bed when patient discharged or transferred
   * 
   * @param bedId Bed to deallocate
   * @param checkOut Discharge/transfer time
   */
  static async deallocateBed(bedId: number, checkOut: Date = new Date()): Promise<void> {
    const conn = await pool!.getConnection();
    try {
      await conn.beginTransaction();

      // Get current assignment
      const [assignmentRows] = await conn.execute<any[]>(
        `SELECT * FROM bed_assignments WHERE bed_id = ? AND check_out IS NULL`,
        [bedId]
      );

      if (assignmentRows.length === 0) {
        await conn.rollback();
        logger.warn(`No active assignment for bed ${bedId}`);
        return;
      }

      const assignmentId = assignmentRows[0].id;

      // Step 1: Close assignment (set check_out)
      await conn.execute(
        `UPDATE bed_assignments SET check_out = ?, updated_at = NOW() WHERE id = ?`,
        [checkOut, assignmentId]
      );

      await conn.commit();

      logger.info(`✅ Bed ${bedId} deallocated and marked as AVAILABLE`);

    } catch (error) {
      await conn.rollback();
      logger.error(`Failed to deallocate bed ${bedId}:`, error);
      throw error;
    } finally {
      conn.release();
    }
  }

  /**
   * Get available beds count for a ward (for stats/display)
   */
  static async getAvailableBedsCount(wardId: number): Promise<number> {
    return bedModel.getAvailableBedsCount(wardId);
  }

  /**
   * Get all available beds in ward
   */
  static async getAvailableBeds(wardId: number): Promise<any[]> {
    return bedModel.getAvailableBeds(wardId);
  }

  /**
   * Get occupancy stats for ward
   */
  static async getWardOccupancy(wardId: number): Promise<any> {
    return bedModel.getBedOccupancyByWard(wardId);
  }

  /**
   * Transfer patient from one bed to another
   */
  static async transferPatient(
    fromBedId: number,
    toWardId: number,
    patientId: number,
    admissionId: number
  ): Promise<AllocationResult | null> {
    const conn = await pool!.getConnection();
    try {
      await conn.beginTransaction();

      // Close old assignment
      const [oldAssignmentRows] = await conn.execute<any[]>(
        `SELECT * FROM bed_assignments WHERE bed_id = ? AND check_out IS NULL`,
        [fromBedId]
      );

      if (oldAssignmentRows.length > 0) {
        const checkOut = new Date();
        await conn.execute(
          `UPDATE bed_assignments SET check_out = ?, updated_at = NOW() WHERE id = ?`,
          [checkOut, oldAssignmentRows[0].id]
        );

      }

      const allocation = await this.allocateBed(toWardId, patientId, admissionId, conn);
      if (!allocation) {
        await conn.rollback();
        return null;
      }

      await conn.commit();
      return allocation;

    } catch (error) {
      await conn.rollback();
      logger.error(`Failed to transfer patient ${patientId}:`, error);
      throw error;
    } finally {
      if (conn) conn.release();
    }
  }
}
