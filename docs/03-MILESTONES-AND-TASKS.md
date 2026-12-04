# Milestones, tasks and traceability

Review level: **Balanced**. One branch per milestone (`m3-events-calendar`), one commit per task. Task time budget: **20 min**, or 2 failed fixes, then stop and report. Quick check = `pnpm check` (lint + typecheck + unit, ~30 s). Slow checks (`pnpm test:api`, `pnpm test:e2e`) run at milestone end.

Pre-approved commands (no prompt): `pnpm check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:api`, `pnpm build`, `git status|diff|log|add|commit`. Everything else follows Balanced review (confirm allow-list names in current Antigravity docs).

## Milestone 0: Bootstrap (walking skeleton) — before any feature
Checklist: repo init; `.gitignore` (node_modules, .env, dist, coverage, artifacts/tmp); `.env.example`; pinned deps (after registry check); Prettier + ESLint; `tsc` strict; Vitest with one passing test per package; single command `pnpm dev` (api + web + mongo via compose); README with run steps; CI (GitHub Actions) running lint, typecheck, tests, build; hello-stack proof: web page calls `/api/v1/healthz`, API pings MongoDB, page renders "API ok / DB ok".

| Task | Goal | Req | Files likely touched | Acceptance (Given/When/Then) | Verify |
|---|---|---|---|---|---|
| T0.1 | Monorepo + tooling | R38 | root configs, `pnpm-workspace.yaml`, `tsconfig.base.json` | Given a clean clone, When `pnpm i && pnpm check`, Then it passes | run command |
| T0.2 | API skeleton: app factory, env validation (Zod), pino, error handler, Mongo connect, `/healthz` | R38,R36 | `apps/api/src/{app,server}.ts`, `config/env.ts` | Given Mongo down, When `/healthz`, Then 503 with `db:false` | Supertest |
| T0.3 | Web skeleton: Vite, Router, Tailwind, design tokens (light+dark), no-flash theme script, app shell | R32 | `apps/web/**`, `styles/tokens.css` | Given system dark mode, When page loads, Then no light flash and tokens apply | browser agent screenshot |
| T0.4 | CI + `pnpm check` under 30 s | R38 | `.github/workflows/ci.yml` | Given a PR, When CI runs, Then lint/type/test/build all green | CI log |
| T0.5 | Docker (multi-stage, API serves web), compose (api+mongo+mailpit), hello-stack page | R38 | `Dockerfile`, `docker-compose.yml` | Given `docker compose up`, When opening `:3000`, Then "API ok / DB ok" | browser agent |
| T0.6 | **Contracts freeze (needs approval):** shared Zod schemas, TS types, permission matrix, realtime event types; Mongoose models + indexes from analysis §8 | R37,D10 | `packages/shared/**`, `apps/api/src/db/models/**` | Given the models, When index sync runs, Then all indexes in §8 exist | index-listing test |

## M1: Auth and profile
| Task | Goal | Req | Acceptance | Verify |
|---|---|---|---|---|
| T1.1 | Signup/login/logout/refresh with argon2id, rotating refresh (reuse detection) | R1,R2 | Given a used refresh token, When replayed, Then family revoked and 401 | API tests |
| T1.2 | Security middleware: Helmet, CSRF header + Origin check, rate limits (auth), Zod validate, `$`-key rejection | R36,D7,D9 | Given body `{"email":{"$ne":null}}`, When login, Then 400 | API tests |
| T1.3 | Auth UI: signup, login, protected routes, session bootstrap, logout | R1,R2 | Given logged-out user, When opening `/g/x`, Then redirect to login then back | Playwright |
| T1.4 | Profile page: name, colour, bio, timezone, skills, theme, change password | R3,R26 | Given new skills saved, When reload, Then persisted and normalized (trimmed, lowercase, ≤30) | API + Playwright |

