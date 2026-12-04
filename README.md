# HackMate

Real-time collaborative hackathon and event calendar for friend groups, college clubs, and tech communities.

## Stack
- **Monorepo**: pnpm workspaces (`packages/shared`, `apps/api`, `apps/web`)
- **Web**: React 19, Vite, Tailwind CSS v4, Radix UI, TanStack Query, Socket.IO client, Tiptap, cmdk, date-fns
- **API**: Node.js, Express 5, TypeScript, Mongoose, Socket.IO, Zod, argon2id, Pino
- **Database**: MongoDB (Atlas in production, Docker or in-memory fallback in local dev)

## Quick Start (Local Development)

1. **Install dependencies**:
   ```bash
   pnpm install
   ```
2. **Configure environment**:
   ```bash
   cp .env.example .env
   ```
   (Fill in `MONGODB_URI`, `JWT_ACCESS_SECRET`, `REFRESH_TOKEN_PEPPER`.)
3. **Run dev servers** (API on `:3000`, Web on `:5173`):
   ```bash
   pnpm dev
   ```
   *Note: If local MongoDB is unreachable in `NODE_ENV=development`, the API automatically starts an in-memory MongoDB instance.*

## Verification Commands

- `pnpm check` — ESLint, TypeScript typecheck across all workspaces, and unit tests
- `pnpm test:api` — Supertest + MongoDB integration tests (auth, route-matrix authz, concurrency, reminders, ICS, explain)
- `pnpm build` — Production build of `shared`, `api`, and `web`
- `pnpm test:e2e` — Playwright end-to-end tests

## Docker / Production Deploy

```bash
docker compose up --build
```
The production `Dockerfile` builds `apps/web` and serves it from the Express API on port `3000` (same-origin cookies & WebSockets).
