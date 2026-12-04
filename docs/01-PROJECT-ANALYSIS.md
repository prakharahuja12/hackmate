# HackMate: Project Analysis

## 1. Summary
HackMate is a multi-group, real-time collaborative planner for hackathons, coding contests, workshops and tech events. A single user account belongs to many groups (friend circles, college clubs, communities); each group owns a shared calendar, notepad, tasks, teams and activity feed. An "All Groups" dashboard merges everything across the user's groups. Target users: students and hackathon communities who today juggle WhatsApp/Discord messages, spreadsheets and personal calendars.

## 2. Goals and success criteria
| # | Measurable "done" condition |
|---|---|
| G1 | New user signs up, creates a group, shares an invite link, a second user joins; both see the same event within ~1 s of creation (Playwright, two browser contexts) |
| G2 | Non-member gets 404 on 100% of group-scoped endpoints (generated route-matrix test) |
| G3 | A reminder fires exactly once per (event, deadline, offset), also with two API instances and after a restart |
| G4 | `docker compose up` on a clean clone yields a working app in under 5 minutes |
| G5 | List endpoints p95 under 200 ms locally with a 10k-event seed; all list endpoints paginated and indexed |
| G6 | Main views usable at 360 px width; axe accessibility scan has no critical/serious violations |
| G7 | `pnpm check` finishes in about 30 s; CI runs check, API tests, build |

## 3. Scope
**In scope (core):** R1-R42 and R48 below (R42 submission tracker and R48 overlap warning were promoted to core at your request).
**Suggested extras (my additions, build only after core and your approval):** R43-R47, R49.
**Out of scope:** native mobile apps, public event marketplace/discovery, payments, file/image uploads (avatars are colour+initials), end-to-end encrypted notes, enterprise SSO, multi-language UI.
**Future:** Yjs CRDT co-editing for notes, Mongo-backed Socket.IO adapter for multi-instance realtime, OAuth login (Google/GitHub), organizer-published public calendars.

## 4. Users and core flows
1. **Onboard:** sign up → land on empty dashboard → "Create group" or "Join with code" → first-run tips.
2. **Create and invite:** create group → customize name/emoji/colour → generate invite (link + 8-10 char code, optional expiry/max uses) → share.
3. **Join:** open invite link (logged out → sign up/login → auto-join) or paste code → preview group → join → switch into it.
4. **Track a hackathon:** add event (dates, deadlines, link, location, category) → status flows To Register → Registered → Team Formation → Participating → Submitted → Results Awaited → Completed → everyone sees updates live, activity feed records who did what, reminders fire.
5. **Collaborate:** create tasks and assign members; write shared notes; form a team for an event using members' skills.
6. **Plan across groups:** All Groups dashboard shows next deadlines, my tasks and upcoming events colour-coded by group; filter by group.
7. **Switch groups:** sidebar/top switcher or Cmd+K, no logout; last active group remembered.

## 5. Functional requirements (IDs for traceability; M=Must, S=Should, C=Could)
**Account and groups**
- R1 (M) Sign up with email, password, display name
- R2 (M) Log in/out; session persists; refresh-token rotation; logout revokes
- R3 (M) Profile: name, avatar colour, bio, timezone, theme, change password
- R4 (M) Create group (name, description, emoji, colour)
- R5 (M) Join by invite link or code; invites support expiry, max uses, revoke
- R6 (M) Group switcher without logout; URL-scoped `/g/:groupId`; last-active remembered
- R7 (M) Roles owner/admin/member; manage members, leave group, transfer ownership
- R8 (M) Group-scoped access control: non-members get 404, role checks server-side

**Calendar**
- R9 (M) Event CRUD: any member creates/edits; delete by creator or admin; soft delete
- R10 (M) Month, week and upcoming views
- R11 (M) Event detail: description, registration link, deadlines, location (online/offline/hybrid), category, prize, team size
- R12 (M) Categories: defaults (Hackathon, Contest, Workshop, Meetup, Webinar, Other) + custom per group
- R13 (M) Statuses: 7 defaults + customizable per group (add, rename, recolor, reorder; deleting an in-use status requires reassignment)
- R14 (M) Deadlines (registration, submission, results, custom) appear as markers on the calendar
- R15 (M) Event countdown (to next deadline or start)
- R16 (M) Pinned events (group-level)
- R17 (M) Bookmarks (personal)
- R18 (S) Filter/search by status, category, text

