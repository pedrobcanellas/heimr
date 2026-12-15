# Release verification — 1.0.0-rc.8

## Verified in the build environment

- Node.js 22: 32/32 automated tests passed, including domain validation, import normalization, context export, repository response mocks, storage transaction double (migration, stale write, rollback), and synthetic large workspace.
- `npm run build`: generated standalone application; `npm run build:site`: generated static deployment files.
- Chromium: six browser scripts passed: save (mock, blocked storage and failed writes), motion, welcome, About, audit-restricted and accessibility. These used local HTML / sandboxed or simulated storage, not a persistent HTTP origin.
- Local Node HTTP server returned 200 for the application and modules, 404 for README and an outside path. This is a smoke test, not a penetration test.
- Accessibility checks: keyboard skip link, focus restoration, dialog names and form labels, keyboard search, Escape, 390px and 1280px viewport overflow, reduced motion. No formal WCAG conformance claim; screen reader, physical touchscreen and comprehensive contrast testing are pending.
- Performance smoke test: 100 worlds with 3,000 context entries (461,104 serialized characters); validation, search and immutable edit completed in approximately 35 ms on this machine in one test run. This is not a cross-device benchmark or a UI frame-rate measurement. Search renders at most 100 results at once.

## Not verified here

- Native IndexedDB migration, persistence across page reloads, and two-tab concurrency: Chromium navigation to the test HTTP origin and local file was blocked by `ERR_BLOCKED_BY_ADMINISTRATOR`. Transaction behavior was tested with a double, not the real browser engine. Run `tests/indexeddb-browser.py` and `tests/audit-browser.py` in a normal browser environment (also configured in CI).
- The public GitHub API request was not exercised against the live service; network DNS resolution timed out. Mock API responses and failure paths are tested.
- Browser eviction, quota, actual clipboard and downloads, physical touch, assistive technologies and comprehensive security/performance audits require further validation. The app is not an encrypted secret store.
- No public repository or hosted deployment, licensing approval or trademark clearance. GitHub Actions files are prepared, not run remotely.

## Design regression

The approved RC.6 timings and the existing landing page, About dialog, workspace appearance and navigation are retained. The only styling addition is a keyboard-only skip link; storage status and errors appear only when necessary. The build retains all previous functional modules.

## Release gate

Keep the version marked as a release candidate until native storage, public GitHub lookup, publication, license and end-user testing are confirmed. See `publish.md`.

## 2.0.0-beta.1 — published beta update

The historical RC.8 notes above are retained for reference. For 2.0, GitHub Actions runs [#27](https://github.com/pedrobcanellas/heimr/actions/runs/48550277325) and [#28](https://github.com/pedrobcanellas/heimr/actions/runs/48550287447) passed, including 47 unit tests, 12 browser suites, native IndexedDB migration and reload, backup rejection, context filtering and structured handoff. Main verification [#29](https://github.com/pedrobcanellas/heimr/actions/runs/48551477837) and Pages [publication #4](https://github.com/pedrobcanellas/heimr/actions/runs/48551588198) succeeded. MIT licensing and the public repository are in place. This is not a production usability or security audit: live GitHub API, manual hosted-site checks, assistive technology, physical touch, data eviction, and commercial name clearance remain outstanding.
