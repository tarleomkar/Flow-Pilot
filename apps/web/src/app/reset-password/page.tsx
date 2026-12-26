import { Suspense } from 'react';
import { ResetPasswordForm } from './reset-password-form';

/**
 * Reset-password page.
 */
export default function ResetPasswordPage() {
  return (
    <main className="flex flex-1 flex-col bg-zinc-950 text-white">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-16">
        <h1 className="text-3xl font-semibold tracking-tight">Reset password</h1>
        <p className="mt-2 text-zinc-400">Choose a new password for your account.</p>
        <div className="mt-8 rounded-3xl border border-white/10 bg-zinc-900 p-6 shadow-xl">
          <Suspense fallback={<p className="text-sm text-zinc-400">Loading…</p>}>
            <ResetPasswordForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
