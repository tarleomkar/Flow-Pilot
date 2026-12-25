import type { NextFunction, Request, Response } from 'express';
import { ACCESS_COOKIE } from '../utils/cookies.js';
import { AppError } from '../utils/app-error.js';
import { verifyAccessToken } from '../utils/tokens.js';
import type { AuthenticatedRequest } from '../types/auth.js';

/**
 * Requires a valid access token cookie or Bearer header.
 */
export const requireAuth = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const header = req.headers.authorization;
  const bearer = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  const token = req.cookies?.[ACCESS_COOKIE] ?? bearer;

  if (!token) {
    next(new AppError('Authentication required', 401));
    return;
  }

  try {
    (req as AuthenticatedRequest).user = verifyAccessToken(token);
    next();
  } catch {
    next(new AppError('Invalid or expired access token', 401));
  }
};
