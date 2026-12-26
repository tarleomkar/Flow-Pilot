# FlowPilot

Subscription SaaS for scheduled website audits. The current slice includes **Next.js**, **Express**, **MongoDB Atlas**, **auth**, **billing**, **website audits**, **background jobs**, **AI suggestions**, and the **dashboard**.

## Prerequisites

- Node.js 20+
- A free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) M0 cluster

## MongoDB Atlas (no card)

1. Create an account and an **M0** cluster.
2. Database Access: add a user with a password.
3. Network Access: allow your current IP, or `0.0.0.0/0` for local development only.
4. Connect → Drivers → copy the connection string.
5. Replace `<password>` and set the database name to `flowpilot`.

Example:

```text
mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/flowpilot?retryWrites=true&w=majority
```

## Local setup (under 10 minutes)

```bash
# from the repo root
npm install

copy apps\api\.env.example apps\api\.env
copy apps\web\.env.example apps\web\.env.local
```

Put your Atlas URI in `apps/api/.env` as `MONGODB_URI`. Set `JWT_ACCESS_SECRET` to a random string of at least 32 characters. Optional: `ADMIN_EMAIL` and `ADMIN_PASSWORD` seed an admin account. `BILLING_WEBHOOK_SECRET` signs mock billing webhooks. For Pro and Business AI suggestions, set `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/apikey). Optional: `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`.

Start both apps (two terminals):

```bash
npm run dev:api
npm run dev:web
```

- Web: [http://localhost:3000](http://localhost:3000)
- API health: [http://localhost:4000/health](http://localhost:4000/health)

A healthy stack returns `"mongo": "connected"` from `/health`.

Local admin, if seeded from `.env.example`:

- Email: `admin@flowpilot.local`
- Password: `Admin123!`

Forgot password: open [http://localhost:3000/forgot-password](http://localhost:3000/forgot-password), enter the account email, then click **Continue to reset password**. Local development returns the reset link in the page because email delivery is mocked.

After login, open [http://localhost:3000/billing](http://localhost:3000/billing). If Stripe keys are not set, choose Pro or Business, then click **Pay** on the mock checkout page. Use **Simulate failure** to test a failed payment.

For Stripe test mode, add `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, and `STRIPE_WEBHOOK_SECRET` to `apps/api/.env`. Then forward webhooks:

```bash
stripe listen --forward-to localhost:4000/billing/webhook
```

Copy the CLI `whsec_...` value into `STRIPE_WEBHOOK_SECRET` and restart the API. Pay with `4242 4242 4242 4242`, any future expiry, and any CVC.

Open [http://localhost:3000/dashboard](http://localhost:3000/dashboard) and add a real public URL. FlowPilot checks the format, resolves DNS, and makes a test request before saving. Made-up domains are rejected. Two live sites used during development:

- [https://example.com](https://example.com)
- [https://www.wikipedia.org](https://www.wikipedia.org)

The crawler fetches the homepage plus up to 5 internal pages, respects `robots.txt`, and stores a JSON report with category scores, an overall score, and issues.

Audits run in a background worker. Open a website report to set Daily, Hourly, or Every 15 min, matching the plan limit. Free cannot choose Hourly. Each run is stored in history. Transient timeouts retry with backoff.

On [http://localhost:3000/dashboard](http://localhost:3000/dashboard) you can add, edit, pause, and resume websites. After an audit, Pro and Business website reports include Gemini suggestions based on the saved JSON report. Free shows the audit report only.

## Lint and tests

```bash
npm run lint
npm run test
```

GitHub Actions runs the same commands on every push and pull request.

## Project layout


```text
apps/api   Express + Mongoose
apps/web   Next.js App Router + Tailwind
```