**Realtime and activity**
- R19 (M) Real-time propagation of events, tasks, notes, members, activity within ~1 s
- R20 (M) Optimistic concurrency (version field), 409 conflict with clear UI
- R21 (S) Presence: who is online in the group, who is editing a note
- R22 (M) Activity feed: who added/updated/deleted what, filterable

**Collaboration tools**
- R23 (M) Shared notepad: multiple notes, rich text, pin, search, optional event link
- R24 (M) Tasks: assignees, due date, status (todo/doing/done), checklist progress, optional event link, filters (mine/overdue)
- R25 (M) Team formation per event: create/join/leave team, open slots, "looking for" skills
- R26 (M) Member skills on profile; skill-based team suggestions

**Notifications**
- R27 (M) In-app notification center with unread count, real-time delivery
- R28 (M) Smart reminders for event start, registration, submission, results deadlines
- R29 (S) Web Push and email delivery channels
- R30 (M) Notification preferences (per channel/offset) and per-group mute

**Dashboard and UX**
- R31 (M) All Groups dashboard: merged upcoming events, deadlines, my tasks; colour-coded; group filter
- R32 (M) Light/dark/system theme, persisted, no flash on load
- R33 (M) Responsive, mobile-first navigation (bottom bar), touch targets ≥ 44 px
- R34 (S) Premium polish: empty/loading/error states, command palette, keyboard shortcuts
- R35 (M) Accessibility WCAG 2.1 AA basics (focus, contrast, labels, keyboard calendar nav)

**Platform**
- R36 (M) Secure auth and API hardening (see Domain traps)
- R37 (M) Pagination, indexes, scale target G5
- R38 (M) One-command deploy: Docker, compose, env validation, `/healthz`, seed, README
- R39 (S) ICS export and tokenized subscribe feed per group
- R40 (C) PWA installable
- R41 (S) Account deletion and data handling
- R42 (M) Submission tracker on each event: links (repo, demo, deck, video, Devpost/platform, other; max 10, http/https only), shared checklist with progress %, submitted timestamp; any member can tick items without edit conflicts; prompts (never auto-sets) status Submitted when the checklist is complete
- R48 (M) Overlap and conflict warning: when saving or viewing an event, show non-blocking warnings for (a) time overlap with other events in the group, (b) two deadlines within 2 hours of each other, and (c) conflicts across the user's other groups on the All Groups dashboard (badge on conflicting items)

**Suggested extras (creative additions for hackathon communities; R42 and R48 are now core, listed above)**
- R43 (C) Prep-checklist templates (e.g. "Hackathon in 48 h": idea, team, repo, slides, demo video)
- R44 (C) Idea board with voting inside a group
- R45 (C) Discord/Slack incoming-webhook for group reminders
- R46 (C) Results and retrospective log (placement, prize, lessons) → "wins" history
- R47 (C) Availability poll ("which weekend works?")
- R49 (C) Import event from URL via metadata. Deferred unless approved: SSRF risk

## 6. Non-functional requirements
- **Security:** argon2id password hashing, httpOnly+Secure+SameSite cookies, CSRF header check, Helmet, rate limits on auth and join, Zod validation on every input, no raw `req.body` into queries, secrets only via env.
- **Privacy:** minimal PII (email, name); email never shown to group members unless they share it (display name only); account deletion path.
- **Performance:** compound indexes per access pattern; cursor pagination; calendar fetches by date range only; client caches with TanStack Query; no N+1 populate loops.
- **Accessibility:** WCAG 2.1 AA basics, reduced-motion respected, full keyboard navigation of the calendar.
- **Scalability:** stateless API except sockets and scheduler; scheduler uses atomic claims so N instances are safe; documented path to Socket.IO Mongo adapter.
- **Cost:** MongoDB Atlas free tier + one small container host should suffice.
- **Observability:** structured logs (pino) with request IDs, `/healthz`, error boundary on web.