## M2: Groups and access control
| Task | Goal | Req | Acceptance | Verify |
|---|---|---|---|---|
| T2.1 | Group CRUD, memberships, `requireGroupMember`/`requireRole`, `scoped(groupId)` helper | R4,R7,R8 | Given non-member, When GET group, Then 404 | API tests |
| T2.2 | Invites: create/list/revoke, preview, join by code or link (atomic useCount) | R5,D5 | Given maxUses=1, When two users join concurrently, Then exactly one succeeds | concurrent API test |
| T2.3 | UI: group switcher, create/join dialogs, members page, group settings, `/join/:code` route (works logged out) | R4,R5,R6 | Given two groups, When switching, Then data and URL change without logout; last group restored on next login | Playwright |
| T2.4 | **Route-matrix authz test:** enumerates every `/groups/:groupId/*` route and asserts non-member 404, member-wrong-role 403 | R8,D1 | Given new route added without guard, When test runs, Then it fails | test itself |
| T2.5 | Leave/remove/transfer semantics; cleanup of assignees/teams; socket room eviction hook | R7,D4,D8 | Given sole owner, When leave, Then 409 until transfer | API tests |

## M3: Events and calendar, submission tracker, overlap warnings  (parallel split below)
| Task | Goal | Req | Acceptance | Verify |
|---|---|---|---|---|
| T3.1 | Events API: CRUD, range query, filters, cursor pagination, soft delete, `version` check | R9,R37,D6 | Given stale version, When PATCH, Then 409 with current doc | API tests |
| T3.2 | Statuses and categories: defaults seeded per group, CRUD, reassign-before-delete | R12,R13 | Given status in use, When delete, Then 409 until reassign | API + Playwright |
| T3.3 | Pure `calendarLayout` lib + Month view (multi-day bars, deadline markers, today, keyboard nav) | R10,R14,D2 | Given a 3-day event crossing DST change, When rendered, Then spans exactly 3 cells | table-driven unit tests + screenshot |
| T3.4 | Week view and Upcoming (agenda) view, viewer timezone labels | R10,D2 | Given all-day event in tz A, When viewed from tz B, Then still the same calendar date | unit tests |
| T3.5 | Event drawer/detail/form; countdown; pin; bookmark; filters/search | R11,R15,R16,R17,R18 | Given an event with deadlines, When opening it, Then details, countdown to next deadline, pin and bookmark all work | Playwright |
| T3.6 | **Submission tracker:** API (`/submission/links`, `/submission/checklist/:itemId`) + UI section in event drawer: link list with kind icons, default checklist template (Repo public, README, Demo video, Slides, Submitted on platform), progress bar, `submittedAt`, "Mark as Submitted?" prompt when 100% | R42,D13 | Given a `javascript:alert(1)` link, When adding, Then 400. Given two members ticking different items at once, When both save, Then both ticks persist with no 409. Given checklist 100%, When last item ticked, Then a prompt offers status Submitted (not automatic) | API tests incl. concurrent toggle; Playwright 2 contexts; screenshot |
| T3.7 | **Overlap/conflict warnings:** pure `findConflicts(events, candidate, {deadlineGapMinutes: 120})` in shared lib, `GET /events/conflicts`, non-blocking warning banner in event form, conflict badges on month/week/upcoming; (cross-group badges come in T8.1) | R48,D14 | Given two overlapping events, When saving the second, Then a warning lists the first and saving still works. Given all-day event and timed event on the same local day, When checked, Then they are reported as overlapping. Given deadlines 90 min apart, Then flagged; 3 h apart, not flagged | table-driven unit tests (incl. DST, all-day); Playwright; screenshot |

## M4: Realtime and activity
| Task | Goal | Req | Acceptance | Verify |
|---|---|---|---|---|
| T4.1 | Socket server: cookie auth, Origin check, authorized `join`, `emit` helper called after DB success | R19,D4 | Given non-member, When joining room, Then rejected | socket test |
| T4.2 | Client sync: socket → query-cache patch/invalidate; refetch on reconnect; dedupe by version | R19 | Given two sessions, When A adds event, Then B sees it ≤ 1 s | Playwright 2 contexts |
| T4.3 | Activity service (written in same code path as mutation) + feed UI with filters | R22 | Given event edit, When feed opens, Then "X updated Y" with time | API + Playwright |
| T4.4 | Conflict UI (409 → compare/reload) + presence + note-editing indicator | R20,R21 | Given A and B edit same event, When both save, Then second sees conflict dialog | Playwright 2 contexts |

