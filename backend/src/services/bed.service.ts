/**
 * Bed Service
 * Business logic per gestione posti letto
 */

import { logger } from '../utils/logger';
import { BedAllocationService } from './bed-allocation.service';
import * as bedModel from '../models/bed.model';
import * as assignmentModel from '../models/bed-assignment.model';
import { BedStatus } from '../models/bed.model';
import { ConflictError, NotFoundError, ValidationError } from '../types/errors';

export class BedService {
  /**
   * Create new bed in ward
   */
  static async createBed(wardId: string, bedNumber: string) {
    const wardIdNum = Number(wardId);
    logger.info(`Creating bed: Ward ${wardIdNum}, Bed ${bedNumber}`);
    
    const bed = await bedModel.createBed(wardIdNum, bedNumber);
    return bed;
  }

  /**
   * Get bed by ID with current patient (if occupied)
   */
  static async getBedDetail(bedId: string) {
    const bed = await bedModel.getBedWithPatient(Number(bedId));
    if (!bed) {
      throw new Error(`Bed ${bedId} not found`);
    }
    return bed;
  }

  /**
   * Get all beds in a ward
   */
  static async getBedsByWard(wardId: string) {
    return bedModel.getBedsByWard(Number(wardId));
  }

  /**
   * Get available beds count in ward
   */
  static async getAvailableBedsByWard(wardId: string) {
    return bedModel.getAvailableBedsCount(Number(wardId));
  }

  /**
   * Get available beds list
   */
  static async getAvailableBeds(wardId: string) {
    return bedModel.getAvailableBeds(Number(wardId));
  }

  /**
   * Update bed status (available, occupied, maintenance)
   */
  static async updateBedStatus(bedId: string, status: string) {
    const bedIdNum = Number(bedId);
    if (!Number.isInteger(bedIdNum) || bedIdNum <= 0) {
      throw new ValidationError('Invalid bed ID');
    }

    if (status !== BedStatus.AVAILABLE && status !== BedStatus.MAINTENANCE) {
      throw new ValidationError(
        'Lo stato del letto può essere modificato manualmente solo tra disponibile e manutenzione',
        'INVALID_BED_STATUS_TRANSITION'
      );
    }

    const bed = await bedModel.getBedWithPatient(bedIdNum);
    if (!bed) {
      throw new NotFoundError('Bed', bedId);
    }

    if (bed.status === BedStatus.OCCUPIED || bed.patient_id) {
      throw new ConflictError(
        'Non è possibile mettere in manutenzione un letto occupato',
        'BED_OCCUPIED'
      );
    }

    if (bed.status === status) {
      return { bedId: bedIdNum, status };
    }

    await bedModel.updateBedStatus(bedIdNum, status as BedStatus);
    logger.info(`Bed ${bedId} status updated to ${status}`);

    return { bedId: bedIdNum, status };
  }

  /**
   * Get assignment history for a bed
   */
  static async getBedHistory(bedId: string) {
    const history = await assignmentModel.getAssignmentHistory(Number(bedId));
    
    // Enrich with patient details
    const enriched = await Promise.all(
      history.map(async (assignment) => ({
        ...assignment,
        details: await assignmentModel.getAssignmentDetails(assignment.id)
      }))
    );

    return enriched;
  }

  /**
   * Get occupancy stats for ward
   */
  static async getWardOccupancy(wardId: string) {
    return bedModel.getBedOccupancyByWard(Number(wardId));
  }

  /**
   * Allocate bed to patient (via allocation service)
   */
  static async allocateBedToPatient(
    wardId: string,
    patientId: string,
    admissionId: string
  ) {
    const result = await BedAllocationService.allocateBed(
      Number(wardId),
      Number(patientId),
      Number(admissionId)
    );
    if (!result) {
      throw new Error(`No available beds in ward ${wardId}`);
    }
    return result;
  }

  /**
   * Deallocate bed (patient discharged)
   */
  static async deallocateBed(bedId: string) {
    await BedAllocationService.deallocateBed(Number(bedId));
    return { bedId, status: BedStatus.AVAILABLE };
  }

  /**
   * Transfer patient to different bed/ward
   */
  static async transferPatientBed(
    fromBedId: string,
    toWardId: string,
    patientId: string,
    admissionId: string
  ) {
    const result = await BedAllocationService.transferPatient(
      Number(fromBedId),
      Number(toWardId),
      Number(patientId),
      Number(admissionId)
    );
    if (!result) {
      throw new Error(`No available beds in target ward ${toWardId}`);
    }
    return result;
  }
}
