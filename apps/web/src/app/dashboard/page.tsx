'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { useToast } from '@/components/toast-provider';
import { fetchCurrentUser, type PublicUser } from '@/lib/auth-api';
import { fetchSubscription, type SubscriptionView } from '@/lib/billing-api';
import {
  createWebsite,
  deleteWebsite,
  fetchWebsites,
  updateWebsite,
  updateWebsiteStatus,
  type WebsiteView,
} from '@/lib/website-api';

const scheduleOptions = [
  { minutes: 15, label: 'Every 15 min' },
  { minutes: 60, label: 'Hourly' },
  { minutes: 24 * 60, label: 'Daily' },
];

const fieldClass =
  'mt-1 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-sm text-white outline-none transition-colors focus:border-emerald-300';

const scheduleLabel = (minutes: number): string => {
  if (minutes === 15) {
    return 'Every 15 min';
  }
  if (minutes === 60) {
    return 'Hourly';
  }
  return 'Daily';
};

const scoreValue = (website: WebsiteView): string => {
  const score = website.latestAudit?.report?.overallScore;
  return score === undefined ? '—' : String(score);
};

const statusLabel = (website: WebsiteView): string => {
  if (website.status === 'paused') {
    return 'Paused';
  }
  const audit = website.latestAudit;
  if (!audit) {
    return 'No audit yet';
  }
  if (audit.status === 'queued' || audit.status === 'running') {
    return 'Running';
  }
  if (audit.status === 'failed') {
    return `Failed: ${audit.failureReason ?? 'unknown'}`;
  }
  return 'Completed';
};

/**
 * Websites list with add, edit, pause, and optimistic updates.
 */
