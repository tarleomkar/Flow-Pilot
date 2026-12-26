'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useToast } from '@/components/toast-provider';
import { apiFetch, fetchCurrentUser, type PublicUser } from '@/lib/auth-api';

/**
 * Admin panel for listing and disabling accounts.
 */
export default function AdminPage() {
  const router = useRouter();
  const toast = useToast();
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingId, setPendingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadUsers = async () => {
      try {
        const current = await fetchCurrentUser();
        if (cancelled) {
          return;
        }
        if (!current) {
          router.replace('/login');
          return;
        }
        if (current.role !== 'admin') {
          router.replace('/dashboard');
          return;
        }

        const data = await apiFetch<{ users: PublicUser[] }>('/admin/users');
        if (!cancelled) {
          setUsers(data.users);
          setIsLoading(false);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error ? loadError.message : 'Unable to load users',
          );
          setIsLoading(false);
        }
      }
    };

    void loadUsers();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleDisable = async (userId: string) => {
    setPendingId(userId);
    setError(null);

    try {
      const data = await apiFetch<{ user: PublicUser }>(
        `/admin/users/${userId}/disable`,
        { method: 'PATCH' },
      );
      setUsers((current) =>
        current.map((user) => (user.id === data.user.id ? data.user : user)),
      );
      toast.success('Account disabled');
    } catch (disableError) {
      const message =
        disableError instanceof Error
          ? disableError.message
          : 'Unable to disable user';
      setError(message);
      toast.error(message);
    } finally {
      setPendingId(null);
    }
  };

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
        <p className="text-zinc-400">Loading users…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
      <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-300">
        Operations
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Admin</h1>
      <p className="mt-2 text-zinc-400">List accounts and disable access.</p>
      {error ? <p className="mt-4 text-sm text-red-400">{error}</p> : null}
      {users.length === 0 ? (
        <p className="mt-8 text-zinc-400">No users yet.</p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-3xl border border-white/10 bg-zinc-900 shadow-xl">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-white/10 text-zinc-400">
              <tr>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-b border-white/5 last:border-0">
                  <td className="px-4 py-3">{user.email}</td>
                  <td className="px-4 py-3 text-zinc-300">{user.role}</td>
                  <td className="px-4 py-3 text-zinc-300">
                    {user.isDisabled ? 'Disabled' : 'Active'}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={user.isDisabled || pendingId === user.id}
                      onClick={() => {
                        void handleDisable(user.id);
                      }}
                      className="rounded-full border border-white/20 px-3 py-1 disabled:opacity-50"
                    >
                      {pendingId === user.id ? 'Disabling…' : 'Disable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
