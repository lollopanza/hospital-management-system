/**
 * Bed Controller
 * HTTP handlers per bed management endpoints
 */

import { Request, Response } from 'express';
import { BedService } from '../services/bed.service';
import { asyncHandler } from '../middleware/error.middleware';

/**
 * GET /api/beds/ward/:wardId
 * Get all beds in a ward
 */
export const getBedsByWard = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { wardId } = req.params;

    const beds = await BedService.getBedsByWard(wardId);

    res.status(200).json({
      success: true,
      data: beds
    });
  }
);

/**
 * GET /api/beds/ward/:wardId/available
 * Get available beds count and list in a ward
 */
export const getAvailableBeds = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { wardId } = req.params;

    const availableCount = await BedService.getAvailableBedsByWard(wardId);
    const beds = await BedService.getAvailableBeds(wardId);
    const occupancy = await BedService.getWardOccupancy(wardId);

    res.status(200).json({
      success: true,
      data: {
        availableCount,
        beds,
        occupancy
      }
    });
  }
);

/**
 * GET /api/beds/:id
 * Get bed detail with current patient (if occupied)
 */
export const getBedDetail = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;

    const bed = await BedService.getBedDetail(id);

    res.status(200).json({
      success: true,
      data: bed
    });
  }
);

/**
 * PUT /api/beds/:id/status
 * Update bed status (available, occupied, maintenance)
 */
export const updateBedStatus = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;
    const { status } = req.body;

    const result = await BedService.updateBedStatus(id, status);

    res.status(200).json({
      success: true,
      message: 'Bed status updated',
      data: result
    });
  }
);

/**
 * GET /api/beds/:id/history
 * Get assignment history for a bed
 */
export const getBedHistory = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;

    const history = await BedService.getBedHistory(id);

    res.status(200).json({
      success: true,
      data: history
    });
  }
);

/**
 * GET /api/beds/ward/:wardId/occupancy
 * Get occupancy stats for ward
 */
export const getWardOccupancy = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { wardId } = req.params;

    const occupancy = await BedService.getWardOccupancy(wardId);

    res.status(200).json({
      success: true,
      data: occupancy
    });
  }
);

/**
 * POST /api/beds
 * Create new bed in ward
 */
export const createBed = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { ward_id, bed_number } = req.body;

    const bed = await BedService.createBed(ward_id, bed_number);

    res.status(201).json({
      success: true,
      message: 'Bed created successfully',
      data: bed
    });
  }
);

/**
 * POST /api/beds/:bedId/allocate
 * Allocate bed to patient
 */
export const allocateBed = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { bedId } = req.params;
    const { patient_id, admission_id } = req.body;

    // Get bed to find ward
    const bed = await BedService.getBedDetail(bedId);

    const result = await BedService.allocateBedToPatient(
      bed.ward_id,
      patient_id,
      admission_id
    );

    res.status(200).json({
      success: true,
      message: 'Bed allocated to patient',
      data: result
    });
  }
);

/**
 * POST /api/beds/:bedId/deallocate
 * Deallocate bed (patient discharged)
 */
export const deallocateBed = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { bedId } = req.params;

    const result = await BedService.deallocateBed(bedId);

    res.status(200).json({
      success: true,
      message: 'Bed deallocated',
      data: result
    });
  }
);

/**
 * POST /api/beds/:bedId/transfer
 * Transfer patient to different bed/ward
 */
export const transferPatient = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const { bedId } = req.params;
    const { to_ward_id, patient_id, admission_id } = req.body;

    const result = await BedService.transferPatientBed(
      bedId,
      to_ward_id,
      patient_id,
      admission_id
    );

    res.status(200).json({
      success: true,
      message: 'Patient transferred to new bed',
      data: result
    });
  }
);
