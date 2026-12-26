import Link from 'next/link';
import { AuthForm } from '@/components/auth-form';

/**
 * Login page.
 */
export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col bg-zinc-950 text-white">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-16">
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-300">
          Welcome back
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Log in</h1>
        <p className="mt-2 text-zinc-400">Use your FlowPilot email and password.</p>
        <div className="mt-8 rounded-3xl border border-white/10 bg-zinc-900 p-6 shadow-xl">
          <AuthForm mode="login" />
        </div>
        <p className="mt-4 text-sm text-zinc-400">
          No account?{' '}
          <Link href="/signup" className="text-white underline">
            Sign up
          </Link>
        </p>
      </div>
    </main>
  );
}
