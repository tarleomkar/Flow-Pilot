'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { apiFetch, type PublicUser } from '@/lib/auth-api';
import { useToast } from '@/components/toast-provider';

type AuthFormProps = {
  mode: 'login' | 'signup';
};

/**
 * Shared email/password form for login and signup.
 */
export const AuthForm = ({ mode }: AuthFormProps) => {
  const router = useRouter();
  const toast = useToast();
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
      toast.success(mode === 'login' ? 'Logged in' : 'Account created');
      router.push('/dashboard');
      router.refresh();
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
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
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
      <label className="block space-y-1 text-sm text-zinc-300">
        <span>Password</span>
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-white outline-none transition-colors focus:border-emerald-300"
        />
      </label>
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-full bg-white px-4 py-2.5 text-zinc-950 transition-transform duration-300 hover:-translate-y-0.5 hover:bg-zinc-200 disabled:opacity-60"
      >
        {isSubmitting
          ? 'Please wait…'
          : mode === 'login'
            ? 'Log in'
            : 'Create account'}
      </button>
      {mode === 'login' ? (
        <p className="text-sm text-zinc-400">
          <Link href="/forgot-password" className="underline">
            Forgot password?
          </Link>
        </p>
      ) : null}
    </form>
  );
};
