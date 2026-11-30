import { Router } from 'express';
import { getDashboard } from '../controllers/dashboardController.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

export const dashboardRoutes = Router();
dashboardRoutes.get('/dashboard', requireAdmin, getDashboard);
