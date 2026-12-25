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
 * Audit run returned by the API.
 */
export type AuditRunView = {
  id: string;
  websiteId: string;
  status: 'running' | 'completed' | 'failed';
  failureReason: string | null;
  report: AuditReport | null;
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
 * Validates and adds a website, then runs the first audit.
 */
export const createWebsite = async (url: string): Promise<WebsiteView> => {
  const data = await apiFetch<{ website: WebsiteView }>('/websites', {
    method: 'POST',
    body: JSON.stringify({ url }),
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
 * Runs a new audit for a website.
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
 * Loads one audit run, including the JSON report.
 */
export const fetchAudit = async (auditId: string): Promise<AuditRunView> => {
  const data = await apiFetch<{ audit: AuditRunView }>(`/audits/${auditId}`);
  return data.audit;
};
