'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useToast } from '@/components/toast-provider';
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

const cardClass = 'rounded-3xl border border-white/10 bg-zinc-900 p-5 shadow-xl';

const isInFlight = (audit: AuditRunView | null): boolean =>
  audit?.status === 'queued' || audit?.status === 'running';

const suggestionCategoryLabel = {
  seo: 'SEO',
  speed: 'Speed',
  accessibility: 'Accessibility',
  content: 'Content',
} as const;

/**
 * Picks a score color for rings, bars, and labels.
 *
 * @param score - Score from 0 to 100.
 * @returns Tailwind text color class.
 */
const scoreTone = (score: number): string => {
  if (score >= 80) {
    return 'text-emerald-300';
  }
  if (score >= 60) {
    return 'text-amber-300';
  }
  return 'text-rose-400';
};

/**
 * Picks a stroke color for the score ring and history bars.
 *
 * @param score - Score from 0 to 100.
 * @returns CSS color value.
 */
const scoreStroke = (score: number): string => {
  if (score >= 80) {
    return '#6ee7b7';
  }
  if (score >= 60) {
    return '#fcd34d';
  }
  return '#fb7185';
};

type ScoreRingProps = {
  score: number;
};

/**
 * Circular overall score gauge.
 */
const ScoreRing = ({ score }: ScoreRingProps) => {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(Math.max(score, 0), 100) / 100) * circumference;

  return (
    <div className="relative mx-auto h-40 w-40">
      <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="10"
        />
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke={scoreStroke(score)}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p className={`text-4xl font-semibold ${scoreTone(score)}`}>{score}</p>
        <p className="text-xs text-zinc-500">/ 100</p>
      </div>
    </div>
  );
};

type StatBoxProps = {
  label: string;
  value: string;
  tone?: string;
};

/**
 * Compact metric card used beside the overall score.
 */
const StatBox = ({ label, value, tone = 'text-white' }: StatBoxProps) => (
  <div className={cardClass}>
    <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">{label}</p>
    <p className={`mt-2 text-3xl font-semibold ${tone}`}>{value}</p>
  </div>
);

type ScoreHistoryChartProps = {
  runs: AuditRunView[];
};

/**
 * Simple bar chart of recent completed audit scores.
 */
const ScoreHistoryChart = ({ runs }: ScoreHistoryChartProps) => {
  const points = [...runs]
    .reverse()
    .filter((run) => run.report)
    .slice(-10);

  if (points.length === 0) {
    return <p className="mt-4 text-sm text-zinc-400">No scored runs yet.</p>;
  }

  return (
    <div className="mt-5 flex h-40 items-end gap-2">
      {points.map((run) => {
        const score = run.report?.overallScore ?? 0;
        return (
          <div key={run.id} className="flex min-w-0 flex-1 flex-col items-center gap-2">
            <p className={`text-xs font-medium ${scoreTone(score)}`}>{score}</p>
            <div className="flex h-28 w-full items-end rounded-full bg-white/5">
              <div
                className="w-full rounded-full"
                style={{
                  height: `${Math.max(score, 6)}%`,
                  backgroundColor: scoreStroke(score),
                }}
              />
            </div>
            <p className="w-full truncate text-center text-[10px] text-zinc-500">
              {new Date(run.startedAt).toLocaleDateString()}
            </p>
          </div>
        );
      })}
    </div>
  );
};

/**
 * Website audit report with schedule controls and run history.
 */
