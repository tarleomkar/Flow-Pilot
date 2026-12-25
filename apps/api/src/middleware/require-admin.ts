import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/app-error.js';
import type { AuthenticatedRequest } from '../types/auth.js';

/**
 * Requires the authenticated user to have the admin role.
 */
export const requireAdmin = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const user = (req as AuthenticatedRequest).user;

  if (!user || user.role !== 'admin') {
    next(new AppError('Admin access required', 403));
    return;
  }

  next();
};
