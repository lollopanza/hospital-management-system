import { Request, Response, NextFunction } from 'express';
import { VisitService } from '../services/visit.service';
import { logger } from '../utils/logger';

/**
 * Schedule a new visit
 */
export const scheduleVisit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { patientId, doctorId, visitDate, visitTime, reason } = req.body;

    const result = await VisitService.scheduleVisit({
      patientId,
      doctorId,
      visitDate: visitDate.toISOString().split('T')[0],
      visitTime,
      reason
    });

    logger.info(`Visit scheduled: ${result.id}`);
    res.status(201).json({
      success: true,
      message: 'Visit scheduled successfully',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get visit detail
 */
export const getVisitDetail = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const visitId = parseInt(id, 10);

    if (isNaN(visitId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid visit ID'
      });
    }

    const { getVisitById } = await import('../models/visit.model');
    const visit = await getVisitById(visitId);

    if (!visit) {
      return res.status(404).json({
        success: false,
        message: 'Visit not found'
      });
    }

    res.status(200).json({
      success: true,
      data: visit
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Record visit outcome
 */
export const recordVisitOutcome = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const visitId = parseInt(id, 10);
    const { diagnosis, treatment, notes, outcome } = req.body;

    if (isNaN(visitId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid visit ID'
      });
    }

    const result = await VisitService.recordVisitOutcome({
      visitId,
      diagnosis,
      treatment,
      notes,
      outcome
    });

    logger.info(`Visit outcome recorded: ${visitId}`);
    res.status(200).json({
      success: true,
      message: 'Visit outcome recorded successfully',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * List visits with filters
 */
export const listVisits = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { visitDate, doctorId, patientId, status } = req.query;
    const { listVisitsByDate, getVisitsByDoctor, getVisitsByPatient } = await import(
      '../models/visit.model'
    );

    let visits = [];

    if (req.user?.isInactiveDoctor && req.user.doctorId && req.user.doctorDeactivatedAt) {
      visits = await getVisitsByDoctor(
        req.user.doctorId,
        typeof visitDate === 'string' ? visitDate : undefined,
        req.user.doctorDeactivatedAt
      );
      return res.status(200).json({ success: true, count: visits.length, data: visits });
    }

    if (visitDate && typeof visitDate === 'string') {
      // List visits by date
      const doctorIdNum = doctorId ? parseInt(doctorId as string, 10) : undefined;
      visits = await listVisitsByDate(visitDate, doctorIdNum, status as any);
    } else if (doctorId && typeof doctorId === 'string') {
      // List visits by doctor
      const doctorIdNum = parseInt(doctorId, 10);
      visits = await getVisitsByDoctor(doctorIdNum);
    } else if (patientId && typeof patientId === 'string') {
      // List visits by patient
      const patientIdNum = parseInt(patientId, 10);
      visits = await getVisitsByPatient(patientIdNum);
    } else {
      return res.status(400).json({
        success: false,
        message: 'Please provide visitDate, doctorId, or patientId as filter'
      });
    }

    res.status(200).json({
      success: true,
      count: visits.length,
      data: visits
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get doctor's schedule for a specific date
 */
export const getDoctorSchedule = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { date } = req.query;
    const doctorId = parseInt(id, 10);

    if (isNaN(doctorId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctor ID'
      });
    }

    if (!date || typeof date !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Date query parameter is required (YYYY-MM-DD format)'
      });
    }

    const result = await VisitService.getDoctorSchedule(doctorId, date);

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get available time slots for a doctor
 */
export const getAvailableSlots = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { date } = req.query;
    const doctorId = parseInt(id, 10);

    if (isNaN(doctorId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctor ID'
      });
    }

    if (!date || typeof date !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Date query parameter is required (YYYY-MM-DD format)'
      });
    }

    const slots = await VisitService.getAvailableSlots(doctorId, date);

    res.status(200).json({
      success: true,
      data: {
        doctorId,
        date,
        slots
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get patient's visit history
 */
export const getPatientVisitHistory = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const patientId = parseInt(id, 10);

    if (isNaN(patientId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid patient ID'
      });
    }

    const result = await VisitService.getPatientVisitHistory(patientId);

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Cancel a visit
 */
export const cancelVisit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const visitId = parseInt(id, 10);

    if (isNaN(visitId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid visit ID'
      });
    }

    const result = await VisitService.cancelVisit(visitId);

    logger.info(`Visit cancelled: ${visitId}`);
    res.status(200).json({
      success: true,
      message: 'Visit cancelled successfully',
      data: result
    });
  } catch (error) {
    next(error);
  }
};
