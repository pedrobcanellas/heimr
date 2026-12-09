# Contributing

Use Node.js 20+ and run `npm test`, `npm run build` and `npm run build:site` before submitting changes. Keep the generated `heimr.html` in sync with its sources. Browser checks require Python Playwright and Chromium (see README). Include a regression test for bug fixes. Never include personal workspaces, credentials or real user data in commits.

See `docs/design.md` for the approved UI rules. Preserve functional microcopy, restrained visual hierarchy, keyboard navigation and reduced-motion behavior. Keep features local-first unless the change explicitly calls for a new external service. Avoid frameworks or dependencies unless justified by the change.
