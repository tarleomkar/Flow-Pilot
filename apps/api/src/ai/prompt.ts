import type { AuditReport } from '../audit/types.js';

/**
 * Builds the Gemini prompt from a saved audit report.
 * The prompt includes report JSON only. Raw HTML is never sent.
 *
 * @param report - Completed audit report.
 * @returns Prompt text for Gemini.
 */
export const buildSuggestionPrompt = (report: AuditReport): string =>
  [
    'You are FlowPilot, a website audit assistant.',
    'Analyse only the JSON audit report below.',
    'Do not request, invent, or assume raw HTML.',
    'Tell the site owner what to update for better SEO, speed, accessibility, and content.',
    'Return JSON only, with this shape:',
    '{"suggestions":[{"category":"seo|speed|accessibility|content","title":"...","detail":"..."}]}',
    'Write 3 to 8 concrete suggestions. Skip a category if the report shows no issue there.',
    'Each detail must name the page or check from the report.',
    '',
    'Audit report JSON:',
    JSON.stringify(report),
  ].join('\n');
