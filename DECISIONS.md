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
- Access tokens are JWTs in an httpOnly cookie (`fp_access`, 15 minutes).
- Refresh tokens are opaque random values, stored as SHA-256 hashes, and rotated on every `/auth/refresh`.
- The web client calls `/auth/refresh` once when an API request returns 401, then retries that request. Concurrent 401s share one refresh so a rotated token is not reused.
- Reuse of a revoked refresh token revokes every active refresh token for that user.
- Logout revokes the current refresh token and clears cookies.
- Forgot-password emails are mocked with `console.log` in the API process. Reset tokens are hashed, expire in 1 hour, and are single-use.
- A bootstrap admin is created from `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

## Billing

- Payments use a **mock billing provider** behind a `BillingProvider` interface. No Stripe or Razorpay account is required. Trade-off: slightly fewer points than a real test-mode gateway, with the same checkout, webhook, and state-sync flow.
- Paid plans start a pending checkout. The fake Pay page calls `/billing/mock/complete`, which signs a webhook event with `BILLING_WEBHOOK_SECRET` and processes it through the same verifier as `POST /billing/webhook`.
- Webhook authenticity uses HMAC SHA-256 in `x-flowpilot-signature`. Events are stored by `eventId` so retries are idempotent.
- Handled events: `payment.succeeded`, `plan.changed`, `subscription.canceled`, `payment.failed`.
- Plan limits are enforced on the server: website caps and minimum schedule interval. A Free user cannot set an hourly schedule.
- `past_due` keeps the stored paid plan but applies Free limits until payment succeeds.
- Downgrade keeps the oldest websites up to the new quota and pauses the rest. A Business user with 40 sites moving to Free keeps the oldest site active and pauses 39.
- Cancel returns the user to Free immediately.

Website audit, background jobs, and AI are not in this slice.