## 7. Recommended tech stack
| Layer | Choice | Why | Alternative |
|---|---|---|---|
| Language | TypeScript (strict) everywhere | Shared contracts, compile-time errors catch agent mistakes | none |
| Monorepo | pnpm workspaces | Shared package without publishing; fast installs | npm workspaces |
| Web | React + Vite | Fast dev loop; SPA fits app behind login; easy to serve from API | Next.js (rejected: needs separate realtime server, harder single-deploy) |
| Routing | React Router (declarative/data mode, not framework mode) | URL-scoped groups, nested layouts | TanStack Router |
| Server state | TanStack Query | Cache + invalidation maps perfectly onto socket events | SWR |
| UI | Tailwind CSS + Radix primitives (shadcn-style components copied into repo) + lucide icons | Accessible primitives, Notion/Linear look, no heavy kit | Mantine, MUI (rejected: harder to get Linear look) |
| Calendar | Custom build on date-fns (+ tz support) | Full control of Linear-style visuals; deadline markers; spanning bars | FullCalendar (fallback if custom week view exceeds budget) |
| Notes editor | Tiptap (ProseMirror) | Notion-like editing; stored as JSON + plaintext | Markdown textarea + preview (fallback) |
| Command palette | cmdk | Cmd+K group switch and actions | custom |
| Forms | react-hook-form + Zod resolver | Shared schemas client/server | none |
| API | Node + Express + TypeScript | Mature, simple, easy for agents to get right | Fastify |
| DB | MongoDB + Mongoose | Required by you; schema + indexes + hooks | native driver |
| Realtime | Socket.IO | Rooms per group, auto-reconnect, cookie auth | SSE (one-way only) |
| Validation | Zod in `packages/shared` | One source of truth | Valibot |
| Auth | Email+password, argon2id (bcrypt fallback), short-lived access JWT + rotating opaque refresh token, both in httpOnly cookies | No tokens in localStorage; revocable | Auth provider (adds cost/lock-in) |
| Reminders | In-process scheduler tick + MongoDB job collection with atomic claim | No Redis needed; multi-instance safe | BullMQ + Redis |
| Push/email | web-push (VAPID), Nodemailer (SMTP) | Optional channels, env-gated | Provider SDKs |
| Tests | Vitest, Supertest + mongodb-memory-server, Playwright | Unit, API, E2E + browser agent evidence | Jest |
| Deploy | Multi-stage Dockerfile, docker-compose (api+mongo+mailpit), Atlas in prod | One image, same origin | Split hosting (needs CORS/cookie tuning) |

## 8. Architecture
```
Browser (React SPA, PWA-ready)
   │  REST /api/v1/*   (cookies)        WebSocket /socket.io (cookie auth)
   ▼
Express API ── modules: auth, users, groups, invites, events, tasks, notes,
   │            teams, notifications, activity, dashboard, ics
   ├── middleware: auth → requireGroupMember → requireRole → validate(Zod)
   ├── realtime: emit AFTER successful DB write to room `group:{id}` / `user:{id}`
   ├── scheduler: tick every ~30 s → claim due reminderJobs → fan out notifications
   ▼
MongoDB (Atlas)
```
**Permission matrix** (in `packages/shared/permissions.ts`, enforced server-side, mirrored in UI for hiding buttons only):
| Action | Member | Admin | Owner |
|---|---|---|---|
| View group data, add/edit events, tasks, notes, teams, pin, bookmark | ✓ | ✓ | ✓ |
| Delete event/task/note | own only | any | any |
| Manage statuses/categories, invites, rename group | ✗ | ✓ | ✓ |
| Change roles, remove members | ✗ | members only | ✓ |
| Transfer ownership, delete group | ✗ | ✗ | ✓ |
| Leave group | ✓ | ✓ | only after transfer |

