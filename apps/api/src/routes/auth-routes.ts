import { Router } from 'express';
import { requireAuth } from '../middleware/require-auth.js';
import {
  credentialsSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../schemas/auth-schemas.js';
import {
  forgotPassword,
  getCurrentUser,
  login,
  logout,
  refreshSession,
  resetPassword,
  signup,
} from '../services/auth-service.js';
import { env } from '../config/env.js';
import type { AuthenticatedRequest } from '../types/auth.js';
import {
  clearAuthCookies,
  REFRESH_COOKIE,
  setAuthCookies,
} from '../utils/cookies.js';

/**
 * Authentication routes. Mounted at `/auth`.
 */
export const authRouter = Router();

authRouter.post('/signup', async (req, res, next) => {
  try {
    const input = credentialsSchema.parse(req.body);
    const session = await signup(input);
    setAuthCookies(res, session.accessToken, session.refreshToken);
    res.status(201).json({ user: session.user });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const input = credentialsSchema.parse(req.body);
    const session = await login(input);
    setAuthCookies(res, session.accessToken, session.refreshToken);
    res.json({ user: session.user });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const session = await refreshSession(req.cookies?.[REFRESH_COOKIE]);
    setAuthCookies(res, session.accessToken, session.refreshToken);
    res.json({ user: session.user });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    await logout(req.cookies?.[REFRESH_COOKIE]);
    clearAuthCookies(res);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

authRouter.post('/forgot-password', async (req, res, next) => {
  try {
    const input = forgotPasswordSchema.parse(req.body);
    const resetUrl = await forgotPassword(input);
    res.json({
      message: 'If that email exists, a reset link was sent.',
      ...(env.NODE_ENV !== 'production' && resetUrl ? { resetUrl } : {}),
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/reset-password', async (req, res, next) => {
  try {
    const input = resetPasswordSchema.parse(req.body);
    await resetPassword(input);
    res.json({ message: 'Password updated. You can log in now.' });
  } catch (error) {
    next(error);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await getCurrentUser(
      (req as unknown as AuthenticatedRequest).user.sub,
    );
    res.json({ user });
  } catch (error) {
    next(error);
  }
});
