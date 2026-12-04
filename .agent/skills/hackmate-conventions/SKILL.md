---
name: hackmate-conventions
description: HackMate project conventions: folder layout, naming, API error format, shared-contract workflow, query key and socket event naming. Use whenever you write, move or review ANY code in this repo, add a module, endpoint, component or shared type, even for small changes.
---
# HackMate conventions
Version applies to: monorepo as defined in PROJECT_MAP.md. Verify library APIs from lockfile versions.

## Layout
- `packages/shared`: Zod schemas (`schemas/*.ts`), inferred types, `permissions.ts`, `realtime.ts` (event names + payload types), `constants.ts`. Web and API import ONLY from here for contracts.
- `apps/api/src/modules/<name>/{routes,service,schema}.ts`: routes parse + call service; services hold logic; no Mongoose calls in routes.
- `apps/web/src/features/<name>/`: components, hooks (`useXxx`), `queries.ts` (query keys + fetchers).

## Rules
- Change contracts in `packages/shared` first, then API, then web. Contract changes need approval after M0.
- API errors: `{ error: { code: 'NOT_FOUND'|'FORBIDDEN'|'CONFLICT'|'VALIDATION'|..., message, details? } }`. Status codes: 400 validation, 401 unauthenticated, 403 role, 404 non-member/not found, 409 version conflict or constraint.
- Query keys: `['group', groupId, 'events', {from,to,filters}]`; dashboards use `['dashboard', ...]`. Socket handlers map event → key via one table in `features/sync/eventKeyMap.ts`.
- IDs are strings at the API boundary; convert to ObjectId once in the service entry.
- Pagination: cursor-based `{ items, nextCursor }`, default limit 50, max 100.
- Every mutation returns the updated entity including `version`.
- Test file next to source: `x.test.ts`; API integration tests in `apps/api/test/`.
- Commit messages: `T3.1: events API with version check`.
