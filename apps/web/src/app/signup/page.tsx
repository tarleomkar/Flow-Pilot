import Link from 'next/link';
import { AuthForm } from '@/components/auth-form';

/**
 * Signup page.
 */
export default function SignupPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Create account</h1>
      <p className="mt-2 text-zinc-600">Start with email and a password of 8+ characters.</p>
      <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <AuthForm mode="signup" />
      </div>
      <p className="mt-4 text-sm text-zinc-500">
        Already registered?{' '}
        <Link href="/login" className="underline">
          Log in
        </Link>
      </p>
    </main>
  );
}
