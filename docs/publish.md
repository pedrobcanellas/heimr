# Publication and verification

Heimr is a public MIT-licensed beta hosted at https://pedrobcanellas.github.io/heimr/. Commercial name clearance is still pending.

## Routine updates

1. Develop changes on a branch. Do not include personal workspace backups, credentials or unrelated files.
2. Open a pull request and require successful unit, build and browser verification before merging. Review data compatibility, privacy and UI behavior.
3. Merge the verified change into main. The **Publish Heimr** workflow runs automatically on main pushes. Its reusable verification job must succeed before build and deployment. Only the generated dist/ directory is published.
4. Check the publication run for success and verify the hosted product. A failed verification or build prevents deployment. A failed deployment must be investigated before claiming the update is live.

Manual dispatch on main remains available for recovery. Deployment from other branches is skipped. The Pages environment must remain configured for GitHub Actions; any environment approval rules still apply.

## Release quality

Before promoting a beta to stable, manually verify the published site, persistence after reload, two-tab conflicts, backup and recovery, live public GitHub repository lookup, mobile use and accessibility. Keep release notes accurate and do not claim certification or a security audit. See [release verification](release-verification.md).
