import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { isDatabaseConnected } from '../database.js';
import { Candidate } from '../models/Candidate.js';
import { CandidateInvite } from '../models/CandidateInvite.js';
import { CvSubmission } from '../models/CvSubmission.js';
import { JobPost } from '../models/JobPost.js';
import { sendApplicationConfirmation } from '../services/mailer.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sendConfirmationInBackground = async (details: {
  to: string;
  fullName: string;
  jobTitle: string;
  submissionId: string;
  accountUrl: string;
  hasAccount: boolean;
}) => {
  let emailSent = false;
  try {
    await sendApplicationConfirmation(details);
    emailSent = true;
  } catch (mailError) {
    console.error('Application accepted but confirmation email could not be sent:', mailError instanceof Error ? mailError.message : 'Unknown mail error');
  }

  try {
    await CvSubmission.updateOne({ submissionId: details.submissionId }, {
      $set: {
        confirmationEmailStatus: emailSent ? 'sent' : 'failed',
        ...(emailSent ? { confirmationEmailSentAt: new Date() } : {}),
      },
    });
  } catch (updateError) {
    console.error('Could not update confirmation email status:', updateError instanceof Error ? updateError.message : 'Unknown database error');
  }
};

export const submitCv = async (req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'CV submissions are temporarily unavailable.' });

  const file = req.file;
  const { fullName, email, jobPostId, consent } = req.body as Record<string, unknown>;

  if (!file) return res.status(400).json({ message: 'Choose a CV file to continue.' });
  if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.length > 120) {
    return res.status(400).json({ message: 'Enter your name (up to 120 characters).' });
  }
  if (typeof email !== 'string' || email.length > 254 || !emailPattern.test(email.trim())) {
    return res.status(400).json({ message: 'Enter a valid email address.' });
  }
  if (typeof jobPostId !== 'string' || !jobPostId || jobPostId.length > 64) {
    return res.status(400).json({ message: 'Choose an available job role.' });
  }
  if (consent !== 'true') {
    return res.status(400).json({ message: 'Please agree to CV processing before submitting.' });
  }

  const webhookUrl = process.env.N8N_CV_WEBHOOK_URL;
  if (!webhookUrl) return res.status(503).json({ message: 'CV submissions are not configured yet.' });

  let destination: URL;
  try {
    destination = new URL(webhookUrl);
  } catch {
    return res.status(500).json({ message: 'The CV submission service is misconfigured.' });
  }
  if (destination.protocol !== 'https:' && destination.hostname !== 'localhost' && destination.hostname !== '127.0.0.1') {
    return res.status(500).json({ message: 'The CV submission service must use HTTPS.' });
  }

  const jobPost = await JobPost.findOne({ _id: jobPostId, active: true }).lean();
  if (!jobPost) return res.status(400).json({ message: 'That job is no longer available. Please choose another role.' });
  const selectedJobId = String(jobPost._id);

  const submissionId = randomUUID();
  const normalizedEmail = email.trim().toLowerCase();
  const existingCandidate = await Candidate.exists({ email: normalizedEmail });
  const publicAppUrl = (process.env.APP_PUBLIC_URL || 'http://localhost:5173').replace(/\/$/, '');
  let accountUrl = `${publicAppUrl}/candidate/login`;
  if (!existingCandidate) {
    const inviteToken = randomBytes(32).toString('base64url');
    await CandidateInvite.create({
      email: normalizedEmail,
      fullName: fullName.trim(),
      tokenHash: createHash('sha256').update(inviteToken).digest('hex'),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
    accountUrl = `${publicAppUrl}/candidate/register?token=${encodeURIComponent(inviteToken)}`;
  }
  const callbackUrl = process.env.N8N_CALLBACK_URL;
  const submission = await CvSubmission.create({
    submissionId,
    fullName: fullName.trim(),
    email: normalizedEmail,
    targetRole: jobPost.title,
    jobPostId: selectedJobId,
    ...(existingCandidate ? { candidateId: String(existingCandidate._id) } : {}),
    cv: { originalName: file.originalname, mimeType: file.mimetype, size: file.size },
    consentAt: new Date(),
    status: 'queued',
  });

  const payload = new FormData();
  payload.set('submissionId', submissionId);
  if (callbackUrl) payload.set('callbackUrl', callbackUrl);
  payload.set('fullName', fullName.trim());
  payload.set('email', email.trim());
  payload.set('jobPostId', selectedJobId);
  payload.set('targetRole', jobPost.title);
  payload.set('jobPost', JSON.stringify({
    title: jobPost.title,
    company: jobPost.company,
    description: jobPost.description,
    location: jobPost.location,
    employmentType: jobPost.employmentType,
  }));
  payload.set('consent', 'true');
  payload.set('cv', new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }), file.originalname);

  const abortController = new AbortController();
  const timeout = setTimeout(() => abortController.abort(), 15000);
  try {
    const webhookResponse = await fetch(destination, {
      method: 'POST',
      body: payload,
      signal: abortController.signal,
      redirect: 'error',
    });
    if (!webhookResponse.ok) {
      console.error(`CV webhook returned HTTP ${webhookResponse.status}`);
      await CvSubmission.updateOne({ submissionId, status: 'queued' }, {
        $set: { status: 'failed', error: 'n8n did not accept the CV submission.', processedAt: new Date() },
      });
      return res.status(502).json({ message: 'We could not deliver your CV. Please try again.' });
    }
    await CvSubmission.updateOne({ submissionId, status: 'queued' }, { $set: { status: 'processing' } });
    void sendConfirmationInBackground({
      to: normalizedEmail,
      fullName: fullName.trim(),
      jobTitle: jobPost.title,
      submissionId,
      accountUrl,
      hasAccount: Boolean(existingCandidate),
    });
    return res.status(202).json({
      message: 'Your application was received. Your confirmation email is being sent separately.',
      submissionId,
      confirmationEmailSent: false,
      confirmationEmailStatus: 'pending',
    });
  } catch {
    await CvSubmission.updateOne({ submissionId, status: 'queued' }, {
      $set: { status: 'failed', error: 'The n8n submission request failed.', processedAt: new Date() },
    });
    const statusCode = abortController.signal.aborted ? 504 : 502;
    return res.status(statusCode).json({ message: 'The submission service did not respond. Please try again.' });
  } finally {
    clearTimeout(timeout);
  }
};