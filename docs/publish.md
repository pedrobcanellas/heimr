# Publication checklist

1. Confirm the name Heimr and the legal right to license the code and assets. The proposed choice is MIT; add the approved canonical license with the correct owner. Existing uses of Heimr mean trademark availability has not been established.
2. Create a repository in your GitHub account (initially private if possible) and extract the source package. Do not upload personal backups or unrelated files. The `example-workspace.json` included here is synthetic sample data.
3. Run `npm test`, `npm run build`, and `npm run build:site`. Run the browser checks in the Verify workflow. Resolve all failures, especially the native IndexedDB tests, before publishing a stable release.
4. Push the project. For an empty remote repository, replace OWNER and REPOSITORY with your own values:

   ```sh
   git init -b main
   git add .
   git commit -m "Prepare Heimr release candidate"
   git remote add origin https://github.com/OWNER/REPOSITORY.git
   git push -u origin main
   ```

5. When approved, make the repository public. Configure Settings → Pages → Build and deployment → Source: GitHub Actions. Run the **Publish Heimr** workflow manually. The deployment uses only `dist/` and does not upload saved browser data. GitHub Pages availability depends on repository visibility and plan.
6. Verify the published URL, persistence after reload, two tabs, backup and recovery, real GitHub repository lookup, mobile and accessibility. Confirm release notes and tag `v1.0.0` only after sign-off.

No public repository, remote push, Pages deployment, domain purchase or license grant was performed by the delivered package. A static local server is enough to evaluate the product before publication.
