'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchCurrentUser } from '@/lib/auth-api';
import { fetchSubscription, type SubscriptionView } from '@/lib/billing-api';
import {
  fetchWebsite,
  fetchWebsiteAudits,
  startWebsiteAudit,
  updateWebsiteSchedule,
  type AuditReport,
  type AuditRunView,
  type WebsiteView,
} from '@/lib/website-api';

const categoryLabels: Array<{
  key: keyof AuditReport['categories'];
  label: string;
}> = [
  { key: 'https', label: 'HTTPS' },
  { key: 'availability', label: 'Availability' },
  { key: 'performance', label: 'Performance' },
  { key: 'seo', label: 'SEO' },
  { key: 'accessibility', label: 'Accessibility' },
  { key: 'crawlability', label: 'Crawlability' },
  { key: 'structuredData', label: 'Structured data' },
];

const scheduleOptions = [
  { minutes: 15, label: 'Every 15 min' },
  { minutes: 60, label: 'Hourly' },
  { minutes: 24 * 60, label: 'Daily' },
];

const isInFlight = (audit: AuditRunView | null): boolean =>
  audit?.status === 'queued' || audit?.status === 'running';

const suggestionCategoryLabel = {
  seo: 'SEO',
  speed: 'Speed',
  accessibility: 'Accessibility',
  content: 'Content',
} as const;

/**
 * Website audit report with schedule controls and run history.
 */
