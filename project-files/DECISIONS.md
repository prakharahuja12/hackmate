# DECISIONS (one line each: choice, reason, date; do not reopen without new evidence)
- Monorepo pnpm workspaces with shared Zod contracts (compile-time safety for agents).
- Express + Socket.IO + Mongoose API; React + Vite SPA; one Docker image, same origin (cookies/sockets without CORS).
- Auth: argon2id (bcrypt fallback if native build fails), access+rotating refresh tokens in httpOnly cookies.
- Event status is group-shared; bookmarks are personal.
- Reminders: Mongo job collection, atomic claim, no Redis.
- Notes: version-checked saves (409), not live co-typing; Yjs is future work.
- Calendar: custom build on date-fns; FullCalendar only with approval.
- Submission tracker and overlap warnings promoted to core (user request); overlap warnings are non-blocking; status Submitted is suggested, never auto-set; checklist toggles bypass event version via atomic array updates.
