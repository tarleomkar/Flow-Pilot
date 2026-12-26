/**
 * Decorative audit-score thumbnail used on the landing page.
 */
export const ScoreThumbnail = () => (
  <div className="landing-float rounded-3xl border border-white/10 bg-zinc-900 p-4 text-white shadow-xl">
    <div className="flex items-center justify-between">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-emerald-300">
        Live audit
      </p>
      <span className="rounded-full bg-white/10 px-2 py-1 text-xs font-medium text-emerald-300">
        example.com
      </span>
    </div>
    <div className="mt-4 flex items-end gap-4">
      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[conic-gradient(#34d399_0_86%,#3f3f46_86%_100%)]">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-zinc-900 text-xl font-semibold text-white">
          86
        </div>
      </div>
      <div className="space-y-2 text-sm">
        <p className="font-medium text-white">Overall score</p>
        <p className="text-zinc-400">SEO 91 · Speed 78 · A11y 84</p>
      </div>
    </div>
    <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
      {[
        ['HTTPS', 'Pass'],
        ['Sitemap', 'Found'],
        ['Robots', 'OK'],
      ].map(([label, value]) => (
        <div key={label} className="rounded-2xl bg-white/5 px-2 py-3">
          <p className="text-zinc-400">{label}</p>
          <p className="mt-1 font-medium text-white">{value}</p>
        </div>
      ))}
    </div>
  </div>
);

/**
 * Decorative issue-list thumbnail used on the landing page.
 */
export const IssuesThumbnail = () => (
  <div className="landing-float-delayed rounded-3xl border border-white/10 bg-zinc-900 p-4 text-white shadow-xl">
    <p className="text-xs font-medium uppercase tracking-[0.18em] text-emerald-300">
      Issues found
    </p>
    <ul className="mt-3 space-y-2">
      {[
        ['Missing meta description', 'SEO'],
        ['2 images without alt text', 'A11y'],
        ['Slow homepage response', 'Speed'],
      ].map(([title, tag]) => (
        <li
          key={title}
          className="flex items-center justify-between rounded-2xl bg-white/5 px-3 py-2 text-sm"
        >
          <span className="text-white">{title}</span>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-zinc-400">
            {tag}
          </span>
        </li>
      ))}
    </ul>
  </div>
);

/**
 * Decorative AI suggestion thumbnail used on the landing page.
 */
export const SuggestionsThumbnail = () => (
  <div className="rounded-3xl border border-white/10 bg-zinc-900 p-4 text-white shadow-xl">
    <p className="text-xs font-medium uppercase tracking-[0.18em] text-emerald-300">
      AI suggestions
    </p>
    <div className="mt-3 space-y-3">
      <div className="rounded-2xl bg-white/5 p-3">
        <p className="text-sm font-medium">Rewrite the homepage title</p>
        <p className="mt-1 text-xs leading-5 text-zinc-400">
          Put the primary service and city in the first 60 characters.
        </p>
      </div>
      <div className="rounded-2xl bg-white/5 p-3">
        <p className="text-sm font-medium">Compress the hero image</p>
        <p className="mt-1 text-xs leading-5 text-zinc-400">
          The homepage payload is large enough to slow first paint.
        </p>
      </div>
    </div>
  </div>
);