**Data model** (all group-scoped docs carry `groupId`; all have `createdAt/updatedAt`; IDs are ObjectId; dates are UTC `Date`)
| Collection | Key fields | Indexes |
|---|---|---|
| users | email (lowercase), passwordHash, displayName, avatarColor, bio, timezone, skills[≤30], themePref, notificationPrefs, lastActiveGroupId, deletedAt | unique email |
| refreshTokens | userId, familyId, tokenHash, expiresAt, revokedAt, replacedBy | tokenHash; TTL on expiresAt |
| groups | name, description, emoji, color, ownerId, statuses[{key,label,color,order}], categories[{key,label,color}], reminderOffsets, icsTokenHash, memberCount | none beyond _id |
| memberships | groupId, userId, role, joinedAt, muted | unique (groupId,userId); (userId) |
| invites | groupId, code, expiresAt, maxUses, useCount, revokedAt, createdBy | unique code; (groupId) |
| events | groupId, title, description, categoryKey, statusKey, startAt, endAt, allDay, timezone, location{mode,text,url}, registrationUrl, deadlines[{id,kind,at,label}≤10], prize, teamSizeMin/Max, tags[], pinned, submission{links[{id,kind,label,url}]≤10, checklist[{id,text,done,doneBy,doneAt}]≤30, submittedAt}, createdBy, updatedBy, version, deletedAt | (groupId,deletedAt,startAt); (groupId,pinned); (groupId,"deadlines.at") |
| eventUserStates | userId, eventId, groupId, bookmarked | unique (userId,eventId) |
| tasks | groupId, eventId?, title, assigneeIds[], dueAt, status, checklist[], createdBy, version | (groupId,status,dueAt); (assigneeIds,dueAt) |
| notes | groupId, eventId?, title, content(JSON), plainText, pinned, version | (groupId,pinned,updatedAt); text index (title,plainText) |
| teams / teamMembers | teams: groupId, eventId, name, maxSize, lookingForSkills[]; teamMembers: teamId, eventId, userId | unique teamMembers (eventId,userId) |
| activities | groupId, actorId, type, entityType, entityId, summary, createdAt | (groupId,createdAt desc); TTL optional |
| notifications | userId, groupId, type, title, body, link, dedupeKey, readAt | unique (userId,dedupeKey); (userId,readAt,createdAt) |
| reminderJobs | groupId, eventId, deadlineId?, kind, offsetMinutes, fireAt, status, claimedAt, claimedBy, dedupeKey | unique dedupeKey; (status,fireAt) |
| pushSubscriptions | userId, endpoint, keys | unique endpoint |

**REST surface** (prefix `/api/v1`; group routes under `/groups/:groupId/...` all pass `requireGroupMember`)
`POST /auth/{signup,login,logout,refresh}` · `GET|PATCH /me`, `POST /me/password`, `DELETE /me` · `GET|POST /groups`, `GET|PATCH|DELETE /groups/:id`, `POST /groups/join`, `GET /invites/:code` (minimal preview) · `.../invites`, `.../members`, `.../transfer-ownership` · `.../events` (+ `/:eventId`, `/pin`, `/bookmark`, `/conflicts?startAt&endAt&excludeId`, `/submission/links`, `/submission/checklist/:itemId`) · `.../tasks` · `.../notes` · `.../events/:eventId/teams` · `.../activity` · `GET /dashboard/{events,tasks,deadlines}` · `GET /notifications`, `POST /notifications/read`, `PUT /me/notification-prefs`, `POST /push/subscribe` · `GET /groups/:id/calendar.ics?token=` · `GET /healthz`.
**Realtime events** (typed in shared): `event|task|note|team:created|updated|deleted`, `event:submission` (link/checklist change), `member:joined|left|role`, `group:updated`, `activity:new`, `presence:update`, `note:editing`, `notification:new` (to `user:{id}`). Payload is small `{type, groupId, entityId, version, actorId}`; client patches or invalidates the query cache; on reconnect client refetches active queries.

