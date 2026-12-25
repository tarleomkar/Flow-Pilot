import { z } from 'zod';

/**
 * Add-website request body.
 */
export const createWebsiteSchema = z.object({
  url: z.string().trim().min(1).max(2048),
});

export type CreateWebsiteInput = z.infer<typeof createWebsiteSchema>;
