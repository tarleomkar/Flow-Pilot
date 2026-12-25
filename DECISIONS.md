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

Billing, website audit, background jobs, and AI are not in this slice.
