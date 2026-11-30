import { Router } from 'express';
import { receiveN8nCallback } from '../controllers/n8nCallbackController.js';
import { submitCv } from '../controllers/cvSubmissionController.js';
import { cvUpload } from '../middleware/cvUpload.js';
import { requireN8nSecret } from '../middleware/requireN8nSecret.js';

export const cvSubmissionRoutes = Router();
cvSubmissionRoutes.post('/', cvUpload.single('cv'), submitCv);
cvSubmissionRoutes.post('/n8n-callback', requireN8nSecret, receiveN8nCallback);