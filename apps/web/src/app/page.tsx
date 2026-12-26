import Link from 'next/link';
import { LandingAccordion } from '@/components/landing-accordion';
import {
  IssuesThumbnail,
  ScoreThumbnail,
  SuggestionsThumbnail,
} from '@/components/landing-thumbnails';
import { Reveal } from '@/components/reveal';

const features = [
  {
    title: 'Live URL checks',
    detail: 'FlowPilot validates the domain, resolves DNS, and rejects made-up sites before saving.',
  },
  {
    title: 'Scheduled crawls',
    detail: 'Daily, hourly, or every 15 minutes, depending on the plan. Jobs run in the background.',
  },
  {
    title: 'Structured reports',
    detail: 'Each run stores category scores, an overall score, and a list of issues.',
  },
  {
    title: 'AI suggestions',
    detail: 'Pro and Business send the saved JSON report to Gemini for SEO, speed, accessibility, and content fixes.',
  },
];

const steps = [
  ['01', 'Create an account', 'Sign up, then choose Free, Pro, or Business.'],
  ['02', 'Add a live website', 'Paste a public URL. FlowPilot checks that the site exists.'],
  ['03', 'Let the audit run', 'A background job crawls the homepage and internal pages.'],
  ['04', 'Read the next fixes', 'Open the report, history, and AI suggestions from the dashboard.'],
];

const testimonials = [
  {
    quote: 'The scheduled reports made weekly SEO reviews much faster. We stopped guessing which pages needed work.',
    name: 'Ananya R.',
    role: 'Agency lead',
  },
  {
    quote: 'I added two client sites, picked hourly on Pro, and the dashboard showed exactly what to update first.',
    name: 'Rahul M.',
    role: 'Freelance developer',
  },
  {
    quote: 'The AI notes are practical. They talk about titles, alt text, and speed instead of generic advice.',
    name: 'Meera S.',
    role: 'Marketing manager',
  },
];

const faqs = [
  {
    id: 'live-sites',
    question: 'Does FlowPilot audit real websites only?',
    answer:
      'Yes. The app checks the URL format, resolves DNS, and makes a test request. Made-up or unreachable domains are rejected with a clear error.',
  },
  {
    id: 'plans',
    question: 'What changes between Free, Pro, and Business?',
    answer:
      'Free includes 1 website and a daily audit. Pro includes 10 websites, hourly audits, and AI suggestions. Business is unlimited, every 15 minutes, with higher job priority.',
  },
  {
    id: 'ai',
    question: 'Does the AI read the raw HTML?',
    answer:
      'No. Gemini receives the saved JSON audit report and returns suggestions for SEO, speed, accessibility, and content.',
  },
  {
    id: 'billing',
    question: 'How do test payments work?',
    answer:
      'Paid plans use Stripe Checkout in sandbox mode. After payment, a webhook syncs the new plan back to FlowPilot.',
  },
];

const cardClass =
  'h-full rounded-3xl border border-white/10 bg-white/5 p-6 transition-transform duration-300 hover:-translate-y-1';

/**
 * Public landing page for FlowPilot.
 */
