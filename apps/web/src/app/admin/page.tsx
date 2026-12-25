'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiFetch, fetchCurrentUser, type PublicUser } from '@/lib/auth-api';

/**
 * Admin panel for listing and disabling accounts.
 */
export default function AdminPage() {
  const router = useRouter();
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
    } catch (disableError) {
      setError(
        disableError instanceof Error
          ? disableError.message
          : 'Unable to disable user',
      );
    } finally {
      setPendingId(null);
    }
  };

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
        <p className="text-zinc-500">Loading users…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Admin</h1>
      <p className="mt-2 text-zinc-600">List accounts and disable access.</p>
      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      {users.length === 0 ? (
        <p className="mt-8 text-zinc-500">No users yet.</p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-zinc-200 text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-b border-zinc-100 last:border-0">
                  <td className="px-4 py-3">{user.email}</td>
                  <td className="px-4 py-3">{user.role}</td>
                  <td className="px-4 py-3">
                    {user.isDisabled ? 'Disabled' : 'Active'}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={user.isDisabled || pendingId === user.id}
                      onClick={() => {
                        void handleDisable(user.id);
                      }}
                      className="rounded-full border border-zinc-300 px-3 py-1 disabled:opacity-50"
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
