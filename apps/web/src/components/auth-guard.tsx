'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { fetchCurrentUser } from '@/lib/auth-api';

type AuthGuardProps = {
  children: ReactNode;
  requireAdmin?: boolean;
};

/**
 * Blocks signed-in pages until the session is confirmed.
 * Unauthenticated visitors go to login. Non-admins leave admin routes.
 */
export const AuthGuard = ({
  children,
  requireAdmin = false,
}: AuthGuardProps) => {
  const router = useRouter();
  const [isAllowed, setIsAllowed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void fetchCurrentUser().then((user) => {
      if (cancelled) {
        return;
      }
      if (!user) {
        router.replace('/login');
        return;
      }
      if (requireAdmin && user.role !== 'admin') {
        router.replace('/dashboard');
        return;
      }
      setIsAllowed(true);
    });

    return () => {
      cancelled = true;
    };
  }, [requireAdmin, router]);

  return (
    <>
      {isAllowed ? null : (
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
          <p className="text-zinc-400">Checking session…</p>
        </main>
      )}
      <div hidden={!isAllowed}>{children}</div>
    </>
  );
};
