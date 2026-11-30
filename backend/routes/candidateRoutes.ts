import { Router } from 'express';
import { getCandidateDashboard } from '../controllers/authController.js';
import { requireCandidate } from '../middleware/requireCandidate.js';

export const candidateRoutes = Router();
candidateRoutes.get('/dashboard', requireCandidate, getCandidateDashboard);