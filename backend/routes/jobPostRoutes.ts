import { Router } from 'express';
import { listActiveJobPosts } from '../controllers/jobPostController.js';

export const jobPostRoutes = Router();
jobPostRoutes.get('/', listActiveJobPosts);