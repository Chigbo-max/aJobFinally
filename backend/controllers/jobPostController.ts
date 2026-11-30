import type { Request, Response } from 'express';
import { isDatabaseConnected } from '../database.js';
import { JobPost } from '../models/JobPost.js';

export const listActiveJobPosts = async (_req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Job listings are temporarily unavailable.' });
  const jobs = await JobPost.find({ active: true })
    .select('title company description location employmentType createdAt')
    .sort({ title: 1 })
    .lean();
  return res.json({ jobs });
};

export const listAdminJobPosts = async (_req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Job storage is temporarily unavailable.' });
  const jobs = await JobPost.find().sort({ createdAt: -1 }).lean();
  return res.json({ jobs });
};

export const createJobPost = async (req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Job storage is temporarily unavailable.' });
  const body = req.body as Record<string, unknown>;
  const fields = ['title', 'company', 'description', 'location', 'employmentType'] as const;
  for (const field of fields) {
    if (typeof body[field] !== 'string') return res.status(400).json({ message: `${field} must be a string.` });
  }
  const title = (body.title as string).trim();
  const company = (body.company as string).trim();
  const description = (body.description as string).trim();
  const location = (body.location as string).trim();
  const employmentType = (body.employmentType as string).trim();

  if (title.length < 2 || title.length > 120) return res.status(400).json({ message: 'Role title must be between 2 and 120 characters.' });
  if (!company || company.length > 120) return res.status(400).json({ message: 'Company must be between 1 and 120 characters.' });
  if (description.length < 20 || description.length > 10000) return res.status(400).json({ message: 'Description must be between 20 and 10000 characters.' });
  if (location.length > 120) return res.status(400).json({ message: 'Location must be 120 characters or fewer.' });
  if (!employmentType || employmentType.length > 60) return res.status(400).json({ message: 'Employment type must be between 1 and 60 characters.' });

  const job = await JobPost.create({ title, company, description, location, employmentType, active: true });
  return res.status(201).json({ job });
};

export const setJobPostActive = async (req: Request<{ jobId: string }>, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Job storage is temporarily unavailable.' });
  if (typeof req.body.active !== 'boolean') return res.status(400).json({ message: 'active must be a boolean.' });
  const job = await JobPost.findByIdAndUpdate(req.params.jobId, { active: req.body.active }, { new: true, runValidators: true });
  if (!job) return res.status(404).json({ message: 'Job post not found.' });
  return res.json({ job });
};

export const deleteJobPost = async (req: Request<{ jobId: string }>, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Job storage is temporarily unavailable.' });
  const job = await JobPost.findByIdAndDelete(req.params.jobId).select('_id title').lean();
  if (!job) return res.status(404).json({ message: 'Job post not found.' });
  return res.json({ message: 'Job post deleted.', id: String(job._id) });
};