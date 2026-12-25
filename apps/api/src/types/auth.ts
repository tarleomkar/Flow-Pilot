import type { Request } from 'express';
import type { AccessTokenPayload } from '../utils/tokens.js';

/**
 * Express request after `requireAuth` has attached the access-token payload.
 */
export type AuthenticatedRequest = Request & {
  user: AccessTokenPayload;
};
