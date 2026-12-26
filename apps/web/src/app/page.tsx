import Link from 'next/link';

/**
 * Public landing page for FlowPilot.
 */
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-4 py-10 sm:px-6 sm:py-16">
      <div className="space-y-3">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-zinc-500">
          FlowPilot
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-zinc-950">
          Website audits on a schedule
        </h1>
        <p className="max-w-xl text-zinc-600">
          Create an account, pick a plan, and audit a live public website on a
          schedule. Pro and Business also get AI suggestions.
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link
          href="/signup"
          className="inline-flex h-12 items-center justify-center rounded-full bg-zinc-950 px-6 text-white hover:bg-zinc-800"
        >
          Sign up
        </Link>
        <Link
          href="/login"
          className="inline-flex h-12 items-center justify-center rounded-full border border-zinc-300 px-6 hover:bg-white"
        >
          Log in
        </Link>
      </div>
    </main>
  );
}
