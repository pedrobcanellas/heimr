# Changelog

## 2.1.0-beta.1

- Add an editable example World based on Heimr itself, without replacing existing projects.
- Add optional Help & feedback, getting-started instructions and a public GitHub Issues link with privacy and backup guidance.
- Publish main automatically after the complete verification workflow passes; keep manual dispatch available on main.

## 2.0.0-beta.1 (release candidate)

- Searchable repository paths, explicit source file capture at pinned revisions, and project memory.
- Searchable context selection, exact character/byte counts, and advisory budgets without truncation.
- Structured session handoff; optional architecture and repository metadata in exports and profiles.
- Reviewable folder-based canvas suggestions; links to external AI tools with manual transfer only.
- No backend, automatic AI calls, or dependency graph analysis.

## 1.0.0-rc.8

- Add transactional IndexedDB storage and one-time migration from LocalStorage; retain the legacy snapshot.
- Keep a limited storage fallback for restricted environments; protect against stale writes and prevent silent fallback when a known migrated database is unavailable.
- Await successful persistence before updating the application state; preserve direct Save and keyboard submission.
- Enforce the same workspace size limit for writes and import (5 MiB).
- Add keyboard skip link, decorative SVG accessibility cleanup and a bounded search results list.
- Add storage regression tests, browser accessibility checks, static site build, verification and manual Pages deployment workflows.
- Preserve the approved landing, About dialog, visual identity and motion timing.

## Earlier release candidates

- RC.1: worlds, context, decisions, profiles, architecture canvas, repository metadata and backup.
- RC.2: direct Save in restricted previews and visible storage errors.
- RC.3–5: introduction, full-page landing and compact About dialog.
- RC.6: slower spatial transitions and reduced-motion support.
- RC.7: data validation, conflict detection, recovery export and canvas hardening.
