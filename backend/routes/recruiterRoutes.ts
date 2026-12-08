import { Router } from 'express';
import { getVerdictApplicant, submitRecruiterVerdict } from '../controllers/recruiterController.js';
import { requireRecruiter } from '../middleware/requireRecruiter.js';

export const recruiterRoutes = Router();
recruiterRoutes.use(requireRecruiter);
recruiterRoutes.get('/me', (_req, res) => res.json({ recruiter: res.locals.recruiter }));
recruiterRoutes.get('/verdict-applicants/:submissionId', getVerdictApplicant);
recruiterRoutes.post('/verdict', submitRecruiterVerdict);
