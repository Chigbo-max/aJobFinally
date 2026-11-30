import { Router } from 'express';
import { loginCandidate, logoutCandidate, registerCandidate } from '../controllers/authController.js';
import { requireCandidate } from '../middleware/requireCandidate.js';

export const authRoutes = Router();
authRoutes.post('/register', registerCandidate);
authRoutes.post('/login', loginCandidate);
authRoutes.post('/logout', requireCandidate, logoutCandidate);