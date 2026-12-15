import { Request, Response } from 'express';
import * as anamnesisModel from '../models/anamnesis.model';
import { asyncHandler } from '../middleware/error.middleware';

export const getAnamnesis = asyncHandler(async (req: Request, res: Response) => {
  const patientId = Number(req.params.patientId);
  const anamnesis = await anamnesisModel.getAnamnesisByPatientId(patientId);
  if (!anamnesis) {
    res.status(404).json({ success: false, error: 'NOT_FOUND' });
    return;
  }
  res.status(200).json({ success: true, data: anamnesis });
});

export const updateAnamnesis = asyncHandler(async (req: Request, res: Response) => {
  const patientId = Number(req.params.patientId);
  const updates = req.body;
  const updated = await anamnesisModel.updateAnamnesis(patientId, updates);
  res.status(200).json({ success: true, data: updated });
});
