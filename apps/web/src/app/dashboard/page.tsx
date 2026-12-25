'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchCurrentUser, type PublicUser } from '@/lib/auth-api';

/**
 * Signed-in landing page. Websites and audit history come in later slices.
 */
export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    void fetchCurrentUser().then((current) => {
      if (cancelled) {
        return;
      }
      if (!current) {
        router.replace('/login');
        return;
      }
      setUser(current);
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (isLoading || !user) {
    return (
      <main className="mx-auto w-full max-w-3xl px-6 py-16">
        <p className="text-zinc-500">Loading dashboard…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
      <p className="mt-2 text-zinc-600">
        Signed in as {user.email} ({user.role}). Plan: {user.plan} (
        {user.subscriptionStatus}).
      </p>
      <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <p className="text-zinc-700">
          Choose a plan to unlock more websites and faster schedules. Website
          audits come in the next slice.
        </p>
        <div className="mt-4 flex flex-wrap gap-4 text-sm">
          <Link href="/billing" className="underline">
            Manage billing
          </Link>
          {user.role === 'admin' ? (
            <Link href="/admin" className="underline">
              Open admin panel
            </Link>
          ) : null}
        </div>
      </section>
    </main>
  );
}