## M5: Tasks and notes
| Task | Goal | Req | Acceptance | Verify |
|---|---|---|---|---|
| T5.1 | Tasks API + UI (board/list, assignees must be members, checklist %, overdue, mine) | R24 | Given non-member assignee id, When create, Then 400 | API + Playwright |
| T5.2 | Notes API + Tiptap UI, pin, search, event link, version conflict | R23,R20,D6 | Given search "idea", When typing, Then matches title/plaintext | API + Playwright |

## M6: Teams and skills
| Task | Goal | Req | Acceptance | Verify |
|---|---|---|---|---|
| T6.1 | Teams API: create/join/leave with atomic capacity, one team per event per user | R25,D8 | Given 1 slot left, When two join concurrently, Then one succeeds | concurrent API test |
| T6.2 | Teams UI + skill-based suggestions ("members who know React, Python") | R25,R26 | Given team looking for "ui", When viewing, Then members with that skill are suggested | Playwright |

## M7: Notifications and reminders
| Task | Goal | Req | Acceptance | Verify |
|---|---|---|---|---|
| T7.1 | Notification model, center UI, unread badge, real-time `notification:new` | R27 | Given new notification, When user online, Then badge increments live | Playwright |
| T7.2 | Reminder engine: job generation per (event, deadline, offset), tick, atomic claim, grace window, regeneration on date change | R28,D3 | Given two scheduler instances, When job is due, Then exactly one notification per member | concurrency test with fake clock |
| T7.3 | Prefs, per-group mute, smart suppression (skip registration reminders if status ≥ Registered; skip when Completed; digest when several fire together) | R28,R30 | Given status Registered, When registration deadline nears, Then no registration reminder | unit + API tests |
| T7.4 | Web Push and email channels, env-gated, dev uses Mailpit | R29 | Given SMTP unset, When reminder fires, Then in-app only, no error | API tests |