export const WebsiteReport = () => {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const [website, setWebsite] = useState<WebsiteView | null>(null);
  const [history, setHistory] = useState<AuditRunView[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionView | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const current = await fetchCurrentUser();
        if (cancelled) {
          return;
        }
        if (!current) {
          router.replace('/login');
          return;
        }

        const [currentWebsite, audits, currentSubscription] = await Promise.all([
          fetchWebsite(params.id),
          fetchWebsiteAudits(params.id),
          fetchSubscription(),
        ]);
        if (!cancelled) {
          setWebsite(currentWebsite);
          setHistory(audits);
          setSubscription(currentSubscription);
          setIsLoading(false);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Unable to load website',
          );
          setIsLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [params.id, router]);

  useEffect(() => {
    if (!website || !isInFlight(website.latestAudit)) {
      return;
    }

    const timer = window.setInterval(() => {
      void Promise.all([
        fetchWebsite(website.id),
        fetchWebsiteAudits(website.id),
      ]).then(([currentWebsite, audits]) => {
        setWebsite(currentWebsite);
        setHistory(audits);
      });
    }, 2000);

    return () => {
      window.clearInterval(timer);
    };
  }, [website]);

  const handleRunAudit = async () => {
    if (!website) {
      return;
    }

    setIsRunning(true);
    setError(null);

    try {
      const audit = await startWebsiteAudit(website.id);
      setWebsite({ ...website, latestAudit: audit });
    } catch (runError) {
      setError(
        runError instanceof Error ? runError.message : 'Unable to run audit',
      );
    } finally {
      setIsRunning(false);
    }
  };

  const handleScheduleChange = async (intervalMinutes: number) => {
    if (!website) {
      return;
    }

    setIsSavingSchedule(true);
    setError(null);

    try {
      const next = await updateWebsiteSchedule(website.id, intervalMinutes);
      setWebsite(next);
    } catch (scheduleError) {
      setError(
        scheduleError instanceof Error
          ? scheduleError.message
          : 'Unable to update schedule',
      );
    } finally {
      setIsSavingSchedule(false);
    }
  };

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
        <p className="text-zinc-500">Loading report…</p>
      </main>
    );
  }

  if (!website) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
        <p className="text-sm text-red-700">{error ?? 'Website not found'}</p>
        <Link href="/dashboard" className="mt-4 inline-block text-sm underline">
          Back to dashboard
        </Link>
      </main>
    );
  }

  const audit = website.latestAudit;
  const report = audit?.report ?? null;
  const minSchedule = subscription?.minScheduleMinutes ?? 24 * 60;
  const auditBusy = isRunning || isInFlight(audit);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      <Link href="/dashboard" className="text-sm underline">
        Back to dashboard
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">
        {website.hostname}
      </h1>
      <p className="mt-2 text-zinc-600">{website.url}</p>
      <p className="mt-1 text-sm text-zinc-500">Status: {website.status}</p>
      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={auditBusy || website.status === 'paused'}
          onClick={() => {
            void handleRunAudit();
          }}
          className="rounded-full bg-zinc-950 px-4 py-2 text-sm text-white hover:bg-zinc-800 disabled:opacity-50"
        >
          {auditBusy ? 'Audit running…' : 'Run audit'}
        </button>
        <label className="text-sm text-zinc-600">
          Schedule
          <select
            className="ml-2 rounded-full border border-zinc-300 px-3 py-2"
            value={website.scheduleMinutes}
            disabled={isSavingSchedule || website.status === 'paused'}
            onChange={(event) => {
              void handleScheduleChange(Number(event.target.value));
            }}
          >
            {scheduleOptions.map((option) => (
              <option
                key={option.minutes}
                value={option.minutes}
                disabled={option.minutes < minSchedule}
              >
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {website.nextRunAt ? (
        <p className="mt-2 text-xs text-zinc-500">
          Next scheduled run: {new Date(website.nextRunAt).toLocaleString()}
        </p>
      ) : null}
      {!audit ? (
        <p className="mt-8 text-sm text-zinc-500">No audit has been run yet.</p>
      ) : null}
      {isInFlight(audit) ? (
        <p className="mt-8 text-sm text-zinc-500">
          The background worker is running this audit.
        </p>
      ) : null}
      {audit?.status === 'failed' ? (
        <section className="mt-8 rounded-2xl border border-red-200 bg-white p-6">
          <h2 className="text-lg font-semibold">Audit failed</h2>
          <p className="mt-2 text-sm text-red-700">
            {audit.failureReason ?? 'The crawler could not finish this run.'}
          </p>
        </section>
      ) : null}
      {audit?.suggestions && audit.suggestions.length > 0 ? (
        <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold">AI suggestions</h2>
          <ul className="mt-3 space-y-3">
            {audit.suggestions.map((suggestion) => (
              <li key={`${suggestion.category}-${suggestion.title}`}>
                <p className="text-xs uppercase tracking-wide text-zinc-500">
                  {suggestionCategoryLabel[suggestion.category]}
                </p>
                <p className="text-sm font-medium">{suggestion.title}</p>
                <p className="text-sm text-zinc-600">{suggestion.detail}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : report ? (
        <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold">AI suggestions</h2>
          <p className="mt-3 text-sm text-zinc-500">
            {subscription?.aiSuggestions
              ? (audit?.suggestionError ??
                'No suggestions were returned for this report.')
              : 'Upgrade to Pro or Business to get AI suggestions. Free includes the audit report only.'}
          </p>
        </section>
      ) : null}
      {report ? (
        <div className="mt-8 space-y-6">
          <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-zinc-500">Overall score</p>
            <p className="mt-1 text-4xl font-semibold">{report.overallScore}</p>
            <p className="mt-2 text-sm text-zinc-500">
              Crawled {report.crawledPages.length}{' '}
              {report.crawledPages.length === 1 ? 'page' : 'pages'}. Core Web
              Vitals are mocked because PageSpeed Insights is not configured.
            </p>
          </section>
          <section className="grid gap-3 sm:grid-cols-2">
            {categoryLabels.map((category) => (
              <div
                key={category.key}
                className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
              >
                <p className="text-sm text-zinc-500">{category.label}</p>
                <p className="mt-1 text-2xl font-semibold">
                  {report.categories[category.key]}
                </p>
              </div>
            ))}
          </section>
          <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Checks</h2>
            <ul className="mt-3 space-y-1 text-sm text-zinc-600">
              <li>HTTPS: {report.checks.https ? 'yes' : 'no'}</li>
              <li>Homepage status: {report.checks.homepageStatus}</li>
              <li>Response time: {report.checks.responseTimeMs} ms</li>
              <li>Page size: {report.checks.pageSizeBytes} bytes</li>
              <li>robots.txt: {report.checks.robotsTxt ? 'found' : 'missing'}</li>
              <li>
                sitemap.xml: {report.checks.sitemapXml ? 'found' : 'missing'}
              </li>
              <li>
                Structured data:{' '}
                {report.checks.structuredData ? 'found' : 'missing'}
              </li>
              <li>
                Internal links sampled: {report.checks.sampledLinks} (
                {report.checks.brokenLinks} broken)
              </li>
            </ul>
          </section>
          <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Issues</h2>
            {report.issues.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500">No issues found.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {report.issues.map((issue) => (
                  <li key={`${issue.code}-${issue.page}-${issue.message}`}>
                    <p className="text-sm font-medium">
                      {issue.severity}: {issue.message}
                    </p>
                    <p className="text-xs text-zinc-500">{issue.page}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
      <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Run history</h2>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">No runs recorded yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {history.map((run) => (
              <li key={run.id} className="text-sm text-zinc-700">
                <p className="font-medium">
                  {run.status} · {run.trigger} · attempt {run.attempts}
                </p>
                <p className="text-xs text-zinc-500">
                  {new Date(run.startedAt).toLocaleString()}
                  {run.report ? ` · score ${run.report.overallScore}` : ''}
                  {run.failureReason ? ` · ${run.failureReason}` : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
};