export default function Home() {
  return (
    <main className="flex-1 bg-zinc-950 text-white">
      <section className="relative overflow-hidden">
        <div className="landing-glow pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="landing-glow pointer-events-none absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.22em] text-emerald-300">
              SEO audit predictor
            </p>
            <h1 className="mt-4 max-w-xl text-4xl font-semibold tracking-tight sm:text-5xl">
              See what to fix on a live website before the next crawl.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-zinc-300">
              FlowPilot checks a public URL, runs scheduled audits, and turns the
              saved report into clear next steps for performance, SEO, and content.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/signup"
                className="inline-flex h-12 items-center justify-center rounded-full bg-white px-6 text-sm font-medium text-zinc-950 transition-transform duration-300 hover:-translate-y-0.5"
              >
                Get started
              </Link>
              <Link
                href="/login"
                className="inline-flex h-12 items-center justify-center rounded-full border border-white/20 px-6 text-sm text-white transition-colors duration-300 hover:bg-white/10"
              >
                Log in
              </Link>
            </div>
            <p className="mt-4 text-sm text-zinc-400">
              New here? Get started opens sign up. Already have an account? Log in.
            </p>
          </div>
          <div className="grid gap-4">
            <ScoreThumbnail />
            <div className="grid gap-4 sm:grid-cols-2">
              <IssuesThumbnail />
              <SuggestionsThumbnail />
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-white/10">
        <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8 text-sm text-zinc-400 sm:grid-cols-3 sm:px-6">
          <p>Live public websites only</p>
          <p>Background audits with retry</p>
          <p>AI suggestions on Pro and Business</p>
        </div>
      </section>

      <section id="features" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <Reveal>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-300">
            Features
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">
            Built like an SEO predictor, wired to real crawls
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {features.map((feature, index) => (
            <Reveal key={feature.title} delayMs={index * 80}>
              <article className={cardClass}>
                <h3 className="text-lg font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-400">{feature.detail}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="border-y border-white/10 bg-white/[0.03]">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
          <Reveal>
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-300">
              How it works
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">
              From sign up to the next suggested fix
            </h2>
          </Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {steps.map(([number, title, detail], index) => (
              <Reveal key={number} delayMs={index * 80}>
                <article className={cardClass}>
                  <p className="text-sm font-medium text-emerald-300">{number}</p>
                  <h3 className="mt-3 text-lg font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-400">{detail}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <Reveal>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-300">
            Plans
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">
            Start free, then upgrade when the crawl cadence matters
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            ['Free', '$0', '1 website · Daily · Report only'],
            ['Pro', '$19', '10 websites · Hourly · AI suggestions'],
            ['Business', '$49', 'Unlimited · Every 15 min · Priority jobs'],
          ].map(([name, price, detail], index) => (
            <Reveal key={name} delayMs={index * 80}>
              <article className={cardClass}>
                <h3 className="text-lg font-semibold">{name}</h3>
                <p className="mt-3 text-3xl font-semibold">
                  {price}
                  <span className="text-sm font-normal text-zinc-500">/mo</span>
                </p>
                <p className="mt-3 text-sm text-zinc-400">{detail}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-y border-white/10 bg-white/[0.03]">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
          <Reveal>
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-300">
              Testimonials
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">
              Teams use the report, not just the score
            </h2>
          </Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {testimonials.map((item, index) => (
              <Reveal key={item.name} delayMs={index * 80}>
                <figure className={cardClass}>
                  <blockquote className="text-sm leading-6 text-zinc-300">
                    “{item.quote}”
                  </blockquote>
                  <figcaption className="mt-5">
                    <p className="text-sm font-medium text-white">{item.name}</p>
                    <p className="text-xs text-zinc-500">{item.role}</p>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <Reveal>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-300">
            FAQ
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">
            Common questions before you start
          </h2>
        </Reveal>
        <div className="mt-8">
          <LandingAccordion items={faqs} />
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6">
        <Reveal>
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-6 rounded-[2rem] border border-white/10 bg-white/5 px-6 py-10 sm:flex-row sm:items-center sm:px-10">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight">
                Ready to audit a live site?
              </h2>
              <p className="mt-2 text-sm text-zinc-300">
                Create an account or log in to open the dashboard.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/signup"
                className="inline-flex h-12 items-center justify-center rounded-full bg-white px-6 text-sm font-medium text-zinc-950 transition-transform duration-300 hover:-translate-y-0.5"
              >
                Get started
              </Link>
              <Link
                href="/login"
                className="inline-flex h-12 items-center justify-center rounded-full border border-white/20 px-6 text-sm transition-colors duration-300 hover:bg-white/10"
              >
                Log in
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </main>
  );
}
