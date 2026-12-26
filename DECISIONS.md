# Decisions

## Stack

| Need | Choice | Why |
| --- | --- | --- |
| Frontend | Next.js App Router + Tailwind | Matches the assessment preference. |
| Backend | Node.js + Express + TypeScript | Matches the assessment preference. Layers: routes → services → data. |
| Database | MongoDB Atlas M0 + Mongoose 9 | Free, no card. Local MongoDB is a drop-in via `MONGODB_URI`. Mongoose 9 is used because Atlas `mongodb+srv://` needs a patched MongoDB Node driver. |

FlowPilot reuses the existing Atlas cluster and stores data in a separate `flowpilot` database.

## Auth

- Passwords are hashed with bcrypt (12 rounds).
- Access tokens are JWTs in an httpOnly cookie (`fp_access`, 15 minutes). Local cookies use `SameSite=Lax`. Production cookies use `SameSite=None; Secure` so the Vercel site can send them to the API on another host.
- Refresh tokens are opaque random values, stored as SHA-256 hashes, and rotated on every `/auth/refresh`.
- The web client calls `/auth/refresh` once when an API request returns 401, then retries that request. Concurrent 401s share one refresh so a rotated token is not reused.
- Reuse of a revoked refresh token revokes every active refresh token for that user.
- Logout revokes the current refresh token and clears cookies.
- Forgot-password emails are mocked with `console.log` in the API process. In non-production, `/auth/forgot-password` also returns the reset URL so the web app can open `/reset-password` without a mailbox. Reset tokens are hashed, expire in 1 hour, and are single-use.
- A bootstrap admin is created from `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

## Billing

- Payments use a `BillingProvider` interface. If `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are set, FlowPilot uses Stripe Checkout in test mode. Otherwise it keeps the mock Pay page.
- Stripe Checkout creates a monthly subscription with inline `price_data`, so Dashboard Price IDs are not required.
- Stripe webhooks are verified with `stripe-signature` and `STRIPE_WEBHOOK_SECRET`. Local forwarding uses `stripe listen --forward-to localhost:4000/billing/webhook`.
- Mock webhooks still use HMAC SHA-256 in `x-flowpilot-signature`. Events are stored by `eventId` so retries are idempotent.
- Handled events: `payment.succeeded`, `plan.changed`, `subscription.canceled`, `payment.failed`.
- Plan limits are enforced on the server: website caps and minimum schedule interval. A Free user cannot set an hourly schedule.
- `past_due` keeps the stored paid plan but applies Free limits until payment succeeds.
- Downgrade keeps the oldest websites up to the new quota and pauses the rest. A Business user with 40 sites moving to Free keeps the oldest site active and pauses 39.
- Cancel returns the user to Free immediately.

## Website audit

- A URL must be `http` or `https`. FlowPilot normalizes the host, rejects localhost and private IPs, resolves DNS, then makes a test GET before saving. Unresolvable domains return `Could not resolve this domain`.
- The crawler sends `FlowPilotBot/1.0`, uses a 10 second timeout, and reads at most 2 MB per response. It fetches the homepage plus up to 5 same-host internal pages and skips paths disallowed by `robots.txt`.
- Checks: HTTPS, status code, response time, page size, title, meta description, H1/headings, image alt text, a sample of internal links, `robots.txt`, `sitemap.xml`, and schema.org / JSON-LD.
- PageSpeed Insights is skipped. Core Web Vitals are stored as a mock object with `source: "mock"`.
- Scoring starts each category at 100 and subtracts for issues. Accessibility is the share of images with alt text. The overall score is the rounded average of HTTPS, availability, performance, SEO, accessibility, crawlability, and structured data.
- If the homepage is down, blocked, or disallowed by `robots.txt`, the run is stored as `failed` with a reason. The API process stays up.
- Reports are saved on `AuditRun` documents in MongoDB.

## Background jobs

- Request handlers only validate and enqueue. An in-process scheduler and worker run crawls after the API starts. No Redis is required; jobs live in MongoDB.
- Each job has a unique `runKey`. Scheduled slots use `sched:{websiteId}:{slot}`. A crash and retry reuse the same run instead of writing a second completed report.
- A website lock (`auditLockKey` + `auditLockedUntil`) stops two workers from crawling the same site at once. Stale `running` jobs are recovered after the lock expires.
- Transient failures (timeouts, network errors) retry up to 3 times with backoff of 30s, 2m, then 8m. Permanent failures such as robots.txt blocks fail immediately.
- Schedule changes call `assertScheduleAllowed`. The worker also clamps a stored interval up to the current plan minimum, so a past-due Pro user falls back to daily.
- Business jobs use a higher queue priority than Pro, and Pro is higher than Free.

## AI suggestions

- After a crawl saves the JSON report, Pro and Business call Gemini with that report only. Raw HTML is never sent to the model.
- Suggestions use four categories: SEO, speed, accessibility, and content. Each item has a title and a concrete detail.
- Free keeps the audit report and does not call Gemini. Past-due and canceled accounts follow Free limits.
- `GEMINI_API_KEY` stays on the API server. If the key is missing or Gemini fails, the audit still completes and the report remains available.
- Default model: `gemini-3.5-flash-lite`. Override with `GEMINI_MODEL`.

## Dashboard

- The websites list supports add, edit, pause, and resume. Create and pause/resume update the UI immediately and roll back if the API rejects the change.
- Loading, empty, and error states are shown on the websites, billing, report, and admin screens. Layouts use stacked controls and horizontal table scroll down to mobile width.
