import { createHash } from 'node:crypto';
import type { RequestHandler } from 'express';
import { Candidate } from '../models/Candidate.js';

export const requireCandidate: RequestHandler = async (req, res, next) => {
  const authorization = req.header('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return res.status(401).json({ message: 'Candidate login required.' });

  const tokenHash = createHash('sha256').update(token).digest('hex');
  const candidate = await Candidate.findOne({ sessionTokenHash: tokenHash, sessionExpiresAt: { $gt: new Date() } }).select('+sessionTokenHash +sessionExpiresAt').lean();
  if (!candidate) return res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
  res.locals.candidateId = String(candidate._id);
  res.locals.candidate = { id: String(candidate._id), fullName: candidate.fullName, email: candidate.email };
  return next();
};