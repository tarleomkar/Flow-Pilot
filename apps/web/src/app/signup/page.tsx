import Link from 'next/link';
import { AuthForm } from '@/components/auth-form';

/**
 * Signup page.
 */
export default function SignupPage() {
  return (
    <main className="flex flex-1 flex-col bg-zinc-950 text-white">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-16">
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-300">
          Get started
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Create account</h1>
        <p className="mt-2 text-zinc-400">
          Start with email and a password of 8+ characters.
        </p>
        <div className="mt-8 rounded-3xl border border-white/10 bg-zinc-900 p-6 shadow-xl">
          <AuthForm mode="signup" />
        </div>
        <p className="mt-4 text-sm text-zinc-400">
          Already registered?{' '}
          <Link href="/login" className="text-white underline">
            Log in
          </Link>
        </p>
      </div>
    </main>
  );
}
