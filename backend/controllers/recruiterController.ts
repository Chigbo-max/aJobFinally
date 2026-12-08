import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { isValidObjectId } from 'mongoose';
import { isDatabaseConnected } from '../database.js';
import { CvSubmission } from '../models/CvSubmission.js';
import { Recruiter } from '../models/Recruiter.js';
import { RecruiterInvite } from '../models/RecruiterInvite.js';
import { sendRecruiterInvite } from '../services/mailer.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
})[character]!);

export const listRecruiters = async (_req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Recruiter management is temporarily unavailable.' });

  const now = new Date();
  const [recruiters, invitations] = await Promise.all([
    Recruiter.find().select('fullName email createdAt').sort({ createdAt: -1 }).lean(),
    RecruiterInvite.find({ acceptedAt: { $exists: false }, expiresAt: { $gt: now } })
      .select('fullName email expiresAt createdAt').sort({ createdAt: -1 }).lean(),
  ]);
  return res.json({
    recruiters: recruiters.map(({ _id, fullName, email, createdAt }) => ({ id: String(_id), fullName, email, createdAt })),
    invitations,
  });
};

export const createRecruiterInvite = async (req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Recruiter management is temporarily unavailable.' });

  const { fullName, email } = req.body as Record<string, unknown>;
  if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 120) {
    return res.status(400).json({ message: 'Enter the recruiter’s name (2 to 120 characters).' });
  }
  if (typeof email !== 'string' || email.length > 254 || !emailPattern.test(email.trim())) {
    return res.status(400).json({ message: 'Enter a valid recruiter email address.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (await Recruiter.exists({ email: normalizedEmail })) {
    return res.status(409).json({ message: 'A recruiter account already exists for this email.' });
  }

  const publicAppUrl = (process.env.APP_PUBLIC_URL || 'http://localhost:5173').replace(/\/$/, '');
  let publicUrl: URL;
  try {
    publicUrl = new URL(publicAppUrl);
  } catch {
    return res.status(500).json({ message: 'The public application URL is misconfigured.' });
  }
  if (publicUrl.protocol !== 'https:' && publicUrl.hostname !== 'localhost' && publicUrl.hostname !== '127.0.0.1') {
    return res.status(500).json({ message: 'The public application URL must use HTTPS.' });
  }

  const inviteToken = randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(inviteToken).digest('hex');
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await RecruiterInvite.deleteMany({ email: normalizedEmail, acceptedAt: { $exists: false } });
  await RecruiterInvite.create({
    email: normalizedEmail,
    fullName: fullName.trim(),
    tokenHash,
    expiresAt,
  });

  const inviteUrl = `${publicUrl.origin}/recruiter/register?token=${encodeURIComponent(inviteToken)}`;
  try {
    await sendRecruiterInvite({ to: normalizedEmail, fullName: fullName.trim(), inviteUrl, expiresAt });
  } catch (mailError) {
    await RecruiterInvite.deleteOne({ tokenHash });
    console.error('Recruiter invitation email could not be sent:', mailError instanceof Error ? mailError.message : 'Unknown mail error');
    return res.status(502).json({ message: 'The invitation could not be emailed. Check the email service configuration and try again.' });
  }

  return res.status(201).json({
    message: `Invitation sent to ${normalizedEmail}.`,
    invitation: { email: normalizedEmail, fullName: fullName.trim(), expiresAt },
  });
};

export const deleteRecruiter = async (req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Recruiter management is temporarily unavailable.' });
  if (!isValidObjectId(req.params.recruiterId)) return res.status(400).json({ message: 'A valid recruiter ID is required.' });
  const deleted = await Recruiter.findByIdAndDelete(req.params.recruiterId);
  if (!deleted) return res.status(404).json({ message: 'Recruiter account not found.' });
  return res.json({ message: 'Recruiter account removed.' });
};

export const getVerdictApplicant = async (req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Applicant records are temporarily unavailable.' });
  const submissionId = req.params.submissionId;
  if (!submissionId || submissionId.length > 128) return res.status(400).json({ message: 'A valid submission ID is required.' });

  const submission = await CvSubmission.findOne({ submissionId }).select('submissionId fullName email').lean();
  if (!submission) return res.status(404).json({ message: 'Applicant not found for this submission link.' });
  return res.json({ applicant: { id: submission.submissionId, name: submission.fullName, email: submission.email } });
};

export const submitRecruiterVerdict = async (req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Verdict submission is temporarily unavailable.' });

  const { submissionId, score, interviewStatus, hiringVerdict, decisionConfirmed } = req.body as Record<string, unknown>;
  if (typeof submissionId !== 'string' || !submissionId.trim() || submissionId.length > 128) {
    return res.status(400).json({ message: 'A valid submission ID is required.' });
  }
  if (interviewStatus !== 'Completed' && interviewStatus !== 'No show') {
    return res.status(400).json({ message: 'Select a valid interview status.' });
  }
  if (hiringVerdict !== 'Hire' && hiringVerdict !== 'Reject' && hiringVerdict !== 'Hold') {
    return res.status(400).json({ message: 'Select a valid hiring verdict.' });
  }
  if (decisionConfirmed !== true) return res.status(400).json({ message: 'Confirm that the decision is final before submitting.' });
  if (score !== undefined && (typeof score !== 'string' || score.length > 80)) {
    return res.status(400).json({ message: 'The applicant score is invalid.' });
  }

  const submission = await CvSubmission.findOne({ submissionId: submissionId.trim() }).select('submissionId fullName email').lean();
  if (!submission) return res.status(404).json({ message: 'Applicant not found for this submission link.' });

  const configuredUrl = process.env.N8N_VERDICT_WEBHOOK_URL?.trim();
  if (!configuredUrl) return res.status(503).json({ message: 'Verdict submission is not configured.' });
  const webhookToken = process.env.N8N_VERDICT_WEBHOOK_AUTH_TOKEN?.trim();
  if (!webhookToken) return res.status(503).json({ message: 'Verdict webhook authentication is not configured.' });

  let destination: URL;
  try {
    destination = new URL(configuredUrl);
  } catch {
    return res.status(500).json({ message: 'The verdict webhook is misconfigured.' });
  }
  if (destination.protocol !== 'https:' && destination.hostname !== 'localhost' && destination.hostname !== '127.0.0.1') {
    return res.status(500).json({ message: 'The verdict webhook must use HTTPS.' });
  }

  const recruiter = res.locals.recruiter as { email: string; fullName: string };
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    authorization: `Bearer ${webhookToken}`,
  };

  const abortController = new AbortController();
  const timeout = setTimeout(() => abortController.abort(), 15000);
  try {
    const response = await fetch(destination, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: submission.fullName,
        email: submission.email,
        id: submission.submissionId,
        ...(typeof score === 'string' && score.trim() ? { score: score.trim() } : {}),
        interviewStatus,
        hiringVerdict,
        decisionConfirmed,
        reviewedBy: { name: recruiter.fullName, email: recruiter.email },
      }),
      signal: abortController.signal,
      redirect: 'error',
    });
    if (!response.ok) {
      console.error(`Verdict webhook returned HTTP ${response.status}`);
      return res.status(502).json({ message: 'The verdict could not be delivered. Please try again.' });
    }
    return res.json({ message: 'Verdict submitted successfully.' });
  } catch (error) {
    console.error('Verdict webhook request failed:', error instanceof Error ? error.name : 'Unknown error');
    return res.status(abortController.signal.aborted ? 504 : 502).json({
      message: abortController.signal.aborted
        ? 'The verdict service did not respond in time. Please try again.'
        : 'The verdict service could not be reached. Please try again.',
    });
  } finally {
    clearTimeout(timeout);
  }
};
