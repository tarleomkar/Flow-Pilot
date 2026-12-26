import { env } from '../config/env.js';
import { PasswordResetToken } from '../models/password-reset-token.js';
import { RefreshToken } from '../models/refresh-token.js';
import { User, type UserDocument, type UserRole } from '../models/user.js';
import type { PlanId } from '../billing/plans.js';
import {
  readSubscriptionStatus,
  readUserPlan,
  type SubscriptionStatus,
} from './plan-limit-service.js';
import type {
  CredentialsInput,
  ForgotPasswordInput,
  ResetPasswordInput,
} from '../schemas/auth-schemas.js';
import { AppError } from '../utils/app-error.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { createOpaqueToken, hashToken } from '../utils/token-hash.js';
import {
  REFRESH_TOKEN_TTL_MS,
  RESET_TOKEN_TTL_MS,
  signAccessToken,
} from '../utils/tokens.js';
import { sendPasswordResetEmail } from './email-service.js';

/**
 * Public user shape returned to the client.
 */
export type PublicUser = {
  id: string;
  email: string;
  role: UserRole;
  isDisabled: boolean;
  plan: PlanId;
  subscriptionStatus: SubscriptionStatus;
};

/**
 * Auth result containing the public user and raw tokens.
 */
export type AuthSession = {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
};

const toPublicUser = (user: UserDocument): PublicUser => ({
  id: user._id.toString(),
  email: user.email,
  role: user.role,
  isDisabled: user.isDisabled,
  plan: readUserPlan(user),
  subscriptionStatus: readSubscriptionStatus(user),
});

const issueSession = async (user: UserDocument): Promise<AuthSession> => {
  const refreshToken = createOpaqueToken();
  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  });

  return {
    user: toPublicUser(user),
    accessToken: signAccessToken({
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    }),
    refreshToken,
  };
};

/**
 * Creates a user account and starts a session.
 *
 * @param input - Email and password.
 * @returns Session tokens and public user.
 */
export const signup = async (input: CredentialsInput): Promise<AuthSession> => {
  const existing = await User.findOne({ email: input.email });
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const user = await User.create({
    email: input.email,
    passwordHash: await hashPassword(input.password),
    role: 'user',
  });

  return issueSession(user);
};

/**
 * Authenticates a user and starts a session.
 *
 * @param input - Email and password.
 * @returns Session tokens and public user.
 */
export const login = async (input: CredentialsInput): Promise<AuthSession> => {
  const user = await User.findOne({ email: input.email });
  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new AppError('Invalid email or password', 401);
  }

  if (user.isDisabled) {
    throw new AppError('This account has been disabled', 403);
  }

  return issueSession(user);
};

/**
 * Rotates a refresh token and issues a new access token.
 *
 * @param refreshToken - Raw refresh token from the cookie.
 * @returns New session tokens and public user.
 */
export const refreshSession = async (
  refreshToken: string | undefined,
): Promise<AuthSession> => {
  if (!refreshToken) {
    throw new AppError('Refresh token is required', 401);
  }

  const tokenHash = hashToken(refreshToken);
  const stored = await RefreshToken.findOne({ tokenHash });

  if (!stored) {
    throw new AppError('Invalid refresh token', 401);
  }

  if (stored.revokedAt) {
    await RefreshToken.updateMany(
      { userId: stored.userId, revokedAt: null },
      { revokedAt: new Date() },
    );
    throw new AppError('Refresh token reuse detected', 401);
  }

  if (stored.expiresAt.getTime() <= Date.now()) {
    stored.revokedAt = new Date();
    await stored.save();
    throw new AppError('Refresh token expired', 401);
  }

  const user = await User.findById(stored.userId);
  if (!user || user.isDisabled) {
    stored.revokedAt = new Date();
    await stored.save();
    throw new AppError('This account has been disabled', 403);
  }

  const nextRefreshToken = createOpaqueToken();
  const nextHash = hashToken(nextRefreshToken);

  stored.revokedAt = new Date();
  stored.replacedByHash = nextHash;
  await stored.save();

  await RefreshToken.create({
    userId: user._id,
    tokenHash: nextHash,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  });

  return {
    user: toPublicUser(user),
    accessToken: signAccessToken({
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    }),
    refreshToken: nextRefreshToken,
  };
};

/**
 * Revokes the current refresh token.
 *
 * @param refreshToken - Raw refresh token from the cookie.
 */
export const logout = async (
  refreshToken: string | undefined,
): Promise<void> => {
  if (!refreshToken) {
    return;
  }

  await RefreshToken.updateOne(
    { tokenHash: hashToken(refreshToken), revokedAt: null },
    { revokedAt: new Date() },
  );
};

/**
 * Starts a password reset. Always succeeds from the caller's point of view.
 *
 * @param input - Account email.
 * @returns Reset URL when the account exists, otherwise null.
 */
export const forgotPassword = async (
  input: ForgotPasswordInput,
): Promise<string | null> => {
  const user = await User.findOne({ email: input.email });
  if (!user || user.isDisabled) {
    return null;
  }

  await PasswordResetToken.updateMany(
    { userId: user._id, usedAt: null },
    { usedAt: new Date() },
  );

  const token = createOpaqueToken();
  await PasswordResetToken.create({
    userId: user._id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
  });

  const resetUrl = `${env.CLIENT_ORIGIN}/reset-password?token=${token}`;
  await sendPasswordResetEmail(user.email, resetUrl);
  return resetUrl;
};

/**
 * Consumes a reset token and sets a new password.
 *
 * @param input - Reset token and new password.
 */
export const resetPassword = async (
  input: ResetPasswordInput,
): Promise<void> => {
  const stored = await PasswordResetToken.findOne({
    tokenHash: hashToken(input.token),
  });

  if (!stored || stored.usedAt || stored.expiresAt.getTime() <= Date.now()) {
    throw new AppError('Reset token is invalid or expired', 400);
  }

  const user = await User.findById(stored.userId);
  if (!user || user.isDisabled) {
    throw new AppError('Reset token is invalid or expired', 400);
  }

  user.passwordHash = await hashPassword(input.password);
  await user.save();

  stored.usedAt = new Date();
  await stored.save();

  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { revokedAt: new Date() },
  );
};

/**
 * Loads the current user from an access-token subject.
 *
 * @param userId - User id from the JWT.
 * @returns Public user.
 */
export const getCurrentUser = async (userId: string): Promise<PublicUser> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (user.isDisabled) {
    throw new AppError('This account has been disabled', 403);
  }

  return toPublicUser(user);
};
