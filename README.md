# Heimr

*A world of your own.*

Heimr is a local-first workspace for software creation. Keep project knowledge, technical decisions and architecture in one place, and bring relevant context to whichever AI tool you use.

![Heimr landing page](docs/landing.png)

## Try it

Requires Node.js 20 or newer. No runtime dependencies or account required.

```sh
npm start
```

Open http://localhost:4173. Alternatively open `heimr.html` directly; browser previews and file origins may restrict persistence, clipboard or downloads. Prefer the local server for normal use. Choose **Explore example** on the Worlds page to create a separate, editable World of Heimr itself (existing worlds are preserved). The same curated example is available in `example-workspace.json`. Importing that file through workspace restore replaces the workspace, so back up first; use Explore example to add a copy instead.

## Features

- **Worlds:** separate project workspaces with status, stack and description.
- **Context and decisions:** reusable knowledge and rationale, with pointer and keyboard reordering.
- **Project memory:** manually record progress, resolved problems and next steps; search records and explicitly include selected entries in exports and saved profiles.
- **Context builder and profiles:** search titles and content, filter selected entries, clear selections, and review exact character/UTF-8 byte counts with an optional advisory character budget. Save reusable selections and export Markdown or JSON. Filtering and budget warnings never remove content from the export.
- **Canvas:** arrange components and connections with pointer or keyboard; review folder-based suggestions from a repository scan. Relationships are never inferred automatically.
- **Session handoff:** record completed work, open issues, next steps and verification; prepare a selected memory packet for the next AI session. Architecture and repository metadata are optional export sections, and destination links do not send data automatically.
- **Repository:** link public GitHub repositories, refresh metadata, scan a bounded snapshot of file paths at a pinned commit, filter documentation/configuration/manifests, and save a reviewed structure summary to Context. Individual UTF-8 files up to 12 KB can be explicitly imported from the scanned commit, reviewed in the context editor, and saved locally; no automatic content downloads or AI requests.
- **Backup:** export and restore validated JSON files (up to 5 MiB).
- **Experience:** light/dark mode, global search (Ctrl/Cmd+K), full introduction, About dialog, optional Help & feedback with a quick start guide and public GitHub issue link, and reduced-motion support. No automatic feedback or telemetry.

No automatic AI requests, accounts, cloud synchronization or collaboration. Public repository requests require internet access. Data is not encrypted by Heimr. Never store credentials or secrets.

## Storage and upgrades

IndexedDB is preferred. A single read/write transaction compares and saves the workspace snapshot. On first initialization, the old `heimr.workspace.v1` LocalStorage snapshot is migrated if present; the original is retained. Once migration is detected, unavailable IndexedDB does not silently revert to old LocalStorage data. If IndexedDB is unavailable in a fresh environment, the app falls back to LocalStorage when possible (Limited storage), or a temporary session if blocked. Limited mode cannot guarantee atomic cross-tab writes. Do not use previous releases concurrently with this release on the same origin.

Export before changing version, browser, profile or URL, and keep a backup outside the browser. Browser data may be cleared or evicted. If a save conflict occurs, preserve your unsaved form text, export saved data if necessary, then reload. If the app reports temporary storage, export before closing. A legacy recovery file may contain an older snapshot, not current IndexedDB data.

## Develop

```sh
npm test
npm run build
npm run build:site
```

`src/model.mjs` — domain rules; `src/workspace.mjs` — profiles, repositories and graph; `src/context.mjs` — context packets; `src/storage.mjs` — transactional persistence; `src/app.mjs` — UI controller; `src/motion.mjs` — transitions and reordering; `src/styles.css` — design system. `heimr.html` is generated for offline preview. `dist/` is the static deployment output.

Optional browser tests:

```sh
python -m pip install playwright==1.58.0
python -m playwright install chromium
python tests/save-browser.py
python tests/indexeddb-browser.py
python tests/accessibility-browser.py
python tests/repository-browser.py
python tests/memory-browser.py
python tests/context-builder-browser.py
python tests/handoff-browser.py
python tests/demo-browser.py
python tests/help-browser.py
```

Set `CHROMIUM_PATH` to use a system Chromium. See [release verification](docs/release-verification.md) and [contributing](CONTRIBUTING.md).

## Release status

2.1.0-beta.1 — beta release. Live GitHub API integration and final site review remain manual checks. GitHub Actions automatically verifies and publishes main; failed verification blocks deployment. Manual workflow dispatch on main remains available. See [publication](docs/publish.md). The public beta is hosted at https://pedrobcanellas.github.io/heimr/. Commercial name clearance remains pending. The source code is available under the [MIT license](LICENSE).
