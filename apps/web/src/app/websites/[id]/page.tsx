import { Suspense } from 'react';
import { WebsiteReport } from './website-report';

/**
 * Website report route. `useParams` in the client report needs a Suspense boundary.
 */
export default function WebsiteReportPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-16">
          <p className="text-zinc-400">Loading report…</p>
        </main>
      }
    >
      <WebsiteReport />
    </Suspense>
  );
}
