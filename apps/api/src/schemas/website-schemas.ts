import { z } from 'zod';

/**
 * Add-website request body.
 */
export const createWebsiteSchema = z.object({
  url: z.string().trim().min(1).max(2048),
  intervalMinutes: z.number().int().positive().optional(),
});

/**
 * Update website schedule body.
 */
export const updateScheduleSchema = z.object({
  intervalMinutes: z.number().int().positive(),
});

/**
 * Edit website URL and/or schedule.
 */
export const updateWebsiteSchema = z
  .object({
    url: z.string().trim().min(1).max(2048).optional(),
    intervalMinutes: z.number().int().positive().optional(),
  })
  .refine(
    (value) => value.url !== undefined || value.intervalMinutes !== undefined,
    { message: 'Provide a URL or schedule to update' },
  );

/**
 * Pause or resume a website.
 */
export const updateWebsiteStatusSchema = z.object({
  status: z.enum(['active', 'paused']),
});

export type CreateWebsiteInput = z.infer<typeof createWebsiteSchema>;
export type UpdateScheduleInput = z.infer<typeof updateScheduleSchema>;
export type UpdateWebsiteInput = z.infer<typeof updateWebsiteSchema>;
export type UpdateWebsiteStatusInput = z.infer<typeof updateWebsiteStatusSchema>;
