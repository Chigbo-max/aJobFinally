import type { Request, Response } from 'express';
import type { UpdateQuery } from 'mongoose';
import { isDatabaseConnected } from '../database.js';
import { CvSubmission } from '../models/CvSubmission.js';
import type { CvSubmissionRecord, CvSubmissionStatus } from '../models/CvSubmission.js';

const acceptedStatuses = new Set(['processing', 'completed', 'failed']);
const activeStatuses: CvSubmissionStatus[] = ['queued', 'processing'];

export const receiveN8nCallback = async (req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Submission storage is temporarily unavailable.' });

  const body = req.body as Record<string, unknown> | undefined;
  const { submissionId, status, result, error } = body ?? {};

  if (typeof submissionId !== 'string' || !submissionId || submissionId.length > 64) {
    return res.status(400).json({ message: 'A valid submissionId is required.' });
  }
  if (typeof status !== 'string' || !acceptedStatuses.has(status)) {
    return res.status(400).json({ message: 'Status must be processing, completed, or failed.' });
  }
  if (result !== undefined && (typeof result !== 'object' || result === null || Array.isArray(result))) {
    return res.status(400).json({ message: 'Result must be a JSON object.' });
  }
  if (result !== undefined && Buffer.byteLength(JSON.stringify(result), 'utf8') > 256 * 1024) {
    return res.status(413).json({ message: 'Result must be 256 KB or smaller.' });
  }
  if (error !== undefined && (typeof error !== 'string' || error.length > 1000)) {
    return res.status(400).json({ message: 'Error must be a string of 1000 characters or fewer.' });
  }

  const nextStatus = status as CvSubmissionStatus;
  const update: UpdateQuery<CvSubmissionRecord>['$set'] = { status: nextStatus };
  const unset: Record<string, number> = {};
  if (result !== undefined) update.result = result;
  if (status === 'failed') {
    if (typeof error === 'string' && error.trim()) update.error = error.trim();
    update.processedAt = new Date();
  } else {
    unset.error = 1;
    if (status === 'completed') update.processedAt = new Date();
  }

  const updateOperation: UpdateQuery<CvSubmissionRecord> = { $set: update };
  if (Object.keys(unset).length) updateOperation.$unset = unset;

  const updateResult = await CvSubmission.updateOne(
    { submissionId, status: { $in: activeStatuses } },
    updateOperation,
    { runValidators: true },
  );

  if (updateResult.matchedCount === 0) {
    const existing = await CvSubmission.findOne({ submissionId }).select('status').lean();
    if (!existing) return res.status(404).json({ message: 'Submission not found.' });
    if (existing.status === status) return res.status(200).json({ message: 'Callback already applied.', submissionId, status });
    return res.status(409).json({ message: `Submission is already ${existing.status}.` });
  }

  return res.status(200).json({ message: 'Submission updated.', submissionId, status: nextStatus });
};