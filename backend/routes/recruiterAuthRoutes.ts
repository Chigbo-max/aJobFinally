import { Router } from 'express';
import { acceptRecruiterInvite, loginRecruiter, logoutRecruiter } from '../controllers/recruiterAuthController.js';
import { requireRecruiter } from '../middleware/requireRecruiter.js';

export const recruiterAuthRoutes = Router();
recruiterAuthRoutes.post('/login', loginRecruiter);
recruiterAuthRoutes.post('/accept-invite', acceptRecruiterInvite);
recruiterAuthRoutes.post('/logout', requireRecruiter, logoutRecruiter);
