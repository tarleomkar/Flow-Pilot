import type { AuditReport } from '../audit/types.js';
import { generateReportSuggestions } from '../ai/gemini-client.js';
import type { AiSuggestion } from '../ai/suggestion-schema.js';
import { getPlan } from '../billing/plans.js';
import type { AuditRunDocument } from '../models/audit-run.js';
import { getUserPlanContext } from './plan-limit-service.js';

/**
 * Generates and stores suggestions for a completed report when the plan allows AI.
 * Gemini failures never change the audit status.
 *
 * @param run - Audit run that already has a saved report.
 * @param userId - Website owner id.
 */
export const attachAuditSuggestions = async (
  run: AuditRunDocument,
  userId: string,
): Promise<void> => {
  const report = run.report as AuditReport | null;
  if (!report) {
    run.suggestions = null;
    run.suggestionError = null;
    return;
  }

  const { effectivePlanId } = await getUserPlanContext(userId);
  if (!getPlan(effectivePlanId).aiSuggestions) {
    run.suggestions = null;
    run.suggestionError = null;
    return;
  }

  const result = await generateReportSuggestions(report);
  run.suggestions = result.suggestions;
  run.suggestionError = result.error;
};

/**
 * Reads stored suggestions from an audit run.
 *
 * @param value - Mixed mongoose field.
 * @returns Suggestion list or null.
 */
export const readStoredSuggestions = (
  value: unknown,
): AiSuggestion[] | null => {
  if (!Array.isArray(value)) {
    return null;
  }
  return value as AiSuggestion[];
};
