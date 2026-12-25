'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchCurrentUser } from '@/lib/auth-api';
import {
  fetchWebsite,
  startWebsiteAudit,
  type AuditReport,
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

/**
 * Website audit report with category scores and issues.
 */
export const WebsiteReport = () => {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const [website, setWebsite] = useState<WebsiteView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRunning, setIsRunning] = useState(false);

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

        const currentWebsite = await fetchWebsite(params.id);
        if (!cancelled) {
          setWebsite(currentWebsite);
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

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-3xl px-6 py-16">
        <p className="text-zinc-500">Loading report…</p>
      </main>
    );
  }

  if (!website) {
    return (
      <main className="mx-auto w-full max-w-3xl px-6 py-16">
        <p className="text-sm text-red-700">{error ?? 'Website not found'}</p>
        <Link href="/dashboard" className="mt-4 inline-block text-sm underline">
          Back to dashboard
        </Link>
      </main>
    );
  }

  const audit = website.latestAudit;
  const report = audit?.report ?? null;

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16">
      <Link href="/dashboard" className="text-sm underline">
        Back to dashboard
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">
        {website.hostname}
      </h1>
      <p className="mt-2 text-zinc-600">{website.url}</p>
      <p className="mt-1 text-sm text-zinc-500">Status: {website.status}</p>
      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      <button
        type="button"
        disabled={isRunning || website.status === 'paused'}
        onClick={() => {
          void handleRunAudit();
        }}
        className="mt-6 rounded-full bg-zinc-950 px-4 py-2 text-sm text-white hover:bg-zinc-800 disabled:opacity-50"
      >
        {isRunning ? 'Running audit…' : 'Run audit'}
      </button>
      {!audit ? (
        <p className="mt-8 text-sm text-zinc-500">No audit has been run yet.</p>
      ) : null}
      {audit?.status === 'failed' ? (
        <section className="mt-8 rounded-2xl border border-red-200 bg-white p-6">
          <h2 className="text-lg font-semibold">Audit failed</h2>
          <p className="mt-2 text-sm text-red-700">
            {audit.failureReason ?? 'The crawler could not finish this run.'}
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
    </main>
  );
};
