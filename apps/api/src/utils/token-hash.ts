import { createHash, randomBytes } from 'node:crypto';

/**
 * Creates a cryptographically random opaque token.
 *
 * @returns Hex token string.
 */
export const createOpaqueToken = (): string => {
  return randomBytes(32).toString('hex');
};

/**
 * Hashes an opaque token for database storage.
 *
 * @param token - Raw token.
 * @returns SHA-256 hex digest.
 */
export const hashToken = (token: string): string => {
  return createHash('sha256').update(token).digest('hex');
};
