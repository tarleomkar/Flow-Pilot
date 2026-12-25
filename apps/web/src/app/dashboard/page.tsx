'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { fetchCurrentUser, type PublicUser } from '@/lib/auth-api';
import { fetchSubscription, type SubscriptionView } from '@/lib/billing-api';
import {
  createWebsite,
  fetchWebsites,
  type WebsiteView,
} from '@/lib/website-api';

const scoreLabel = (website: WebsiteView): string => {
  const audit = website.latestAudit;
  if (!audit) {
    return 'No audit yet';
  }
  if (audit.status === 'failed') {
    return audit.failureReason ?? 'Audit failed';
  }
  if (audit.status === 'queued' || audit.status === 'running') {
    return 'Audit running';
  }
  return `Score ${audit.report?.overallScore ?? '—'}`;
};

/**
 * Signed-in landing page with website input and latest audit scores.
 */
export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionView | null>(
    null,
  );
  const [websites, setWebsites] = useState<WebsiteView[]>([]);
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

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

        const [currentSubscription, currentWebsites] = await Promise.all([
          fetchSubscription(),
          fetchWebsites(),
        ]);

        if (!cancelled) {
          setUser(current);
          setSubscription(currentSubscription);
          setWebsites(currentWebsites);
          setIsLoading(false);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Unable to load dashboard',
          );
          setIsLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleAddWebsite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setError(null);

    try {
      const website = await createWebsite(url);
      setWebsites((current) => [...current, website]);
      setUrl('');
      router.push(`/websites/${website.id}`);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Unable to add website',
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-3xl px-6 py-16">
        <p className="text-zinc-500">Loading dashboard…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto w-full max-w-3xl px-6 py-16">
        <p className="text-sm text-red-700">
          {error ?? 'Unable to load dashboard'}
        </p>
      </main>
    );
  }

  const websiteLimit = subscription?.websiteLimit ?? 1;
  const activeCount = websites.filter((website) => website.status === 'active')
    .length;

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
      <p className="mt-2 text-zinc-600">
        Signed in as {user.email} ({user.role}). Plan: {user.plan} (
        {user.subscriptionStatus}).
      </p>
      <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Add a website</h2>
        <p className="mt-2 text-sm text-zinc-600">
          Use a real public URL. FlowPilot checks the domain, then crawls the
          homepage and up to 5 internal pages.
        </p>
        <p className="mt-2 text-sm text-zinc-500">
          {websiteLimit === null
            ? `${activeCount} active websites`
            : `${activeCount} of ${websiteLimit} websites used`}
        </p>
        <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={handleAddWebsite}>
          <input
            type="text"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://example.com"
            className="w-full rounded-full border border-zinc-300 px-4 py-2 text-sm"
            required
          />
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-full bg-zinc-950 px-4 py-2 text-sm text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {isSaving ? 'Checking URL…' : 'Add website'}
          </button>
        </form>
        {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      </section>
      <section className="mt-8">
        <h2 className="text-lg font-semibold">Your websites</h2>
        {websites.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">
            No websites yet. Add a live public site to run the first audit.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {websites.map((website) => (
              <li
                key={website.id}
                className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{website.hostname}</p>
                    <p className="text-sm text-zinc-500">{website.url}</p>
                    <p className="mt-1 text-sm text-zinc-600">
                      {website.status === 'paused' ? 'Paused · ' : ''}
                      {scoreLabel(website)}
                    </p>
                    <p className="text-xs text-zinc-500">
                      Schedule: every {website.scheduleMinutes} min
                    </p>
                  </div>
                  <Link
                    href={`/websites/${website.id}`}
                    className="text-sm underline"
                  >
                    View report
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="mt-8 flex flex-wrap gap-4 text-sm">
        <Link href="/billing" className="underline">
          Manage billing
        </Link>
        {user.role === 'admin' ? (
          <Link href="/admin" className="underline">
            Open admin panel
          </Link>
        ) : null}
      </div>
    </main>
  );
}
