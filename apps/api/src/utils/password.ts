import bcrypt from 'bcrypt';

const BCRYPT_ROUNDS = 12;

/**
 * Hashes a plaintext password with bcrypt.
 *
 * @param password - Plaintext password.
 * @returns Bcrypt hash.
 */
export const hashPassword = async (password: string): Promise<string> => {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
};

/**
 * Compares a plaintext password with a stored bcrypt hash.
 *
 * @param password - Plaintext password.
 * @param passwordHash - Stored hash.
 * @returns Whether the password matches.
 */
export const verifyPassword = async (
  password: string,
  passwordHash: string,
): Promise<boolean> => {
  return bcrypt.compare(password, passwordHash);
};