export default function DashboardPage() {
  const router = useRouter();
  const toast = useToast();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionView | null>(
    null,
  );
  const [websites, setWebsites] = useState<WebsiteView[]>([]);
  const [url, setUrl] = useState('');
  const [scheduleMinutes, setScheduleMinutes] = useState(24 * 60);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUrl, setEditUrl] = useState('');
  const [editSchedule, setEditSchedule] = useState(24 * 60);
  const [pendingId, setPendingId] = useState<string | null>(null);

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
          setScheduleMinutes(currentSubscription.minScheduleMinutes);
          setIsLoading(false);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Unable to load websites',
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

  useEffect(() => {
    const hasInFlight = websites.some(
      (website) =>
        website.latestAudit?.status === 'queued' ||
        website.latestAudit?.status === 'running',
    );
    if (!hasInFlight) {
      return;
    }

    const timer = window.setInterval(() => {
      void fetchWebsites().then(setWebsites).catch(() => undefined);
    }, 2000);

    return () => {
      window.clearInterval(timer);
    };
  }, [websites]);

  const handleAddWebsite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setError(null);

    const pending: WebsiteView = {
      id: `pending-${Date.now()}`,
      url,
      hostname: url.replace(/^https?:\/\//, ''),
      status: 'active',
      scheduleMinutes,
      nextRunAt: null,
      createdAt: new Date().toISOString(),
      latestAudit: {
        id: 'pending',
        websiteId: 'pending',
        status: 'queued',
        trigger: 'initial',
        attempts: 0,
        failureReason: null,
        report: null,
        suggestions: null,
        suggestionError: null,
        startedAt: new Date().toISOString(),
        finishedAt: null,
      },
    };

    setWebsites((current) => [...current, pending]);
    setUrl('');

    try {
      const website = await createWebsite(pending.url, scheduleMinutes);
      setWebsites((current) =>
        current.map((item) => (item.id === pending.id ? website : item)),
      );
      toast.success('Website added');
    } catch (saveError) {
      const message =
        saveError instanceof Error
          ? saveError.message
          : 'Unable to add website';
      setWebsites((current) => current.filter((item) => item.id !== pending.id));
      setUrl(pending.url);
      setError(message);
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const startEdit = (website: WebsiteView) => {
    setEditingId(website.id);
    setEditUrl(website.url);
    setEditSchedule(website.scheduleMinutes);
    setError(null);
  };

  const handleSaveEdit = async (websiteId: string) => {
    setPendingId(websiteId);
    setError(null);
    const previous = websites;

    setWebsites((current) =>
      current.map((website) =>
        website.id === websiteId
          ? {
              ...website,
              url: editUrl,
              hostname: editUrl.replace(/^https?:\/\//, ''),
              scheduleMinutes: editSchedule,
            }
          : website,
      ),
    );

    try {
      const current = previous.find((item) => item.id === websiteId);
      const website = await updateWebsite(websiteId, {
        url: editUrl,
        intervalMinutes:
          current?.status === 'paused' ? undefined : editSchedule,
      });
      setWebsites((current) =>
        current.map((item) => (item.id === websiteId ? website : item)),
      );
      setEditingId(null);
      toast.success('Website updated');
    } catch (editError) {
      const message =
        editError instanceof Error
          ? editError.message
          : 'Unable to update website';
      setWebsites(previous);
      setError(message);
      toast.error(message);
    } finally {
      setPendingId(null);
    }
  };

  const handleTogglePause = async (website: WebsiteView) => {
    const nextStatus = website.status === 'paused' ? 'active' : 'paused';
    const previous = websites;
    setPendingId(website.id);
    setError(null);
    setWebsites((current) =>
      current.map((item) =>
        item.id === website.id ? { ...item, status: nextStatus } : item,
      ),
    );

    try {
      const updated = await updateWebsiteStatus(website.id, nextStatus);
      setWebsites((current) =>
        current.map((item) => (item.id === website.id ? updated : item)),
      );
      toast.success(nextStatus === 'paused' ? 'Website paused' : 'Website resumed');
    } catch (toggleError) {
      const message =
        toggleError instanceof Error
          ? toggleError.message
          : 'Unable to update website status';
      setWebsites(previous);
      setError(message);
      toast.error(message);
    } finally {
      setPendingId(null);
    }
  };

  const handleDelete = async (website: WebsiteView) => {
    const confirmed = window.confirm(
      `Delete ${website.hostname}? This removes its audit history.`,
    );
    if (!confirmed) {
      return;
    }

    const previous = websites;
    setPendingId(website.id);
    setError(null);
    setWebsites((current) => current.filter((item) => item.id !== website.id));

    try {
      await deleteWebsite(website.id);
      toast.success('Website deleted');
    } catch (deleteError) {
      const message =
        deleteError instanceof Error
          ? deleteError.message
          : 'Unable to delete website';
      setWebsites(previous);
      setError(message);
      toast.error(message);
    } finally {
      setPendingId(null);
    }
  };

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
        <p className="text-zinc-400">Loading websites…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
        <p className="text-sm text-red-400">
          {error ?? 'Unable to load websites'}
        </p>
      </main>
    );
  }

  const websiteLimit = subscription?.websiteLimit ?? 1;
  const activeCount = websites.filter(
    (website) => website.status === 'active' && !website.id.startsWith('pending-'),
  ).length;
  const minSchedule = subscription?.minScheduleMinutes ?? 24 * 60;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
      <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-300">
        Workspace
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Your websites</h1>
        <p className="text-sm text-zinc-400">
          {websiteLimit === null
            ? `${activeCount} used · ${subscription?.plan ?? user.plan}`
            : `${activeCount} of ${websiteLimit} used · ${subscription?.plan ?? user.plan}`}
        </p>
      </div>

      <section className="mt-8 rounded-3xl border border-white/10 bg-zinc-900 p-4 shadow-xl sm:p-6">
        <h2 className="text-lg font-semibold">Add a website</h2>
        <form
          className="mt-4 grid gap-3 sm:grid-cols-[1fr_10rem_auto]"
          onSubmit={handleAddWebsite}
        >
          <label className="text-sm text-zinc-300">
            URL
            <input
              type="text"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://your-site.com"
              className={`${fieldClass} placeholder:text-zinc-500`}
              required
            />
          </label>
          <label className="text-sm text-zinc-300">
            Schedule
            <select
              value={scheduleMinutes}
              onChange={(event) =>
                setScheduleMinutes(Number(event.target.value))
              }
              className={fieldClass}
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
          <button
            type="submit"
            disabled={isSaving}
            className="self-end rounded-full bg-white px-4 py-2 text-sm text-zinc-950 transition-transform duration-300 hover:-translate-y-0.5 hover:bg-zinc-200 disabled:opacity-50"
          >
            {isSaving ? 'Adding…' : 'Add website'}
          </button>
        </form>
        {error ? <p className="mt-3 text-sm text-red-400">{error}</p> : null}
      </section>

      <section className="mt-8 overflow-hidden rounded-3xl border border-white/10 bg-zinc-900 shadow-xl">
        {websites.length === 0 ? (
          <p className="px-4 py-8 text-sm text-zinc-400 sm:px-6">
            No websites yet. Add a live public site to run the first audit.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-white/10 text-zinc-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Website</th>
                  <th className="px-4 py-3 font-medium">Schedule</th>
                  <th className="px-4 py-3 font-medium">Score</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {websites.map((website) => {
                  const isPending = website.id.startsWith('pending-');
                  const isEditing = editingId === website.id;

                  return (
                    <tr
                      key={website.id}
                      className="border-b border-white/5 last:border-0"
                    >
                      <td className="px-4 py-3">
                        {isEditing ? (
                          <input
                            value={editUrl}
                            onChange={(event) => setEditUrl(event.target.value)}
                            className="w-full min-w-48 rounded-lg border border-white/10 bg-zinc-950 px-2 py-1 text-white outline-none focus:border-emerald-300"
                          />
                        ) : (
                          <Link
                            href={isPending ? '/dashboard' : `/websites/${website.id}`}
                            className="font-medium text-white hover:underline"
                          >
                            {website.hostname}
                          </Link>
                        )}
                      </td>
                      <td className="px-4 py-3 text-zinc-300">
                        {isEditing ? (
                          <select
                            value={editSchedule}
                            disabled={website.status === 'paused'}
                            onChange={(event) =>
                              setEditSchedule(Number(event.target.value))
                            }
                            className="rounded-lg border border-white/10 bg-zinc-950 px-2 py-1 text-white disabled:opacity-50"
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
                        ) : (
                          scheduleLabel(website.scheduleMinutes)
                        )}
                      </td>
                      <td className="px-4 py-3">{scoreValue(website)}</td>
                      <td className="px-4 py-3 text-zinc-300">{statusLabel(website)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                disabled={pendingId === website.id}
                                onClick={() => {
                                  void handleSaveEdit(website.id);
                                }}
                                className="rounded-full bg-white px-3 py-1 text-zinc-950 disabled:opacity-50"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="rounded-full border border-white/20 px-3 py-1"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={isPending || pendingId === website.id}
                                onClick={() => startEdit(website)}
                                className="rounded-full border border-white/15 bg-white/5 px-3 py-1 disabled:opacity-50"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={isPending || pendingId === website.id}
                                onClick={() => {
                                  void handleTogglePause(website);
                                }}
                                className="rounded-full border border-white/15 bg-white/5 px-3 py-1 disabled:opacity-50"
                              >
                                {website.status === 'paused' ? 'Resume' : 'Pause'}
                              </button>
                              <button
                                type="button"
                                disabled={isPending || pendingId === website.id}
                                onClick={() => {
                                  void handleDelete(website);
                                }}
                                className="rounded-full border border-rose-400/30 px-3 py-1 text-rose-300 disabled:opacity-50"
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