**Folder structure:** see `project-files/PROJECT_MAP.md`.

## 9. Risks and failure points (agent-specific)
| Risk | Mitigation |
|---|---|
| Hallucinated packages or API options | Rule: verify in registry/lockfile/docs; new deps need justification and approval |
| Wrong versions / config style mismatches (Tailwind, React Router, Express, Mongoose, Socket.IO majors differ) | Version and docs plan (§12); read official docs for the installed major; record in DECISIONS.md |
| Auth built insecurely (tokens in localStorage, no rotation) | Fixed design in §7; `group-access-control` skill; security review task T10.1 |
| Realtime works in demo but breaks on reconnect or permissions | `realtime-sync` skill; E2E with two contexts incl. offline/reconnect and removal from group |
| Calendar logic bugs (DST, all-day, multi-day spans) | `calendar-time-handling` skill; pure functions with table-driven tests |
| Mongo tests need a binary download (network) | Fallback `MONGODB_URI_TEST` against Docker mongo; log in LESSONS.md |
| Agent over-builds extras and never finishes core | R43-R47 and R49 gated on approval; milestone order; "smallest change" rule |
| UI looks generic | `ui-design-system` skill + tokens in M0 + browser-agent screenshot review per milestone |
| Retry loops on flaky tooling | 2-attempt / 20-minute budget then stop and report |

## 10. Assumptions and open questions
**Assumptions (correct me):**
1. Event status is **shared per event within the group** (one status for the group); personal state is limited to bookmarks. Per-member participation is covered by teams.
2. Any member may add/edit events, tasks, notes; deletion limited as per the permission matrix.
3. Email+password only for MVP; OAuth later.
4. Invite grants Member role only; admins promote.
5. Notes: last-write-wins prevented by version check + 409 (not live co-typing); Yjs later.
6. English only, single deployment, one API instance at launch.
7. Email sending and Web Push are optional, enabled by env vars.
8. Hosting: any container host (Render/Railway/Fly) + MongoDB Atlas.
**Open questions** (defaults in brackets): custom domain? [no]; need email verification and password reset at launch? [password reset yes, verification later: needs SMTP]; expected group size? [≤ 50 members]; want public read-only group calendars? [no].

## 11. Requirement IDs
See §5. Every R maps to a task and a verification in `03-MILESTONES-AND-TASKS.md`.

## 12. Version and docs plan (all versions: verify at setup from registry/official docs; never trust memory)
| Dependency | Read before use | Note |
|---|---|---|
| Node.js (LTS), pnpm | nodejs.org release schedule, pnpm docs | pin via `engines` + `.nvmrc` |
| TypeScript | typescriptlang.org tsconfig reference | strict on |
| React, Vite | react.dev, vite.dev guide | use official `create-vite` scaffold |
| React Router | reactrouter.com docs for installed major | use declarative/data mode, avoid framework mode |
| TanStack Query | tanstack.com/query docs for installed major | |
| Tailwind CSS | tailwindcss.com docs for installed major | config style differs between majors; follow the Vite install guide |
| Radix UI / shadcn-style | radix-ui.com, ui.shadcn.com | copy components, do not add a UI kit |
| Express, Mongoose, MongoDB driver | expressjs.com, mongoosejs.com docs for installed major | check async error handling behavior for the Express major |
| Socket.IO | socket.io docs (server + client, same major) | cookie auth, rooms |
| Zod | zod.dev for installed major | API differs between majors |
| argon2 (or bcrypt) | package README | native build; fallback recorded in DECISIONS.md |
| date-fns (+ tz helpers) | date-fns docs | do not mix with Moment/Dayjs |
| Tiptap | tiptap.dev docs | extensions must match core major |
| cmdk | github.com/pacocoursey/cmdk | |
| Vitest, Supertest, mongodb-memory-server | official docs | |
| Playwright | playwright.dev | install browsers via official command |
| web-push, nodemailer | package READMEs | env-gated |
| vite-plugin-pwa | docs | Could-have |

