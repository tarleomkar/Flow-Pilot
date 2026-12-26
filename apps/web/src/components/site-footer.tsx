'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isDarkShellPath } from '@/lib/theme';

/**
 * Site-wide footer with product and account links.
 */
export const SiteFooter = () => {
  const pathname = usePathname();
  const isLanding = isDarkShellPath(pathname);

  return (
    <footer
      className={`mt-auto border-t ${
        isLanding
          ? 'border-white/10 bg-zinc-950 text-white'
          : 'border-zinc-200 bg-white'
      }`}
    >
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <p className="text-sm font-semibold uppercase tracking-[0.2em]">
            FlowPilot
          </p>
          <p
            className={`mt-3 max-w-sm text-sm leading-6 ${
              isLanding ? 'text-zinc-400' : 'text-zinc-600'
            }`}
          >
            Scheduled website audits, structured reports, and AI suggestions for
            teams that want a clearer picture of every public site.
          </p>
        </div>
        <div>
          <p className="text-sm font-medium">Product</p>
          <div
            className={`mt-3 flex flex-col gap-2 text-sm ${
              isLanding ? 'text-zinc-400' : 'text-zinc-600'
            }`}
          >
            <Link
              href="/#features"
              className={isLanding ? 'hover:text-white' : 'hover:text-zinc-950'}
            >
              Features
            </Link>
            <Link
              href="/#how-it-works"
              className={isLanding ? 'hover:text-white' : 'hover:text-zinc-950'}
            >
              How it works
            </Link>
            <Link
              href="/#faq"
              className={isLanding ? 'hover:text-white' : 'hover:text-zinc-950'}
            >
              FAQ
            </Link>
          </div>
        </div>
        <div>
          <p className="text-sm font-medium">Account</p>
          <div
            className={`mt-3 flex flex-col gap-2 text-sm ${
              isLanding ? 'text-zinc-400' : 'text-zinc-600'
            }`}
          >
            <Link
              href="/signup"
              className={isLanding ? 'hover:text-white' : 'hover:text-zinc-950'}
            >
              Get started
            </Link>
            <Link
              href="/login"
              className={isLanding ? 'hover:text-white' : 'hover:text-zinc-950'}
            >
              Log in
            </Link>
            <Link
              href="/billing"
              className={isLanding ? 'hover:text-white' : 'hover:text-zinc-950'}
            >
              Plans
            </Link>
          </div>
        </div>
      </div>
      <div className={isLanding ? 'border-t border-white/10' : 'border-t border-zinc-100'}>
        <p
          className={`mx-auto max-w-6xl px-4 py-4 text-xs sm:px-6 ${
            isLanding ? 'text-zinc-500' : 'text-zinc-500'
          }`}
        >
          FlowPilot audits live public websites. Test payments stay in Stripe
          sandbox mode.
        </p>
      </div>
    </footer>
  );
};
