import { createHash } from 'node:crypto';
import type { RequestHandler } from 'express';
import { isDatabaseConnected } from '../database.js';
import { Recruiter } from '../models/Recruiter.js';

export const requireRecruiter: RequestHandler = async (req, res, next) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Recruiter authentication is temporarily unavailable.' });

  const authorization = req.header('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return res.status(401).json({ message: 'Recruiter sign-in required.' });

  const tokenHash = createHash('sha256').update(token).digest('hex');
  const recruiter = await Recruiter.findOne({
    sessionTokenHash: tokenHash,
    sessionExpiresAt: { $gt: new Date() },
  }).select('+sessionTokenHash +sessionExpiresAt').lean();
  if (!recruiter) return res.status(401).json({ message: 'Your recruiter session has expired. Please sign in again.' });

  res.locals.recruiterId = String(recruiter._id);
  res.locals.recruiter = { id: String(recruiter._id), fullName: recruiter.fullName, email: recruiter.email };
  return next();
};
