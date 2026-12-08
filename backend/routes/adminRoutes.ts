import { Router } from 'express';
import { getCvSubmissions } from '../controllers/adminController.js';
import { createJobPost, deleteJobPost, listAdminJobPosts, setJobPostActive } from '../controllers/jobPostController.js';
import { createRecruiterInvite, deleteRecruiter, listRecruiters } from '../controllers/recruiterController.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

export const adminRoutes = Router();
adminRoutes.use(requireAdmin);
adminRoutes.get('/cv-submissions', getCvSubmissions);
adminRoutes.get('/recruiters', listRecruiters);
adminRoutes.post('/recruiters/invites', createRecruiterInvite);
adminRoutes.delete('/recruiters/:recruiterId', deleteRecruiter);
adminRoutes.get('/job-posts', listAdminJobPosts);
adminRoutes.post('/job-posts', createJobPost);
adminRoutes.patch('/job-posts/:jobId', setJobPostActive);
adminRoutes.delete('/job-posts/:jobId', deleteJobPost);
