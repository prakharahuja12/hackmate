---
name: ui-design-system
description: Visual design system for HackMate: Notion/Linear/Google-Calendar-inspired premium look, design tokens, light/dark themes, spacing, typography, motion, responsive and accessibility rules, required UI states. Use whenever you create or restyle any screen or component, and before marking any UI task done.
---
# HackMate UI system
Read the `frontend-design` guidance if available in the environment; otherwise follow this.

## Principles
Calm, dense-but-airy, content first. Neutral surfaces, one accent colour per group (group colour tints chips, calendar bars, sidebar dot). Subtle borders over heavy shadows. Linear-style keyboard-first details; Notion-style clean typography; Google-Calendar-clear grids.

## Tokens (CSS variables in `styles/tokens.css`, mapped in Tailwind config; no hex in components)
- Surfaces: `--bg`, `--surface`, `--surface-2`, `--border`; text: `--text`, `--text-muted`; accent: `--accent`; semantic: success/warn/danger; status colours defined per group.
- Dark theme via `[data-theme='dark']`; an inline script in `index.html` sets it before paint (system preference by default, user override persisted).
- Radius 8-12 px, spacing scale 4 px multiples, one font family via fontsource (no CDN), tabular numbers for dates/countdowns.

## Layout
Desktop: left sidebar (group switcher, nav, groups list) + main + optional right drawer for event details. Mobile: top bar + bottom nav (Calendar, Tasks, Notes, Activity, More), full-screen drawers, FAB for "add event". No horizontal scroll at 360 px; touch targets ≥ 44 px.

## Required on every view
Loading skeleton, empty state with a clear action, error state with retry, focus-visible ring, keyboard operability, `prefers-reduced-motion` respected, contrast AA in both themes. Motion: 120-180 ms ease-out, never blocking.

## Verification
Browser agent screenshots: light + dark, 375 px + 1280 px, saved as `artifacts/<M>/<screen>-<theme>-<width>.png`. Self-critique each screenshot against these rules before reporting.
