import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import * as anamnesisController from '../controllers/anamnesis.controller';

const router = Router({ mergeParams: true });

router.get('/', authMiddleware, anamnesisController.getAnamnesis);
router.put('/', authMiddleware, anamnesisController.updateAnamnesis);

export default router;
