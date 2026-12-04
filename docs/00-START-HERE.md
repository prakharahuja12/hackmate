# HackMate → Antigravity pack

Everything Antigravity needs to build HackMate with few mistakes. Folder names (`.agent/rules`, `.agent/workflows`, `.agent/skills`) and settings names can change between Antigravity versions: confirm against current Antigravity docs before relying on them.

## Contents
| File | Purpose |
|---|---|
| `01-PROJECT-ANALYSIS.md` | Full analysis: requirements R1-R49 (core = R1-R42 and R48), stack, architecture, data model, risks, domain traps, roadmap |
| `02-MASTER-BRIEF.md` | First prompt to paste into Antigravity |
| `03-MILESTONES-AND-TASKS.md` | Milestone 0 bootstrap, tasks with Given/When/Then, traceability table, parallel split |
| `04-VERIFICATION-PROTOCOL.md` | How the agent proves each milestone works |
| `05-RECOMMENDED-SKILLS.md` | Skills to create, with priority |
| `project-files/` | Copy into the repo root: `.agent/` rules, workflows, 6 ready skills, `PROJECT_MAP.md`, `STATE.md`, `DECISIONS.md`, `LESSONS.md`, `.env.example` |

## How to use
1. Create an empty repo `hackmate`. Copy the *contents* of `project-files/` into its root (keep the `.agent/` folder).
2. Open it in Antigravity. Use Planning mode with your strongest model for the first prompt.
3. Paste `02-MASTER-BRIEF.md`. The agent must reply with an implementation plan and task list and WAIT for your approval.
4. Approve, then go milestone by milestone (M0 to M10). Each milestone ends with a walkthrough artifact containing evidence.
5. If the agent drifts or fails, tell me what happened and I will add a rule for it (improvement loop).

## Defaults I applied (you skipped the profile questions)
- Stack: chosen by me, with reasons (you only mandated MongoDB)
- Project size: medium-large (full app, many modules) → full pack, file output
- Review level: **Balanced** (approval for the plan, new dependencies, schema changes, destructive actions; otherwise proceed and report per milestone)
- No existing rules/skills conventions; no past agent failures reported yet

## Profile block (paste into future chats)
```
Stack: TypeScript everywhere; pnpm workspaces monorepo; React + Vite + Tailwind (web); Node + Express + Mongoose + Socket.IO (api); MongoDB (Atlas in prod, Docker locally); Zod shared contracts; Vitest/Supertest/Playwright; single Docker image deploy.
Past agent failures: none reported yet
Conventions: .agent/rules, .agent/workflows, .agent/skills (defaults from this pack)
Size: medium-large (full app)
Output: files (zip)
Review: Balanced
```
