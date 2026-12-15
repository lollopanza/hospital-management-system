import { Request, Response, NextFunction } from 'express';
import { ReportService } from '../services/report.service';
import { logger } from '../utils/logger';

/**
 * Get ward occupancy report (real-time)
 */
export const getWardOccupancy = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { wardId } = req.query;
    const wardIdNum = wardId ? parseInt(wardId as string, 10) : undefined;

    if (wardId && isNaN(wardIdNum!)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ward ID'
      });
    }

    const reports = await ReportService.getWardOccupancy(wardIdNum);

    logger.info(`Ward occupancy report generated${wardIdNum ? ` for ward ${wardIdNum}` : ''}`);

    res.status(200).json({
      success: true,
      timestamp: new Date().toISOString(),
      data: {
        wards: reports,
        summary: {
          totalWards: reports.length,
          totalBeds: reports.reduce((sum, w) => sum + w.totalBeds, 0),
          totalOccupied: reports.reduce((sum, w) => sum + w.occupiedBeds, 0),
          totalAvailable: reports.reduce((sum, w) => sum + w.availableBeds, 0)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get admission statistics
 */
export const getAdmissionStatistics = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const stats = await ReportService.getAdmissionStatistics();

    logger.info('Admission statistics report generated');

    res.status(200).json({
      success: true,
      timestamp: new Date().toISOString(),
      data: stats
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get exam statistics
 */
export const getExamStatistics = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const stats = await ReportService.getExamStatistics();

    logger.info('Exam statistics report generated');

    res.status(200).json({
      success: true,
      timestamp: new Date().toISOString(),
      data: stats
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get patient demographics
 */
export const getPatientDemographics = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const demographics = await ReportService.getPatientDemographics();

    logger.info('Patient demographics report generated');

    res.status(200).json({
      success: true,
      timestamp: new Date().toISOString(),
      data: demographics
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get doctor performance metrics
 */
export const getDoctorPerformance = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { doctorId } = req.query;
    const doctorIdNum = doctorId ? parseInt(doctorId as string, 10) : undefined;

    if (doctorId && isNaN(doctorIdNum!)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctor ID'
      });
    }

    const performance = await ReportService.getDoctorPerformance(doctorIdNum);

    logger.info(`Doctor performance report generated${doctorIdNum ? ` for doctor ${doctorIdNum}` : ''}`);

    res.status(200).json({
      success: true,
      timestamp: new Date().toISOString(),
      data: {
        doctors: performance,
        summary: {
          totalDoctors: performance.length,
          totalAdmissions: performance.reduce((sum, d) => sum + Number(d.total_admissions ?? d.totalAdmissions ?? 0), 0),
          avgPatientsManaged: Math.round(
            performance.reduce((sum, d) => sum + Number(d.unique_patients ?? d.patientsManaged ?? 0), 0) / performance.length
          ) || 0,
          totalActiveAdmissions: performance.reduce((sum, d) => sum + Number(d.active_admissions ?? d.activeAdmissions ?? 0), 0)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get active admissions by ward
 */
export const getActiveAdmissionsByWard = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const admissions = await ReportService.getActiveAdmissionsByWard();

    logger.info('Active admissions by ward report generated');

    res.status(200).json({
      success: true,
      timestamp: new Date().toISOString(),
      data: {
        wards: admissions,
        summary: {
          totalWards: admissions.length,
          totalActiveAdmissions: admissions.reduce((sum, w) => sum + Number(w.active_admissions ?? w.activeCount ?? 0), 0)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get combined dashboard data
 */
export const getDashboard = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [occupancy, admissions, exams, demographics, performance, activeAdmissions] = await Promise.all([
      ReportService.getWardOccupancy(),
      ReportService.getAdmissionStatistics(),
      ReportService.getExamStatistics(),
      ReportService.getPatientDemographics(),
      ReportService.getDoctorPerformance(),
      ReportService.getActiveAdmissionsByWard()
    ]);

    logger.info('Dashboard report generated');

    res.status(200).json({
      success: true,
      timestamp: new Date().toISOString(),
      data: {
        wardOccupancy: occupancy,
        admissionStats: admissions,
        examStats: exams,
        patientDemographics: demographics,
        topDoctors: performance.slice(0, 5),
        activeAdmissions: activeAdmissions
      }
    });
  } catch (error) {
    next(error);
  }
};
export const getWardBedStatus = async (req: Request, res: Response) => {
  try {
    const data = await ReportService.getWardBedStatus();
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Errore nel caricamento stato letti' });
  }
};