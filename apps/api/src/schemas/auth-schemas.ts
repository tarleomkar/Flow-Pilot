import { z } from 'zod';

/**
 * Shared email + password rules for signup and login.
 */
export const credentialsSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(8).max(72),
});

/**
 * Forgot-password request body.
 */
export const forgotPasswordSchema = z.object({
  email: z.email().trim().toLowerCase(),
});

/**
 * Reset-password request body.
 */
export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8).max(72),
});

export type CredentialsInput = z.infer<typeof credentialsSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
