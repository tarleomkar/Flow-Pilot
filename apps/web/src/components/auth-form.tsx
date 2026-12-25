'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { apiFetch, type PublicUser } from '@/lib/auth-api';

type AuthFormProps = {
  mode: 'login' | 'signup';
};

/**
 * Shared email/password form for login and signup.
 */
export const AuthForm = ({ mode }: AuthFormProps) => {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await apiFetch<{ user: PublicUser }>(`/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      router.push('/dashboard');
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : 'Request failed',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
      <label className="block space-y-1 text-sm">
        <span>Email</span>
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="w-full rounded-xl border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-950"
        />
      </label>
      <label className="block space-y-1 text-sm">
        <span>Password</span>
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="w-full rounded-xl border border-zinc-300 px-3 py-2 outline-none focus:border-zinc-950"
        />
      </label>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-full bg-zinc-950 px-4 py-2.5 text-white hover:bg-zinc-800 disabled:opacity-60"
      >
        {isSubmitting
          ? 'Please wait…'
          : mode === 'login'
            ? 'Log in'
            : 'Create account'}
      </button>
      {mode === 'login' ? (
        <p className="text-sm text-zinc-500">
          <Link href="/forgot-password" className="underline">
            Forgot password?
          </Link>
        </p>
      ) : null}
    </form>
  );
};
