# Recommended skills for Antigravity (HackMate)

Create in this order. Items 1-6 are already written in `project-files/.agent/skills/`. Items 7-9 are recommended but not written yet (say the word and I will write them).

| # | Name | Why this project needs it | Trigger (pushy) | Contents | Priority |
|---|---|---|---|---|---|
| 1 | `group-access-control` | Multi-tenant groups: one missed `groupId` filter leaks data | Any endpoint, query, socket handler or invite change | Pipeline order, `scoped()` helper, 404 rule, invite security, route-matrix test | Must |
| 2 | `hackmate-conventions` | Keeps agents consistent across web/api/shared | Any code written or moved in the repo | Layout, error format, query keys, pagination, commit style | Must |
| 3 | `calendar-time-handling` | Calendars fail on DST, all-day and timezone edge cases | Any date, deadline, calendar view, countdown, ICS code | Storage rules, pure layout functions, required test cases, fallback | Must |
| 4 | `realtime-sync` | Realtime is a core requirement and easy to get subtly wrong | Any mutation or socket/presence work | Rooms, emit-after-commit, cache patching, reconnect, conflicts | Must |
| 5 | `ui-design-system` | "Premium Notion/Linear look" is a headline requirement | Any screen/component work; before closing UI tasks | Tokens, themes, layout, required states, screenshot checklist | Must |
| 6 | `reminders-engine` | "Smart reminders" must not duplicate or miss | Any reminder/notification/scheduler/status change | Job model, atomic claim, catch-up, suppression, tests | Should (needed by M7) |
| 7 | `mongo-schema-and-indexes` | Index gaps and unbounded arrays hurt at scale | Any model, query or migration change | Index checklist per access pattern, caps, `explain()` script, safe migration steps | Should |
| 8 | `browser-qa` | Evidence-based UI verification and 2-context realtime tests | Finishing any UI task or milestone | Playwright/browser-agent recipes, screenshot naming, axe scan | Should |
| 9 | `deploy-docker-atlas` | "Easy to deploy" is a requirement | Any Dockerfile, env, CI or release work | Multi-stage build, env docs, Atlas setup notes, health checks, rollback | Nice-to-have (needed M10) |

Also have the agent create skills on its own (rules say: when the same research/fix happens twice). Likely candidates: `tiptap-notes-integration`, `socketio-cookie-auth`, `argon2-install-issues`.

**Most important first:** 1, 2, 3 before M2/M3; 4 before M4; 5 before M0 T0.3; 6 before M7.
