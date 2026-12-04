# PROJECT_MAP (read first; update when structure changes)
```
hackmate/
├─ .agent/{rules,workflows,skills}     agent config (rules short; detail in skills)
├─ docs/                               copy of pack files 01-05
├─ packages/shared/src/                Zod schemas, types, permissions.ts, realtime.ts, constants.ts, fixtures/
├─ apps/api/src/
│  ├─ app.ts, server.ts                app factory / process entry
│  ├─ config/env.ts                    Zod-validated env
│  ├─ db/{connect.ts,models/,indexes.ts}
│  ├─ middleware/                      auth, requireGroupMember, requireRole, validate, rateLimit, error
│  ├─ modules/                         auth, users, groups, invites, events, tasks, notes, teams,
│  │                                   notifications, activity, dashboard, ics  ({routes,service,schema}.ts)
│  ├─ realtime/{socket.ts,emit.ts,presence.ts}
│  ├─ jobs/{scheduler.ts,reminders.ts}
│  └─ test/                            integration tests, helpers
├─ apps/web/src/
│  ├─ main.tsx, app/{router,providers}.tsx
│  ├─ components/ui/                   design-system primitives
│  ├─ features/                        auth, groups, calendar, events, tasks, notes, teams,
│  │                                   notifications, activity, dashboard, profile, sync
│  ├─ lib/{api.ts,socket.ts,time.ts,theme.ts,calendarLayout.ts}
│  └─ styles/tokens.css
├─ e2e/                                Playwright tests
├─ Dockerfile, docker-compose.yml, .env.example, README.md
└─ STATE.md, DECISIONS.md, LESSONS.md, PROJECT_MAP.md
```
Entry points: api `apps/api/src/server.ts`; web `apps/web/src/main.tsx`; contracts `packages/shared/src/index.ts`.
(Starter map: the agent updates it as files are created.)
