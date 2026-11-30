import { Router } from 'express';
import { getHealth } from '../controllers/systemController.js';

export const systemRoutes = Router();
systemRoutes.get('/health', getHealth);