export const WebsiteReport = () => {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const toast = useToast();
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
      toast.success('Audit started');
    } catch (runError) {
      const message =
        runError instanceof Error ? runError.message : 'Unable to run audit';
      setError(message);
      toast.error(message);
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
      toast.success('Schedule updated');
    } catch (scheduleError) {
      const message =
        scheduleError instanceof Error
          ? scheduleError.message
          : 'Unable to update schedule';
      setError(message);
      toast.error(message);
    } finally {
      setIsSavingSchedule(false);
    }
  };

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
        <p className="text-zinc-400">Loading report…</p>
      </main>
    );
  }

  if (!website) {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
        <p className="text-sm text-red-400">{error ?? 'Website not found'}</p>
        <Link href="/dashboard" className="mt-4 inline-block text-sm text-white underline">
          Back to dashboard
        </Link>
      </main>
    );
  }

  const audit = website.latestAudit;
  const report = audit?.report ?? null;
  const minSchedule = subscription?.minScheduleMinutes ?? 24 * 60;
  const auditBusy = isRunning || isInFlight(audit);
  const errorCount = report?.issues.filter((issue) => issue.severity === 'error').length ?? 0;
  const warningCount =
    report?.issues.filter((issue) => issue.severity === 'warning').length ?? 0;
  const noticeCount = report?.issues.filter((issue) => issue.severity === 'info').length ?? 0;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-12">
      <Link href="/dashboard" className="text-sm text-zinc-400 underline hover:text-white">
        Back to dashboard
      </Link>
      <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-300">
            Audit report
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            {website.hostname}
          </h1>
          <p className="mt-2 text-zinc-400">{website.url}</p>
          <p className="mt-1 text-sm text-zinc-500">Status: {website.status}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={auditBusy || website.status === 'paused'}
            onClick={() => {
              void handleRunAudit();
            }}
            className="rounded-full bg-white px-4 py-2 text-sm text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
          >
            {auditBusy ? 'Audit running…' : 'Run audit'}
          </button>
          <label className="text-sm text-zinc-300">
            Schedule
            <select
              className="ml-2 rounded-full border border-white/10 bg-zinc-950 px-3 py-2 text-white"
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
      </div>
      {website.nextRunAt ? (
        <p className="mt-2 text-xs text-zinc-500">
          Next scheduled run: {new Date(website.nextRunAt).toLocaleString()}
        </p>
      ) : null}
      {error ? <p className="mt-4 text-sm text-red-400">{error}</p> : null}
      {!audit ? (
        <p className="mt-8 text-sm text-zinc-400">No audit has been run yet.</p>
      ) : null}
      {isInFlight(audit) ? (
        <p className="mt-8 text-sm text-zinc-400">
          The background worker is running this audit.
        </p>
      ) : null}
      {audit?.status === 'failed' ? (
        <section className="mt-8 rounded-3xl border border-red-400/30 bg-zinc-900 p-6">
          <h2 className="text-lg font-semibold">Audit failed</h2>
          <p className="mt-2 text-sm text-red-400">
            {audit.failureReason ?? 'The crawler could not finish this run.'}
          </p>
        </section>
      ) : null}

      {report ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-6">
            <section className="grid gap-4 md:grid-cols-[16rem_minmax(0,1fr)]">
              <div className={`${cardClass} flex flex-col justify-center`}>
                <p className="text-center text-xs uppercase tracking-[0.16em] text-zinc-500">
                  Overall score
                </p>
                <div className="mt-4">
                  <ScoreRing score={report.overallScore} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <StatBox
                  label="Pages crawled"
                  value={String(report.crawledPages.length)}
                />
                <StatBox
                  label="Errors"
                  value={String(errorCount)}
                  tone="text-rose-400"
                />
                <StatBox
                  label="Warnings"
                  value={String(warningCount)}
                  tone="text-amber-300"
                />
                <StatBox
                  label="Notices"
                  value={String(noticeCount)}
                  tone="text-emerald-300"
                />
              </div>
            </section>

            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {categoryLabels.map((category) => (
                <div key={category.key} className={cardClass}>
                  <p className="text-sm text-zinc-400">{category.label}</p>
                  <p className={`mt-1 text-2xl font-semibold ${scoreTone(report.categories[category.key])}`}>
                    {report.categories[category.key]}
                  </p>
                </div>
              ))}
            </section>

            <section className={cardClass}>
              <h2 className="text-lg font-semibold">Score history</h2>
              <p className="mt-1 text-sm text-zinc-400">
                Recent completed runs for this website.
              </p>
              <ScoreHistoryChart runs={history} />
            </section>

            <section className={cardClass}>
              <h2 className="text-lg font-semibold">Run history</h2>
              {history.length === 0 ? (
                <p className="mt-3 text-sm text-zinc-400">No runs recorded yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-white/5">
                  {history.slice(0, 8).map((run) => (
                    <li
                      key={run.id}
                      className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-sm font-medium capitalize">
                          {run.status} · {run.trigger}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {new Date(run.startedAt).toLocaleString()}
                          {run.failureReason ? ` · ${run.failureReason}` : ''}
                        </p>
                      </div>
                      <p className={`text-sm font-semibold ${run.report ? scoreTone(run.report.overallScore) : 'text-zinc-500'}`}>
                        {run.report ? run.report.overallScore : '—'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={cardClass}>
              <h2 className="text-lg font-semibold">Issues</h2>
              {report.issues.length === 0 ? (
                <p className="mt-3 text-sm text-zinc-400">No issues found.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {report.issues.map((issue) => (
                    <li key={`${issue.code}-${issue.page}-${issue.message}`}>
                      <p className="text-sm font-medium">
                        <span
                          className={
                            issue.severity === 'error'
                              ? 'text-rose-400'
                              : issue.severity === 'warning'
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                          }
                        >
                          {issue.severity}
                        </span>
                        {': '}
                        {issue.message}
                      </p>
                      <p className="text-xs text-zinc-500">{issue.page}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={cardClass}>
              <h2 className="text-lg font-semibold">Checks</h2>
              <ul className="mt-3 grid gap-2 text-sm text-zinc-400 sm:grid-cols-2">
                <li>HTTPS: {report.checks.https ? 'yes' : 'no'}</li>
                <li>Homepage status: {report.checks.homepageStatus}</li>
                <li>Response time: {report.checks.responseTimeMs} ms</li>
                <li>Page size: {report.checks.pageSizeBytes} bytes</li>
                <li>robots.txt: {report.checks.robotsTxt ? 'found' : 'missing'}</li>
                <li>sitemap.xml: {report.checks.sitemapXml ? 'found' : 'missing'}</li>
                <li>
                  Structured data:{' '}
                  {report.checks.structuredData ? 'found' : 'missing'}
                </li>
                <li>
                  Internal links sampled: {report.checks.sampledLinks} (
                  {report.checks.brokenLinks} broken)
                </li>
              </ul>
              <p className="mt-4 text-xs text-zinc-500">
                Core Web Vitals are mocked because PageSpeed Insights is not
                configured.
              </p>
            </section>
          </div>

          <aside className={`${cardClass} h-fit lg:sticky lg:top-24`}>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-emerald-300">
              AI-generated analysis
            </p>
            <h2 className="mt-2 text-lg font-semibold">Suggestions</h2>
            {audit?.suggestions && audit.suggestions.length > 0 ? (
              <ul className="mt-4 space-y-4">
                {audit.suggestions.map((suggestion) => (
                  <li key={`${suggestion.category}-${suggestion.title}`}>
                    <p className="text-xs uppercase tracking-wide text-emerald-300">
                      {suggestionCategoryLabel[suggestion.category]}
                    </p>
                    <p className="mt-1 text-sm font-medium">{suggestion.title}</p>
                    <p className="mt-1 text-sm leading-6 text-zinc-400">
                      {suggestion.detail}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm leading-6 text-zinc-400">
                {subscription?.aiSuggestions
                  ? (audit?.suggestionError ??
                    'No suggestions were returned for this report.')
                  : 'Upgrade to Pro or Business to get AI suggestions. Free includes the audit report only.'}
              </p>
            )}
          </aside>
        </div>
      ) : (
        <section className={`mt-8 ${cardClass}`}>
          <h2 className="text-lg font-semibold">Run history</h2>
          {history.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-400">No runs recorded yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-white/5">
              {history.slice(0, 8).map((run) => (
                <li key={run.id} className="py-3 text-sm text-zinc-300">
                  {run.status} · {run.trigger} ·{' '}
                  {new Date(run.startedAt).toLocaleString()}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
};
