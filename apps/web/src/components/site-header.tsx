'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useToast } from '@/components/toast-provider';
import { apiFetch, fetchCurrentUser, type PublicUser } from '@/lib/auth-api';
import { isDarkShellPath, isProtectedPath } from '@/lib/theme';

/**
 * Top navigation with session-aware actions.
 */
export const SiteHeader = () => {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const isLanding = isDarkShellPath(pathname);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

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

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
      setUser(null);
      toast.success('Logged out');
      router.push('/login');
      router.refresh();
    } catch (logoutError) {
      toast.error(
        logoutError instanceof Error ? logoutError.message : 'Unable to log out',
      );
    }
  };

  const linkClass = isLanding
    ? 'text-zinc-300 transition-colors hover:text-white'
    : 'text-zinc-600 transition-colors hover:text-zinc-950';
  const showMarketingLinks = !user && !(isLoading && isProtectedPath(pathname));

  return (
    <header
      className={`sticky top-0 z-50 border-b backdrop-blur-md ${
        isLanding
          ? 'border-white/10 bg-zinc-950/80 text-white'
          : 'border-zinc-200/80 bg-white/80'
      }`}
    >
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="text-sm font-semibold uppercase tracking-[0.2em] transition-opacity hover:opacity-70"
        >
          FlowPilot
        </Link>
        <nav className="hidden items-center gap-5 text-sm md:flex">
          {showMarketingLinks ? (
            <>
              <Link href="/#features" className={linkClass}>
                Features
              </Link>
              <Link href="/#how-it-works" className={linkClass}>
                How it works
              </Link>
              <Link href="/#faq" className={linkClass}>
                FAQ
              </Link>
            </>
          ) : null}
          {isLoading ? (
            <span className={isLanding ? 'text-zinc-500' : 'text-zinc-400'}>
              Checking session…
            </span>
          ) : user ? (
            <>
              <Link href="/dashboard" className={linkClass}>
                Websites
              </Link>
              <Link href="/billing" className={linkClass}>
                Billing
              </Link>
              {user.role === 'admin' ? (
                <Link href="/admin" className={linkClass}>
                  Admin
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  void handleLogout();
                }}
                className={`rounded-full border px-3 py-1.5 transition-colors ${
                  isLanding
                    ? 'border-white/20 hover:bg-white/10'
                    : 'border-zinc-300 hover:bg-zinc-50'
                }`}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className={linkClass}>
                Log in
              </Link>
              <Link
                href="/signup"
                className={`rounded-full px-4 py-2 transition-transform duration-300 hover:-translate-y-0.5 ${
                  isLanding
                    ? 'bg-white text-zinc-950 hover:bg-zinc-200'
                    : 'bg-zinc-950 text-white hover:bg-zinc-800'
                }`}
              >
                Get started
              </Link>
            </>
          )}
        </nav>
        <button
          type="button"
          className={`rounded-full border px-3 py-1.5 text-sm md:hidden ${
            isLanding ? 'border-white/20' : 'border-zinc-300'
          }`}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          Menu
        </button>
      </div>
      {menuOpen ? (
        <div
          className={`border-t px-4 py-4 md:hidden ${
            isLanding ? 'border-white/10 bg-zinc-950' : 'border-zinc-200 bg-white'
          }`}
        >
          <div className="flex flex-col gap-3 text-sm">
            {showMarketingLinks ? (
              <>
                <Link href="/#features" onClick={closeMenu}>
                  Features
                </Link>
                <Link href="/#how-it-works" onClick={closeMenu}>
                  How it works
                </Link>
                <Link href="/#faq" onClick={closeMenu}>
                  FAQ
                </Link>
              </>
            ) : null}
            {user ? (
              <>
                <Link href="/dashboard" onClick={closeMenu}>
                  Websites
                </Link>
                <Link href="/billing" onClick={closeMenu}>
                  Billing
                </Link>
                {user.role === 'admin' ? (
                  <Link href="/admin" onClick={closeMenu}>
                    Admin
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    void handleLogout();
                  }}
                  className="text-left"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" onClick={closeMenu}>
                  Log in
                </Link>
                <Link
                  href="/signup"
                  onClick={closeMenu}
                  className={`inline-flex h-10 items-center justify-center rounded-full ${
                    isLanding
                      ? 'bg-white text-zinc-950'
                      : 'bg-zinc-950 text-white'
                  }`}
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
};
