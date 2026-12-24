# Decisions

## Stack for this slice

| Need | Choice | Why |
| --- | --- | --- |
| Frontend | Next.js App Router + Tailwind | Matches the assessment preference. |
| Backend | Node.js + Express + TypeScript | Matches the assessment preference. Layers: routes → services → data. |
| Database | MongoDB Atlas M0 + Mongoose 9 | Free, no card. Local MongoDB is a drop-in via `MONGODB_URI`. Mongoose 9 is used because Atlas `mongodb+srv://` needs a patched MongoDB Node driver. |

FlowPilot reuses the existing Atlas cluster and stores data in a separate `flowpilot` database.

Auth, billing, jobs, audit, and AI are not in this slice. They come after the API can reach Atlas.
