import type { AuditReport } from '../audit/types.js';
import { env } from '../config/env.js';
import { buildSuggestionPrompt } from './prompt.js';
import {
  geminiSuggestionResponseSchema,
  type AiSuggestion,
} from './suggestion-schema.js';

const GEMINI_TIMEOUT_MS = 20_000;

/**
 * Result of one Gemini suggestion request.
 */
export type GeminiSuggestionResult = {
  readonly suggestions: AiSuggestion[];
  readonly error: string | null;
};

type GeminiGenerateResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
};

/**
 * Reads the text payload from a Gemini generateContent response.
 *
 * @param payload - Parsed Gemini response body.
 * @returns Model text, or null when missing.
 */
export const readGeminiText = (
  payload: GeminiGenerateResponse,
): string | null => payload.candidates?.[0]?.content?.parts?.[0]?.text ?? null;

/**
 * Parses Gemini JSON into validated suggestions.
 *
 * @param text - Model output.
 * @returns Suggestions from the report analysis.
 */
export const parseGeminiSuggestions = (text: string): AiSuggestion[] => {
  const parsed: unknown = JSON.parse(text);
  return geminiSuggestionResponseSchema.parse(parsed).suggestions;
};

/**
 * Asks Gemini to analyse a saved audit report.
 * Failures return an empty list and an error message. They never throw.
 *
 * @param report - Completed audit report. HTML is not included.
 * @returns Suggestions or a recoverable error.
 */
export const generateReportSuggestions = async (
  report: AuditReport,
): Promise<GeminiSuggestionResult> => {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      suggestions: [],
      error: 'GEMINI_API_KEY is not configured',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: buildSuggestionPrompt(report) }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      return {
        suggestions: [],
        error: `Gemini request failed with status ${response.status}`,
      };
    }

    const payload = (await response.json()) as GeminiGenerateResponse;
    const text = readGeminiText(payload);
    if (!text) {
      return {
        suggestions: [],
        error: 'Gemini returned an empty response',
      };
    }

    return {
      suggestions: parseGeminiSuggestions(text),
      error: null,
    };
  } catch (error) {
    const message =
      error instanceof Error && error.name === 'AbortError'
        ? 'Gemini request timed out'
        : 'Gemini request failed';
    return { suggestions: [], error: message };
  } finally {
    clearTimeout(timeout);
  }
};
