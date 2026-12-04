# Verification protocol

## Commands
| Command | When | What |
|---|---|---|
| `pnpm check` | after every task (scoped: `pnpm --filter <pkg> test <file>`) | lint + typecheck + unit tests, ~30 s |
| `pnpm test:api` | milestone end | Supertest + mongodb-memory-server (fallback: `MONGODB_URI_TEST` on Docker mongo if the binary download is blocked) |
| `pnpm test:e2e` | milestone end | Playwright, includes two-context realtime tests |
| `pnpm build` | milestone end | production build of web + api |
| `docker compose up --build` | M0, M10, any Docker change | smoke test the single image |

## Test-first targets (write the failing test before the code)
Permission matrix and route-matrix authz (T2.4), invite concurrency (T2.2), calendar layout and DST (T3.3/T3.4), `findConflicts` (T3.7), submission link validation and concurrent checklist toggles (T3.6), version conflicts (T3.1), reminder claim and suppression (T7.2/T7.3), team capacity race (T6.1).

## Browser-agent checks (attach screenshots/recordings as artifacts)
Name files `artifacts/<milestone>/<screen>-<theme>-<width>.png`, e.g. `M3/month-dark-375.png`. Every UI task: light and dark, 375 px and 1280 px.
| Milestone | Click-through |
|---|---|
| M1 | Sign up → logout → login → edit profile → reload; wrong password shows an inline error |
| M2 | Create group → copy invite → second browser profile joins by link, third by code → switch groups → non-member visits group URL, sees "not found" |
| M3 | Add hackathon with 2 deadlines → appears in month, week, upcoming → change status → pin → bookmark → filter → add overlapping event and see the warning → add repo/demo links (a `javascript:` link is rejected) → two contexts tick different checklist items simultaneously, both persist → at 100% the "Mark as Submitted?" prompt appears |
| M4 | Two contexts: A edits, B sees live; B goes offline and online, state reconciles; A removed from group stops receiving updates; conflict dialog |
| M5 | Create/assign task, check items, see progress; write note with link, search it |
| M6 | Create team, second user joins until full, third is refused |
| M7 | Set reminder offsets short in test mode, advance fake clock, notification appears once; mute group, none appears |
| M8 | Three groups with events, dashboard shows all colour-coded, filter chips work |
| M9 | Cmd+K switch, mobile nav, theme toggle, axe scan |
| M10 | Fresh clone follows README; seed data loads; `explain` shows no COLLSCAN |

## Milestone acceptance (walkthrough artifact must contain)
1. Task list with each task's status and commit hash
2. Traceability rows completed (copied from `03-MILESTONES-AND-TASKS.md`)
3. Output of `pnpm check`, `pnpm test:api`, `pnpm test:e2e`
4. Screenshots/recordings listed above
5. New entries in `DECISIONS.md` / `LESSONS.md`, updated `STATE.md` and `PROJECT_MAP.md`
6. Open questions or deviations, if any
