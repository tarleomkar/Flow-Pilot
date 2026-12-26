'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useToast } from '@/components/toast-provider';
import { apiFetch } from '@/lib/auth-api';

/**
 * Forgot-password page. The API logs the reset link to the console.
 */
export default function ForgotPasswordPage() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setIsSubmitting(true);

    try {
      const data = await apiFetch<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      const nextMessage = `${data.message} Check the API terminal for the mock email.`;
      setMessage(nextMessage);
      toast.success('Reset link sent');
    } catch (submitError) {
      const message =
        submitError instanceof Error ? submitError.message : 'Request failed';
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex flex-1 flex-col bg-zinc-950 text-white">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-16">
        <h1 className="text-3xl font-semibold tracking-tight">Forgot password</h1>
        <p className="mt-2 text-zinc-400">
          We will print a reset link in the API console.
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
