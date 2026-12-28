# Security

This document lists the security measures in FlowPilot and the known gaps.

## Secrets

- Secrets live in environment variables. `.env` and `.env.local` are gitignored.
- `.env.example` contains placeholders only.
- `JWT_ACCESS_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `GEMINI_API_KEY`, and `MONGODB_URI` stay on the API server.
- The web app only receives `NEXT_PUBLIC_API_URL`.

## Authentication

- Passwords are hashed with bcrypt (12 rounds). The API never stores or returns plaintext passwords.
- Access tokens are JWTs in the httpOnly `fp_access` cookie and expire after 15 minutes.
- Refresh tokens are opaque random values in the httpOnly `fp_refresh` cookie. The database stores only a SHA-256 hash.
- `/auth/refresh` rotates the refresh token. Reuse of a revoked refresh token revokes every active refresh token for that user.
- Logout revokes the current refresh token and clears both cookies.
- Disabled accounts cannot log in, refresh a session, or reset a password.
- Local cookies use `SameSite=Lax`. Production cookies use `SameSite=None; Secure` so the Vercel site can send them to the Render API.

## Password reset

- Reset tokens are random, stored as SHA-256 hashes, expire after 1 hour, and are single-use.
- Starting a new reset invalidates unused tokens for that user.
- A successful reset revokes every active refresh token for that user.
- Forgot-password always returns the same message, so the response does not reveal whether the email exists.
- Reset email is mocked. The API logs the reset link. In non-production, the API also returns the reset URL so local testing does not need a mailbox.

## Authorization

- Website, audit, and billing routes require a valid access token.
- Website reads and writes are scoped to the signed-in owner. A user cannot load or delete another user's website by id.
- Plan limits are enforced on the server: website caps and the shortest allowed schedule.
- Admin routes require `role: admin`. The admin panel can list users and disable an account.
- The Next.js `AuthGuard` only hides signed-in pages. The API is the real access check.

## Request and browser controls

- CORS allows only `CLIENT_ORIGIN` and sends credentials.
- Request bodies are validated with Zod before service logic runs.
- Unexpected errors return a generic `Internal server error` message.

## Billing

- Stripe Checkout runs in test mode.
- Stripe webhooks are verified with `stripe-signature` and `STRIPE_WEBHOOK_SECRET`.
- Mock webhooks are verified with HMAC SHA-256 in `x-flowpilot-signature`.
- Webhook events are stored by `eventId`, so a retry does not apply the same plan change twice.
- Card data is entered on Stripe Checkout. FlowPilot does not store card numbers.

## Website audit

- A saved URL must be `http` or `https`.
- The API rejects localhost, private IPs, link-local addresses, and metadata hosts before crawling.
- The crawler resolves DNS and makes a test request. Made-up domains are rejected.
- Each response is capped at 2 MB, with a 10 second timeout.
- The crawler respects `robots.txt` and fetches at most the homepage plus 5 internal pages.

## AI

- Gemini receives the saved JSON audit report only. Raw HTML is not sent to the model.
- `GEMINI_API_KEY` is never exposed to the browser.

## Known gaps

- Password-reset email is mocked. Production does not send a real email, and the live API does not return the reset URL.
- There is no request rate limit on login, signup, or forgot-password.
- Production cookies use `SameSite=None` because the frontend and API are on different sites. There is no separate CSRF token.
- The API also accepts a Bearer access token. Browser clients use cookies.
- Atlas Network Access must allow Render IPs. For this free-tier deploy that is `0.0.0.0/0`.
- The seeded admin password is a shared test credential for reviewers. Change it before any real use.
- Render free instances sleep. That pauses scheduled audits; it is an availability limit, not an auth bypass.
- PageSpeed Insights is not configured. Core Web Vitals in reports are mocked.

## Reporting

If you find a security issue, email the repository owner and do not open a public issue with exploit details.
