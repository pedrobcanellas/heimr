# RC.7 technical audit

Scope: RC.6 source, domain validation, local storage, backup restore, rendering, local server and regressions. This is a targeted first pass, not a comprehensive security certification or production readiness approval.

## Findings and fixes

| Priority | Finding | Resolution |
| --- | --- | --- |
| High | Invalid repository timestamp accepted on import, then date formatting throws in the repository view. | Validate and normalize repository timestamps before committing or importing. |
| High | A stale editor can overwrite a more recent workspace in another tab. | Compare the stored snapshot before writing; retain draft and show a conflict message when storage differs. External storage events signal that reload is necessary rather than silently replacing the active editor's state. |
| Medium | Invalid existing data prevents a normal backup export. | Export original stored text as a recovery file without modifying it. |
| Medium | Imported repository URLs are validated but not normalized, causing malformed repository links. | Store canonical owner/repository names. |
| Medium | Canvas drag can remain active after pointer capture is lost or the view changes. | Cancel drag when rendering a view or losing pointer capture, and ignore additional pointers during a drag. |
| Low | Node edits do not update their timestamps. | Update timestamp on edits. |
| Low | Malformed URL parsing in local server is outside error handling. | Return HTTP 400; add Referrer-Policy and cache revalidation. |

No layout or motion timing changes. Imported world and entry text is normalized using the same rules as editor input.

## Verification

- `npm test`: 26 passed (23 original, 3 new).
- `npm run build`: passed.
- `tests/save-browser.py`: passed with simulated, denied and write-failure storage.
- `tests/motion-browser.py`: passed.
- `tests/welcome-browser.py`: passed.
- `tests/about-browser.py`: passed.
- `tests/audit-restricted-browser.py`: passed: text escaping, invalid backup rejection, stale-write conflict and retained draft.
- `tests/audit-browser.py`: added for native localStorage persistence and actual two-tab conflict; attempted but blocked by environment navigation policy (`ERR_BLOCKED_BY_ADMINISTRATOR`). Not counted as passing.

## Residual risks and next work

- The localStorage read/compare/write sequence is not an atomic cross-tab transaction. Simultaneous writes can still race. Use a single tab until transactional storage (e.g., IndexedDB) or another synchronization mechanism is introduced. If warned of a conflict, copy unsaved text before reloading; a workspace export contains saved state, not unsaved form drafts.
- Real GitHub API, clipboard/download behavior, storage quota and persistence across restarts require testing in ordinary browsers. Browser storage is not an encrypted vault; avoid storing secrets. Keep backups externally.
- Import has a 5 MiB limit; large or older backups may require migration. No automatic backup scheduling.
- Accessibility and performance need dedicated audits, including assistive technology, physical touch devices and large workspaces. Static checks and targeted tests do not prove absence of security vulnerabilities.
- No account/sync service or public deployment. License and brand availability are not established.

## Run

```sh
npm test
npm run build
npm start
```

Optional browser tests: Python Playwright with Chromium installed. `CHROMIUM_PATH` can point to a system Chromium. Run scripts individually after building, including `python tests/audit-browser.py` in an environment that allows browser navigation. The latter uses Playwright HTTP routing at a test origin with native storage; it does not contact the public internet.
