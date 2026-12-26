'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useToast } from '@/components/toast-provider';
import { apiFetch } from '@/lib/auth-api';

type ForgotPasswordResponse = {
  message: string;
  resetUrl?: string;
};

/**
 * Forgot-password page. Local development returns a reset link in the response.
 */
export default function ForgotPasswordPage() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [resetUrl, setResetUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setResetUrl(null);
    setIsSubmitting(true);

    try {
      const data = await apiFetch<ForgotPasswordResponse>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setResetUrl(data.resetUrl ?? null);
      setMessage(
        data.resetUrl
          ? 'Reset link is ready. Continue to choose a new password.'
          : data.message,
      );
      toast.success(data.resetUrl ? 'Reset link ready' : 'Reset request sent');
    } catch (submitError) {
      const nextError =
        submitError instanceof Error ? submitError.message : 'Request failed';
      setError(nextError);
      toast.error(nextError);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex flex-1 flex-col bg-zinc-950 text-white">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-16">
        <h1 className="text-3xl font-semibold tracking-tight">Forgot password</h1>
        <p className="mt-2 text-zinc-400">
          Enter your account email to create a password reset link.
        </p>
        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="mt-8 space-y-4 rounded-3xl border border-white/10 bg-zinc-900 p-6 shadow-xl"
        >
          <label className="block space-y-1 text-sm text-zinc-300">
            <span>Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-white outline-none transition-colors focus:border-emerald-300"
            />
          </label>
          {error ? <p className="text-sm text-red-400">{error}</p> : null}
          {message ? <p className="text-sm text-zinc-300">{message}</p> : null}
          {resetUrl ? (
            <Link
              href={resetUrl.replace(/^https?:\/\/[^/]+/, '')}
              className="block w-full rounded-full bg-emerald-300 px-4 py-2.5 text-center text-zinc-950 transition-transform duration-300 hover:-translate-y-0.5 hover:bg-emerald-200"
            >
              Continue to reset password
            </Link>
          ) : null}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-white px-4 py-2.5 text-zinc-950 transition-transform duration-300 hover:-translate-y-0.5 hover:bg-zinc-200 disabled:opacity-60"
          >
            {isSubmitting ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
        <p className="mt-4 text-sm text-zinc-400">
          <Link href="/login" className="text-white underline">
            Back to log in
          </Link>
        </p>
      </div>
    </main>
  );
}
