import type { Request, Response } from 'express';
import { isDatabaseConnected } from '../database.js';
import { CvSubmission } from '../models/CvSubmission.js';
import { JobPost } from '../models/JobPost.js';

export const getDashboard = async (_req: Request, res: Response) => {
  if (!isDatabaseConnected()) {
    return res.json({
      databaseConnected: false,
      metrics: { submissions: 0, activeJobs: 0, processing: 0, completed: 0, failed: 0 },
      jobs: [],
      submissions: [],
      updatedAt: new Date().toISOString(),
    });
  }

  const [submissions, activeJobs, processing, completed, failed, jobs, recentSubmissions] = await Promise.all([
    CvSubmission.countDocuments(),
    JobPost.countDocuments({ active: true }),
    CvSubmission.countDocuments({ status: 'processing' }),
    CvSubmission.countDocuments({ status: 'completed' }),
    CvSubmission.countDocuments({ status: 'failed' }),
    JobPost.find().select('title company location employmentType active').sort({ createdAt: -1 }).limit(8).lean(),
    CvSubmission.find().select('submissionId fullName email targetRole status createdAt').sort({ createdAt: -1 }).limit(8).lean(),
  ]);

  return res.json({
    databaseConnected: true,
    metrics: { submissions, activeJobs, processing, completed, failed },
    jobs: jobs.map((job) => ({
      id: String(job._id),
      title: job.title,
      company: job.company,
      location: job.location,
      employmentType: job.employmentType,
      active: job.active,
    })),
    submissions: recentSubmissions.map((submission) => ({
      id: submission.submissionId,
      fullName: submission.fullName,
      email: submission.email,
      targetRole: submission.targetRole,
      status: submission.status,
      createdAt: submission.createdAt?.toISOString() ?? '',
    })),
    updatedAt: new Date().toISOString(),
  });
};
