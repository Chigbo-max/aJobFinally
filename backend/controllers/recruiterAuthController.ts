import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { isDatabaseConnected } from '../database.js';
import { Recruiter } from '../models/Recruiter.js';
import { RecruiterInvite } from '../models/RecruiterInvite.js';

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

export const acceptRecruiterInvite = async (req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Recruiter accounts are temporarily unavailable.' });
  const { inviteToken, password } = req.body as Record<string, unknown>;
  if (typeof inviteToken !== 'string' || inviteToken.length < 32 || inviteToken.length > 200) {
    return res.status(400).json({ message: 'A valid recruiter invitation is required.' });
  }
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    return res.status(400).json({ message: 'Password must be between 10 and 128 characters.' });
  }

  const invite = await RecruiterInvite.findOne({
    tokenHash: hash(inviteToken),
    acceptedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  });
  if (!invite) return res.status(400).json({ message: 'This recruiter invitation is invalid or has expired. Ask an admin to send a new one.' });
  if (await Recruiter.exists({ email: invite.email })) return res.status(409).json({ message: 'A recruiter account already exists for this email.' });

  const acceptedAt = new Date();
  const claimedInvite = await RecruiterInvite.findOneAndUpdate({
    _id: invite._id,
    acceptedAt: { $exists: false },
    expiresAt: { $gt: acceptedAt },
  }, {
    $set: { acceptedAt },
  }, { new: true });
  if (!claimedInvite) return res.status(400).json({ message: 'This recruiter invitation has already been used or has expired.' });

  try {
    await Recruiter.create({
      fullName: claimedInvite.fullName,
      email: claimedInvite.email,
      passwordHash: makePasswordHash(password),
    });
  } catch (error) {
    await RecruiterInvite.updateOne({ _id: claimedInvite._id, acceptedAt }, { $unset: { acceptedAt: 1 } });
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      return res.status(409).json({ message: 'A recruiter account already exists for this email.' });
    }
    throw error;
  }

  return res.status(201).json({ message: 'Recruiter account created. Sign in to continue.' });
};

export const loginRecruiter = async (req: Request, res: Response) => {
  if (!isDatabaseConnected()) return res.status(503).json({ message: 'Recruiter sign-in is temporarily unavailable.' });
  const { email, password } = req.body as Record<string, unknown>;
  if (typeof email !== 'string' || !emailPattern.test(email.trim()) || typeof password !== 'string' || password.length > 128) {
    return res.status(400).json({ message: 'Enter a valid email address and password.' });
  }

  const recruiter = await Recruiter.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash').exec();
  if (!recruiter || !checkPassword(password, recruiter.passwordHash)) {
    return res.status(401).json({ message: 'Email or password is incorrect.' });
  }

  const session = newSession();
  recruiter.sessionTokenHash = session.tokenHash;
  recruiter.sessionExpiresAt = session.expiresAt;
  await recruiter.save();
  return res.json({
    token: session.token,
    expiresAt: session.expiresAt,
    recruiter: { id: String(recruiter._id), fullName: recruiter.fullName, email: recruiter.email },
  });
};

export const logoutRecruiter = async (_req: Request, res: Response) => {
  const recruiterId = res.locals.recruiterId as string;
  await Recruiter.updateOne({ _id: recruiterId }, { $unset: { sessionTokenHash: 1, sessionExpiresAt: 1 } });
  return res.json({ message: 'Signed out.' });
};
