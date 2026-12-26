import { apiFetch } from '@/lib/auth-api';

/**
 * One finding from a website audit.
 */
export type AuditIssue = {
  code: string;
  severity: 'error' | 'warning' | 'info';
  page: string;
  message: string;
};

/**
 * Structured audit report stored by the API.
 */
export type AuditReport = {
  url: string;
  crawledPages: string[];
  overallScore: number;
  categories: {
    https: number;
    availability: number;
    performance: number;
    seo: number;
    accessibility: number;
    crawlability: number;
    structuredData: number;
  };
  issues: AuditIssue[];
  pagespeed: {
    source: 'mock';
    lcpMs: null;
    cls: null;
    inpMs: null;
  };
  checks: {
    https: boolean;
    homepageStatus: number;
    responseTimeMs: number;
    pageSizeBytes: number;
    robotsTxt: boolean;
    sitemapXml: boolean;
    structuredData: boolean;
    sampledLinks: number;
    brokenLinks: number;
  };
};

/**
 * One AI suggestion generated from an audit report.
 */
export type AiSuggestion = {
  category: 'seo' | 'speed' | 'accessibility' | 'content';
  title: string;
  detail: string;
};

/**
 * Audit run returned by the API.
 */
export type AuditRunView = {
  id: string;
  websiteId: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  trigger: 'initial' | 'manual' | 'scheduled';
  attempts: number;
  failureReason: string | null;
  report: AuditReport | null;
  suggestions: AiSuggestion[] | null;
  suggestionError: string | null;
  startedAt: string;
  finishedAt: string | null;
};

/**
 * Website row returned by the API.
 */
export type WebsiteView = {
  id: string;
  url: string;
  hostname: string;
  status: 'active' | 'paused';
  scheduleMinutes: number;
  nextRunAt: string | null;
  createdAt: string;
  latestAudit: AuditRunView | null;
};

/**
 * Lists the signed-in user's websites.
 */
export const fetchWebsites = async (): Promise<WebsiteView[]> => {
  const data = await apiFetch<{ websites: WebsiteView[] }>('/websites');
  return data.websites;
};

/**
 * Validates and adds a website, then queues the first audit.
 */
export const createWebsite = async (
  url: string,
  intervalMinutes?: number,
): Promise<WebsiteView> => {
  const data = await apiFetch<{ website: WebsiteView }>('/websites', {
    method: 'POST',
    body: JSON.stringify({ url, intervalMinutes }),
  });
  return data.website;
};

/**
 * Loads one website owned by the signed-in user.
 */
export const fetchWebsite = async (websiteId: string): Promise<WebsiteView> => {
  const data = await apiFetch<{ website: WebsiteView }>(
    `/websites/${websiteId}`,
  );
  return data.website;
};

/**
 * Queues a new audit for a website. The worker runs the crawl.
 */
export const startWebsiteAudit = async (
  websiteId: string,
): Promise<AuditRunView> => {
  const data = await apiFetch<{ audit: AuditRunView }>(
    `/websites/${websiteId}/audits`,
    { method: 'POST' },
  );
  return data.audit;
};

/**
 * Lists audit history for a website, newest first.
 */
export const fetchWebsiteAudits = async (
  websiteId: string,
): Promise<AuditRunView[]> => {
  const data = await apiFetch<{ audits: AuditRunView[] }>(
    `/websites/${websiteId}/audits`,
  );
  return data.audits;
};

/**
 * Edits a website URL and/or schedule.
 */
export const updateWebsite = async (
  websiteId: string,
  input: { url?: string; intervalMinutes?: number },
): Promise<WebsiteView> => {
  const data = await apiFetch<{ website: WebsiteView }>(
    `/websites/${websiteId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  );
  return data.website;
};

/**
 * Deletes a website and its audit history.
 */
export const deleteWebsite = async (websiteId: string): Promise<void> => {
  await apiFetch<void>(`/websites/${websiteId}`, { method: 'DELETE' });
};

/**
 * Pauses or resumes a website.
 */
export const updateWebsiteStatus = async (
  websiteId: string,
  status: 'active' | 'paused',
): Promise<WebsiteView> => {
  const data = await apiFetch<{ website: WebsiteView }>(
    `/websites/${websiteId}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
  );
  return data.website;
};

/**
 * Updates the website crawl schedule.
 */
export const updateWebsiteSchedule = async (
  websiteId: string,
  intervalMinutes: number,
): Promise<WebsiteView> => {
  const data = await apiFetch<{ website: WebsiteView }>(
    `/websites/${websiteId}/schedule`,
    {
      method: 'PATCH',
      body: JSON.stringify({ intervalMinutes }),
    },
  );
  return data.website;
};

/**
 * Loads one audit run, including the JSON report.
 */
export const fetchAudit = async (auditId: string): Promise<AuditRunView> => {
  const data = await apiFetch<{ audit: AuditRunView }>(`/audits/${auditId}`);
  return data.audit;
};
