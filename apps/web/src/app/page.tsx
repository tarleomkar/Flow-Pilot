import { Suspense } from 'react';
import { fetchHealth, type HealthStatus } from '@/lib/api';

/**
 * Loads API health without throwing into the page error boundary.
 */
const loadHealth = async (): Promise<
  { ok: true; data: HealthStatus } | { ok: false; message: string }
> => {
  try {
    const data = await fetchHealth();
    return { ok: true, data };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to reach the API';
    return { ok: false, message };
  }
};

/**
 * Placeholder shown while the health request is in flight.
 */
const HealthFallback = () => {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      <p className="text-sm text-zinc-500">Checking API and MongoDB…</p>
    </section>
  );
};

/**
 * Live health card for the Express API and MongoDB Atlas.
 */
const HealthPanel = async () => {
  const health = await loadHealth();

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      {health.ok ? (
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-zinc-500">API</dt>
            <dd className="text-lg font-medium text-zinc-950">
              {health.data.status}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-zinc-500">MongoDB</dt>
            <dd className="text-lg font-medium text-zinc-950">
              {health.data.mongo}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-sm text-zinc-500">Checked at</dt>
            <dd className="font-mono text-sm text-zinc-700">
              {health.data.timestamp}
            </dd>
          </div>
        </dl>
      ) : (
        <div className="space-y-2">
          <p className="font-medium text-red-700">API unreachable</p>
          <p className="text-sm text-zinc-600">{health.message}</p>
          <p className="text-sm text-zinc-500">
            Start the API with <code>npm run dev:api</code> and confirm
            <code> MONGODB_URI</code> in <code>apps/api/.env</code>.
          </p>
        </div>
      )}
    </section>
  );
};

/**
 * Home page that shows Next.js → Express → MongoDB Atlas wiring.
 */
export default function Home() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center gap-8 px-6 py-16">
      <div className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-zinc-500">
          FlowPilot
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-950">
          Stack health
        </h1>
        <p className="text-zinc-600">
          Next.js is calling Express. Express reports whether MongoDB Atlas is
          connected.
        </p>
      </div>

      <Suspense fallback={<HealthFallback />}>
        <HealthPanel />
      </Suspense>
    </main>
  );
}
