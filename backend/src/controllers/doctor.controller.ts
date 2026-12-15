import { Request, Response } from 'express';
import * as doctorService from '../services/doctor.service';
import { asyncHandler } from '../middleware/error.middleware';

function parseDoctorAvailability(body: any): boolean | null {
  if (typeof body.isAvailable === 'boolean') {
    return body.isAvailable;
  }

  if (typeof body.is_available === 'boolean') {
    return body.is_available;
  }

  if (body.isAvailable === 1 || body.isAvailable === '1') {
    return true;
  }

  if (body.isAvailable === 0 || body.isAvailable === '0') {
    return false;
  }

  if (body.is_available === 1 || body.is_available === '1') {
    return true;
  }

  if (body.is_available === 0 || body.is_available === '0') {
    return false;
  }

  if (typeof body.status === 'string') {
    const normalizedStatus = body.status.trim().toLowerCase();

    if (normalizedStatus === 'attivo' || normalizedStatus === 'active') {
      return true;
    }

    if (normalizedStatus === 'inattivo' || normalizedStatus === 'inactive') {
      return false;
    }
  }

  return null;
}

export const listDoctors = asyncHandler(async (req: Request, res: Response) => {
  const doctors = await (await import('../models/doctor.model')).listDoctors();

  res.status(200).json({
    success: true,
    data: doctors
  });
});

export const createDoctor = asyncHandler(async (req: Request, res: Response) => {
  const doctorData = req.body;
  const created = await doctorService.createDoctor(doctorData);

  res.status(201).json({
    success: true,
    data: created
  });
});

export const getDoctor = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);

  if (!id || Number.isNaN(id)) {
    return res.status(400).json({
      success: false,
      error: 'INVALID_ID'
    });
  }

  const doctor = await doctorService.getDoctorById(id);

  if (!doctor) {
    return res.status(404).json({
      success: false,
      error: 'NOT_FOUND'
    });
  }

  res.status(200).json({
    success: true,
    data: doctor
  });
});

export const updateDoctor = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);

  if (!id || Number.isNaN(id)) {
    return res.status(400).json({
      success: false,
      error: 'INVALID_ID'
    });
  }

  const updated = await doctorService.updateDoctor(id, req.body);

  if (!updated) {
    return res.status(404).json({
      success: false,
      error: 'NOT_FOUND'
    });
  }

  res.status(200).json({
    success: true,
    data: updated
  });
});

export const updateDoctorStatus = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const isAvailable = parseDoctorAvailability(req.body);

  if (!id || Number.isNaN(id)) {
    return res.status(400).json({
      success: false,
      error: 'INVALID_ID',
      message: 'ID medico non valido.'
    });
  }

  if (isAvailable === null) {
    return res.status(400).json({
      success: false,
      error: 'INVALID_STATUS',
      message: 'Stato non valido. Usa isAvailable true/false oppure status Attivo/Inattivo.'
    });
  }

  const updated = await doctorService.updateDoctor(id, {
    isAvailable,
    is_available: isAvailable ? 1 : 0,
    status: isAvailable ? 'Attivo' : 'Inattivo'
  } as any);

  if (!updated) {
    return res.status(404).json({
      success: false,
      error: 'NOT_FOUND',
      message: 'Medico non trovato.'
    });
  }

  res.status(200).json({
    success: true,
    data: updated
  });
});

export const deleteDoctor = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);

  if (!id || Number.isNaN(id)) {
    return res.status(400).json({
      success: false,
      error: 'INVALID_ID',
      message: 'ID medico non valido.'
    });
  }

  await doctorService.deleteDoctor(id);
  res.status(204).send();
});

export const getBySpecialization = asyncHandler(async (req: Request, res: Response) => {
  const specId = Number(req.params.specId);

  if (!specId || Number.isNaN(specId)) {
    return res.status(400).json({
      success: false,
      error: 'INVALID_SPECIALIZATION_ID'
    });
  }

  const doctors = await doctorService.getDoctorsBySpecialization(specId);

  res.status(200).json({
    success: true,
    data: doctors
  });
});

export const assignWard = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { wardId, hours } = req.body;

  if (!id || Number.isNaN(id)) {
    return res.status(400).json({
      success: false,
      error: 'INVALID_DOCTOR_ID'
    });
  }

  if (!wardId || Number.isNaN(Number(wardId))) {
    return res.status(400).json({
      success: false,
      error: 'INVALID_WARD_ID'
    });
  }

  const assigned = await doctorService.assignDoctorToWard(id, Number(wardId), hours);

  res.status(200).json({
    success: true,
    data: assigned
  });
});

export const getWardsForDoctor = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = Number(req.params.id);

  if (!doctorId || Number.isNaN(doctorId)) {
    return res.status(400).json({
      success: false,
      error: 'INVALID_DOCTOR_ID'
    });
  }

  const { listWardsForDoctorWithDetails } = await import('../models/doctor-ward.model');
  const wards = await listWardsForDoctorWithDetails(doctorId);

  res.status(200).json({
    success: true,
    data: wards
  });
});