## 13. Domain traps and mitigations
| # | Trap | Mitigation | Covered by |
|---|---|---|---|
| D1 | **Cross-group data leak (IDOR):** fetching by `_id` without `groupId`; non-members enumerating | Every query goes through `scoped(groupId)` helper; `requireGroupMember` returns 404; generated route-matrix test | T2.4 |
| D2 | **Timezones/DST/all-day:** events shifting a day; deadline at 23:59 local | Store UTC + IANA tz; all-day events stored as local date range with tz; render in viewer tz with explicit label; DST table-driven tests | T3.3, T3.4 |
| D3 | **Duplicate or missed reminders** across restarts/instances; reminders for finished tasks | Unique `dedupeKey`; atomic `findOneAndUpdate` claim; grace-window catch-up; regenerate jobs when dates change; suppress by status | T7.2, T7.3 |
| D4 | **Socket auth bypass / stale rooms:** joining any group room; removed member keeps receiving events | Authorize `join` via membership lookup; on removal force-leave and disconnect from room; emit only after DB success | T4.1, T2.5 |
| D5 | **Invite abuse:** guessable codes, unlimited reuse, probing | Crypto-random codes, expiry, maxUses (atomic increment), revoke, rate limit, generic errors, idempotent join | T2.2 |
| D6 | **Concurrent edit clobbering** (events, notes) | `version` field; update `where version = n`; 409 with latest copy; UI merge prompt | T3.1, T5.2, T4.4 |
| D7 | **NoSQL injection / mass assignment** | Zod `.strict()` schemas; build queries from parsed values only; reject keys starting with `$`; whitelist update fields | T1.2, T10.1 |
| D8 | **Membership edge cases:** last owner leaves; removed member's tasks/teams orphaned; join race on full team | Owner must transfer first; removal cleans assignees and teamMembers; atomic conditional update + unique (eventId,userId) | T2.5, T6.1 |
| D9 | **Cookie/CSRF mistakes** | SameSite=Lax, custom header required on mutations, Origin check for sockets and mutations, no tokens in JS-readable storage | T1.2 |
| D10 | **Mongo pitfalls:** unbounded arrays, missing indexes, string vs ObjectId compares, N+1 populates | Array caps in schemas, index list in §8 checked by `explain` test on 10k seed, ids parsed once at the edge | T0.6, T10.1 |
| D11 | **SSRF in URL import / link previews** | Not built in MVP (R49 deferred); if approved: allow-list schemes, block private IPs, timeout, size cap | T11.6 |
| D12 | **Theme flash / hydration mismatch** | Inline script sets `data-theme` before render | T0.3 |
| D13 | **Unsafe submission links** (`javascript:` URLs, tab-nabbing) and **checklist races** (two members ticking at once cause 409s or lost ticks) | Zod allows only http/https; render with `rel="noopener noreferrer"`; checklist toggles use targeted atomic updates (`arrayFilters`) without requiring the event `version` | T3.6 |
| D14 | **Wrong overlap results:** all-day vs timed events, DST, cross-group leaks | Overlap uses tz-aware UTC ranges via `findConflicts()` pure function; all-day expands to local day bounds; cross-group check only over the viewer's membership groups | T3.7, T8.1 |

## 14. Phased roadmap (each milestone runnable and verifiable)
| M | Outcome |
|---|---|
| M0 | Bootstrap + walking skeleton: web → API → Mongo "connected" page, CI, Docker, frozen contracts |
| M1 | Auth + profile |
| M2 | Groups, invites, members, switcher, access control |
| M3 | Events and calendar (month/week/upcoming, statuses, pin, bookmark, countdown, submission tracker, overlap warnings) |
| M4 | Realtime sync + activity feed + conflicts + presence |
| M5 | Tasks + notepad |
| M6 | Teams + skills |
| M7 | Notifications + smart reminders (+ push/email) |
| M8 | All Groups dashboard |
| M9 | Polish: theme, mobile, command palette, a11y, ICS, PWA |
| M10 | Hardening, perf, seed, deploy docs, account deletion |
| M11 | Optional extras, each approved individually |
