'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiFetch, fetchCurrentUser, type PublicUser } from '@/lib/auth-api';

/**
 * Top navigation with session-aware actions.
 */
export const SiteHeader = () => {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    void fetchCurrentUser().then((current) => {
      if (!cancelled) {
        setUser(current);
        setIsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const handleLogout = async () => {
    await apiFetch('/auth/logout', { method: 'POST' });
    setUser(null);
    router.push('/login');
    router.refresh();
  };

  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Link href="/" className="text-sm font-semibold tracking-[0.2em] uppercase">
          FlowPilot
        </Link>
        <nav className="flex flex-wrap items-center gap-3 text-sm">
          {isLoading ? (
            <span className="text-zinc-400">Checking session…</span>
          ) : user ? (
            <>
              <Link href="/dashboard" className="text-zinc-600 hover:text-zinc-950">
                Websites
              </Link>
              <Link href="/billing" className="text-zinc-600 hover:text-zinc-950">
                Billing
              </Link>
              {user.role === 'admin' ? (
                <Link href="/admin" className="text-zinc-600 hover:text-zinc-950">
                  Admin
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  void handleLogout();
                }}
                className="rounded-full border border-zinc-300 px-3 py-1.5 hover:bg-zinc-50"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="text-zinc-600 hover:text-zinc-950">
                Log in
              </Link>
              <Link
                href="/signup"
                className="rounded-full bg-zinc-950 px-3 py-1.5 text-white hover:bg-zinc-800"
              >
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
};
