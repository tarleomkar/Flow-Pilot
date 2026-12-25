import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { UserRole } from '../models/user.js';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

/**
 * Payload stored in the access JWT.
 */
export type AccessTokenPayload = {
  sub: string;
  email: string;
  role: UserRole;
};

/**
 * Creates a signed access JWT.
 *
 * @param payload - User identity claims.
 * @returns Signed JWT.
 */
export const signAccessToken = (payload: AccessTokenPayload): string => {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  });
};

/**
 * Verifies an access JWT.
 *
 * @param token - Raw JWT.
 * @returns Decoded payload.
 */
export const verifyAccessToken = (token: string): AccessTokenPayload => {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
};
