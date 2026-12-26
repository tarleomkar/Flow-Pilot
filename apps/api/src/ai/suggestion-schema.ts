import { z } from 'zod';

/**
 * Suggestion categories required by the assessment.
 */
export const SUGGESTION_CATEGORIES = [
  'seo',
  'speed',
  'accessibility',
  'content',
] as const;

export const suggestionCategorySchema = z.enum(SUGGESTION_CATEGORIES);

export type SuggestionCategory = z.infer<typeof suggestionCategorySchema>;

/**
 * One owner-facing fix generated from an audit report.
 */
export const aiSuggestionSchema = z.object({
  category: suggestionCategorySchema,
  title: z.string().trim().min(1).max(160),
  detail: z.string().trim().min(1).max(800),
});

export type AiSuggestion = z.infer<typeof aiSuggestionSchema>;

/**
 * Gemini JSON payload for audit suggestions.
 */
export const geminiSuggestionResponseSchema = z.object({
  suggestions: z.array(aiSuggestionSchema).max(12),
});

export type GeminiSuggestionResponse = z.infer<
  typeof geminiSuggestionResponseSchema
>;