## M8: All Groups dashboard
| Task | Goal | Req | Acceptance | Verify |
|---|---|---|---|---|
| T8.1 | Dashboard API (one query over membership groupIds, range-bounded) + UI (merged calendar/upcoming/deadlines/my tasks, group colours, filter chips) + cross-group conflict badges (only across the viewer's own groups) | R31,R37,R48 | Given 3 groups, When filtering one off, Then its items disappear; user never sees groups they are not in. Given overlapping events in two of the user's groups, Then both show a conflict badge; a group the user is not in never contributes | API + Playwright |

## M9: Polish
| Task | Goal | Req | Acceptance | Verify |
|---|---|---|---|---|
| T9.1 | Theme polish, mobile bottom nav, drawers, 360 px layouts | R32,R33 | Given 375 px, When using every main view, Then no horizontal scroll, targets ≥ 44 px | browser agent screenshots |
| T9.2 | Command palette (Cmd+K), shortcuts, empty/loading/error states | R34 | Given Cmd+K, When typing group name, Then switches group | Playwright |
| T9.3 | Accessibility pass (axe, focus order, contrast, reduced motion) | R35 | Given axe scan, Then zero critical/serious | Playwright + axe |
| T9.4 | ICS export + tokenized subscribe feed (rotatable); PWA manifest/service worker | R39,R40 | Given feed URL, When opened in a calendar app, Then events and deadlines import | parse ICS in test |

## M10: Hardening and release
| Task | Goal | Req | Acceptance | Verify |
|---|---|---|---|---|
| T10.1 | Security + perf pass: header audit, rate-limit review, injection tests, `explain()` on hot queries with 10k seed | R36,R37,D7,D10 | Given hot queries, Then all use indexes (no COLLSCAN) | script output |
| T10.2 | Seed script, README, deploy guide (Docker host + Atlas), env docs | R38 | Given clean clone, When following README, Then app runs in < 5 min | fresh-clone run |
| T10.3 | Account deletion: anonymize content, remove memberships, owner transfer prompt | R41 | Given deleting an owner, Then blocked until transfer | API tests |

## M11: Optional extras (each needs your approval; R42 and R48 are core, in M3)
T11.1 prep-checklist templates (R43; can reuse the T3.6 checklist component) · T11.2 idea board with votes (R44) · T11.3 Discord/Slack webhook (R45) · T11.4 results/retro log (R46) · T11.5 availability poll (R47) · T11.6 URL import with SSRF protection (R49)

## Parallel split (M3 only, Balanced review)
Freeze first (T0.6): shared schemas, calendar types, REST contract. Shared fixtures: `packages/shared/fixtures/events.ts` plus MSW-style mock handlers in `apps/web/src/test/mocks`.
| Agent | Owns (disjoint) | Tasks |
|---|---|---|
| A (backend) | `apps/api/src/modules/events/**`, `modules/groups/statuses*` | T3.1, T3.2 |
| B (calendar UI) | `apps/web/src/features/calendar/**`, `lib/calendarLayout.ts` | T3.3, T3.4 |
| C (event detail UI) | `apps/web/src/features/events/**`, `apps/web/src/features/submission/**` | T3.5, T3.6 UI, T3.7 UI (after A,B merged) |
| A also owns | `apps/api/src/modules/events/{submission,conflicts}*` | T3.6 API, T3.7 API |
Only one agent edits shared files (`packages/shared/**`, router, query keys); others request changes through the plan.

## Traceability table
| Req | Task(s) | Verification |
|---|---|---|
| R1 | T1.1, T1.3 | API tests; Playwright signup |
| R2 | T1.1, T1.3 | refresh reuse test; Playwright session restore |
| R3 | T1.4 | Playwright profile edit + reload |
| R4 | T2.1, T2.3 | API; Playwright create group |
| R5 | T2.2, T2.3 | concurrent join test; Playwright link + code |
| R6 | T2.3 | Playwright switch w/o logout |
| R7 | T2.1, T2.5 | owner-leave 409 test |
| R8 | T2.4 | route-matrix test |
| R9 | T3.1, T3.5 | API; Playwright CRUD |
| R10 | T3.3, T3.4 | layout unit tests; screenshots |
| R11 | T3.5 | Playwright detail view |
| R12 | T3.2 | API; Playwright |
| R13 | T3.2 | in-use delete 409 test |
| R14 | T3.3, T3.4 | screenshot with deadline markers |
| R15 | T3.5 | unit test with fake clock |
| R16 | T3.5 | Playwright pin ordering |
| R17 | T3.5 | API per-user isolation test |
| R18 | T3.5 | API filter tests |
| R19 | T4.1, T4.2 | 2-context Playwright |
| R20 | T4.4, T3.1, T5.2 | 409 tests; conflict dialog screenshot |
| R21 | T4.4 | 2-context presence test |
| R22 | T4.3 | API + Playwright |
| R23 | T5.2 | API search; Playwright editor |
| R24 | T5.1 | API membership validation; Playwright |
| R25 | T6.1, T6.2 | concurrent join test |
| R26 | T1.4, T6.2 | skill normalization + suggestion tests |
| R27 | T7.1 | live badge Playwright |
| R28 | T7.2, T7.3 | fake-clock concurrency + suppression tests |
| R29 | T7.4 | env-gated channel tests |
| R30 | T7.3 | prefs/mute API tests |
| R31 | T8.1 | API scoping test; Playwright filters |
| R32 | T0.3, T9.1 | no-flash screenshot, both themes |
| R33 | T9.1 | 375 px screenshots |
| R34 | T9.2 | Playwright Cmd+K |
| R35 | T9.3 | axe report |
| R36 | T1.2, T10.1 | injection/CSRF/rate-limit tests |
| R37 | T0.6, T10.1 | explain() output at 10k seed |
| R38 | T0.1, T0.5, T10.2 | fresh-clone run |
| R39 | T9.4 | ICS parse test |
| R40 | T9.4 | Lighthouse PWA check |
| R41 | T10.3 | API tests |
| R42 | T3.6 | concurrent checklist test; javascript: URL rejection; Playwright 2 contexts |
| R43 | T11.1 | on approval |
| R44 | T11.2 | on approval |
| R45 | T11.3 | on approval |
| R46 | T11.4 | on approval |
| R47 | T11.5 | on approval |
| R48 | T3.7, T8.1 | findConflicts table tests (DST, all-day, 2 h gap); cross-group badge test |
| R49 | T11.6 | on approval, SSRF tests |

Domain traps D1-D14 map to tasks in analysis §13 ("Covered by" column).
