import { Request, Response } from 'express';
import * as specializationService from '../services/specialization.service';
import { asyncHandler } from '../middleware/error.middleware';

export const listSpecializations = asyncHandler(async (req: Request, res: Response) => {
  const specializations = await specializationService.listSpecializations();
  res.status(200).json({ success: true, data: specializations });
});

export const createSpecialization = asyncHandler(async (req: Request, res: Response) => {
  const { name, description } = req.body;
  const specialization = await specializationService.createSpecialization(name, description);
  res.status(201).json({ success: true, data: specialization });
});

export const getSpecialization = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const specialization = await specializationService.getSpecializationById(id);
  if (!specialization) return res.status(404).json({ success: false, error: 'NOT_FOUND' });
  res.status(200).json({ success: true, data: specialization });
});
