import { Request, Response } from 'express';
import * as wardService from '../services/ward.service';
import { asyncHandler } from '../middleware/error.middleware';

export const listWards = asyncHandler(async (req: Request, res: Response) => {
  const wards = await wardService.listWards();
  res.status(200).json({ success: true, data: wards });
});

export const createWard = asyncHandler(async (req: Request, res: Response) => {
  const { name, capacity, headDoctorId } = req.body;
  const ward = await wardService.createWard({ name, capacity, headDoctorId });
  res.status(201).json({ success: true, data: ward });
});

export const getWard = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const ward = await wardService.getWardById(id);
  if (!ward) return res.status(404).json({ success: false, error: 'NOT_FOUND' });
  res.status(200).json({ success: true, data: ward });
});

export const increaseWardCapacity = asyncHandler(async (req: Request, res: Response) => {
  const wardId = Number(req.params.id);
  const additionalBeds = Number(req.body?.additionalBeds);
  const updated = await wardService.increaseWardCapacity(wardId, additionalBeds);
  res.status(200).json({
    success: true,
    message: 'Capienza del reparto aumentata con successo',
    data: updated
  });
});

export const setHeadDoctor = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { doctorId } = req.body;
  const updated = await wardService.setHeadDoctor(id, doctorId);
  res.status(200).json({ success: true, data: updated });
});

export const assignDoctorToWard = asyncHandler(async (req: Request, res: Response) => {
  const wardId = Number(req.params.id);
  const { doctorId, hoursPerWeek } = req.body;
  const assigned = await wardService.assignDoctorToWard(wardId, doctorId, hoursPerWeek);
  res.status(201).json({ success: true, data: assigned });
});

export const removeDoctorFromWard = asyncHandler(async (req: Request, res: Response) => {
  const wardId = Number(req.params.id);
  const { doctorId } = req.body;
  const removed = await wardService.removeDoctorFromWard(wardId, doctorId);
  res.status(200).json({ success: true, data: { removed } });
});

export const getDoctorsForWard = asyncHandler(async (req: Request, res: Response) => {
  const wardId = Number(req.params.id);
  const doctors = await wardService.getDoctorsForWard(wardId);
  res.status(200).json({ success: true, data: doctors });
});
