import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';

export const requireAdmin: RequestHandler = (req, res, next) => {
  const authorization = req.header('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
  const adminToken = process.env.ADMIN_TOKEN;
  if (!adminToken) return res.status(503).json({ message: 'Admin authentication is not configured.' });
  if (!token) return res.status(401).json({ message: 'Authentication required' });
  const expected = Buffer.from(adminToken);
  const supplied = Buffer.from(token);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    return res.status(403).json({ message: 'Admin access required' });
  }
  return next();
};
