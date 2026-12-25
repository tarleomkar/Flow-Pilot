import { z } from 'zod';

/**
 * Add-website request body.
 */
export const createWebsiteSchema = z.object({
  url: z.string().trim().min(1).max(2048),
});

/**
 * Update website schedule body.
 */
export const updateScheduleSchema = z.object({
  intervalMinutes: z.number().int().positive(),
});

export type CreateWebsiteInput = z.infer<typeof createWebsiteSchema>;
export type UpdateScheduleInput = z.infer<typeof updateScheduleSchema>;
