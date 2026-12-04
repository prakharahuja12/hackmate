---
description: Implement one task with tests and evidence
---
1. Confirm the task's acceptance criteria and requirement IDs. Check LESSONS.md for related fixes.
2. Write the failing test first (API test, unit test, or Playwright).
3. Implement the smallest change that passes. Use official scaffolds/generators where available.
4. Run scoped tests and lint, then `pnpm check`. Fix before moving on.
5. For UI: browser-agent check in light + dark at 375 and 1280 px; save screenshots to artifacts/<milestone>/.
6. Commit (one commit per task, clear message). Update STATE.md.
7. At milestone end: run `pnpm test:api`, `pnpm test:e2e`, `pnpm build`; post walkthrough artifact with traceability rows.
Budget: 20 minutes or 2 failed fixes, then stop and report.
