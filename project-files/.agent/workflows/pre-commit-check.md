---
description: Final checks before committing or ending a milestone
---
1. `pnpm check` passes.
2. No new dependency without approval; lockfile changes explained.
3. No secrets, .env, or large generated files staged (`git diff --staged --stat`).
4. New group-scoped route? It is covered by the route-matrix authz test.
5. New query? Index noted; list endpoint paginated.
6. STATE.md, PROJECT_MAP.md updated.
