---
description: Prepare a deployable release (needs my approval to deploy)
---
1. Run full suite: `pnpm check && pnpm test:api && pnpm test:e2e && pnpm build`.
2. `docker compose up --build` smoke test from a clean clone.
3. Run `explain()` script on hot queries with the 10k seed; no COLLSCAN.
4. Verify env docs in README match `.env.example` and env validation.
5. Produce release notes artifact. STOP and ask before any deploy or production DB action.
