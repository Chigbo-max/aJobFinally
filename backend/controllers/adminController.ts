import type { Request, Response } from 'express';
import { CvSubmission } from '../models/CvSubmission.js';

export const getCvSubmissions = async (req: Request, res: Response) => {
	const requestedLimit = Number(req.query.limit ?? 50);
	const limit = Number.isInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 100) : 50;
	const submissions = await CvSubmission.find().sort({ createdAt: -1 }).limit(limit).lean();
	return res.json({ submissions, count: submissions.length });
};
