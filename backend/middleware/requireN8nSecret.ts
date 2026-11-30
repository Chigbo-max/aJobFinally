import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';

export const requireN8nSecret: RequestHandler = (req, res, next) => {
  const configuredSecret = process.env.N8N_CALLBACK_SECRET;
  const suppliedSecret = req.header('x-n8n-callback-secret');

  if (!configuredSecret) return res.status(503).json({ message: 'n8n callback authentication is not configured.' });
  if (!suppliedSecret) return res.status(401).json({ message: 'Callback authentication required.' });

  const expected = Buffer.from(configuredSecret);
  const supplied = Buffer.from(suppliedSecret);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    return res.status(401).json({ message: 'Invalid callback credentials.' });
  }
  return next();
};