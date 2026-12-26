'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { useToast } from '@/components/toast-provider';
import { apiFetch } from '@/lib/auth-api';

/**
 * Reset-password form that reads the token from the query string.
 */
export const ResetPasswordForm = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const token = searchParams.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      const mismatch = 'Passwords do not match';
      setError(mismatch);
      toast.error(mismatch);
      return;
    }

    setIsSubmitting(true);

    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
      toast.success('Password updated');
      router.push('/login');
    } catch (submitError) {
      const message =
        submitError instanceof Error ? submitError.message : 'Request failed';
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!token) {
    return (
      <p className="text-sm text-red-400">
        Reset token is missing. Request a new link from{' '}
        <Link href="/forgot-password" className="underline">
          forgot password
        </Link>
        .
      </p>
    );
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
      <label className="block space-y-1 text-sm text-zinc-300">
        <span>New password</span>
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-white outline-none transition-colors focus:border-emerald-300"
        />
      </label>
      <label className="block space-y-1 text-sm text-zinc-300">
        <span>Confirm password</span>
        <input
          type="password"
          required
          minLength={8}
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-white outline-none transition-colors focus:border-emerald-300"
        />
      </label>
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-full bg-white px-4 py-2.5 text-zinc-950 transition-transform duration-300 hover:-translate-y-0.5 hover:bg-zinc-200 disabled:opacity-60"
      >
        {isSubmitting ? 'Updating…' : 'Update password'}
      </button>
    </form>
  );
};
