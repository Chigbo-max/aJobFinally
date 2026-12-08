import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { isDatabaseConnected } from '../database.js';
import { Candidate } from '../models/Candidate.js';
import { CandidateInvite } from '../models/CandidateInvite.js';
import { CvSubmission } from '../models/CvSubmission.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const makePasswordHash = (password: string) => {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
};
const checkPassword = (password: string, stored: string) => {
  const [salt, encoded] = stored.split(':');
  if (!salt || !encoded) return false;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(encoded, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
};
const newSession = () => {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hash(token), expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) };
};

export const registerCandidate = async (req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Account service is temporarily unavailable.' });
  const { inviteToken, password } = req.body as Record<string, unknown>;
  if (typeof inviteToken !== 'string' || inviteToken.length < 32 || inviteToken.length > 200) return res.status(400).json({ message: 'A valid email invitation is required to create an account.' });
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) return res.status(400).json({ message: 'Password must be between 10 and 128 characters.' });

  const invite = await CandidateInvite.findOne({ tokenHash: hash(inviteToken), usedAt: { $exists: false }, expiresAt: { $gt: new Date() } });
  if (!invite) return res.status(400).json({ message: 'This invitation is invalid or has expired. Request a new one from your submission email.' });
  const existing = await Candidate.findOne({ email: invite.email }).lean();
  if (existing) return res.status(409).json({ message: 'An account already exists for this email. Please sign in.' });

  const session = newSession();
  const candidate = await Candidate.create({ fullName: invite.fullName, email: invite.email, passwordHash: makePasswordHash(password), sessionTokenHash: session.tokenHash, sessionExpiresAt: session.expiresAt });
  await CandidateInvite.updateOne({ _id: invite._id, usedAt: { $exists: false } }, { $set: { usedAt: new Date() } });
  await CvSubmission.updateMany({ email: invite.email, candidateId: { $exists: false } }, { $set: { candidateId: String(candidate._id) } });

  return res.status(201).json({ token: session.token, expiresAt: session.expiresAt, candidate: { id: String(candidate._id), fullName: candidate.fullName, email: candidate.email } });
};

export const loginCandidate = async (req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Account service is temporarily unavailable.' });
  const { email, password } = req.body as Record<string, unknown>;
  if (typeof email !== 'string' || !emailPattern.test(email.trim()) || typeof password !== 'string') return res.status(400).json({ message: 'Enter a valid email address and password.' });

  const candidate = await Candidate.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash').exec();
  if (!candidate || !checkPassword(password, candidate.passwordHash)) return res.status(401).json({ message: 'Email or password is incorrect.' });

  const session = newSession();
  candidate.sessionTokenHash = session.tokenHash;
  candidate.sessionExpiresAt = session.expiresAt;
  await candidate.save();
  return res.json({ token: session.token, expiresAt: session.expiresAt, candidate: { id: String(candidate._id), fullName: candidate.fullName, email: candidate.email } });
};

export const logoutCandidate = async (_req: Request, res: Response) => {
  const candidateId = res.locals.candidateId as string;
  await Candidate.updateOne({ _id: candidateId }, { $unset: { sessionTokenHash: 1, sessionExpiresAt: 1 } });
  return res.json({ message: 'Signed out.' });
};

const candidatePageSize = 10;

export const getCandidateDashboard = async (req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Candidate data is temporarily unavailable.' });
  const candidate = res.locals.candidate as { id: string; fullName: string; email: string };
  const requestedPage = Number(req.query.page ?? 1);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const candidateFilter = { candidateId: candidate.id };
  const totalCandidateSubmissions = await CvSubmission.countDocuments(candidateFilter);
  const totalPages = Math.ceil(totalCandidateSubmissions / candidatePageSize);
  const currentPage = totalPages ? Math.min(page, totalPages) : 1;
  const [submissions, totalSubmissions, completedSubmissions, activeJobs] = await Promise.all([
    CvSubmission.find(candidateFilter).sort({ createdAt: -1 }).skip((currentPage - 1) * candidatePageSize).limit(candidatePageSize).lean(),
    CvSubmission.countDocuments(),
    CvSubmission.countDocuments({ status: 'completed' }),
    import('../models/JobPost.js').then(({ JobPost }) => JobPost.countDocuments({ active: true })),
  ]);
  return res.json({
    candidate,
    submissions: submissions.map((submission) => ({
      id: submission.submissionId,
      targetRole: submission.targetRole,
      status: submission.status,
      result: submission.result,
      error: submission.status === 'failed' ? submission.error : undefined,
      createdAt: submission.createdAt?.toISOString() ?? '',
      processedAt: submission.processedAt?.toISOString(),
    })),
    pagination: { page: currentPage, limit: candidatePageSize, total: totalCandidateSubmissions, totalPages },
    platform: { totalSubmissions, completedSubmissions, activeJobs },
  });
};

export const deleteCandidateSubmission = async (req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Candidate data is temporarily unavailable.' });
  const submissionId = req.params.submissionId;
  if (!submissionId || submissionId.length > 128) return res.status(400).json({ message: 'A valid application ID is required.' });

  const candidate = res.locals.candidate as { id: string };
  const deleted = await CvSubmission.findOneAndDelete({ submissionId, candidateId: candidate.id }).select('submissionId').lean();
  if (!deleted) return res.status(404).json({ message: 'Application not found in your account.' });
  return res.json({ message: 'Application deleted.' });
};