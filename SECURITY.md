# Security

Heimr is a local-first browser application. No account, backend or AI-provider credentials are required. Workspace data is stored in the browser and is not encrypted by Heimr. Avoid entering tokens, passwords, private keys or other secrets. Review context exports before providing them to another tool.

Only public GitHub repository metadata is fetched, when a user explicitly links or refreshes a repository. Requests reveal the requested repository and normal network metadata to GitHub. No workspace context is sent by Heimr.

Back up your workspace before upgrading or changing browser, profile or origin. An imported file replaces the workspace only after validation and confirmation. Keep backups private.

Before public launch, configure a private vulnerability reporting channel in the repository's Security settings. Do not post exploit details or private data in a public issue. A response SLA has not been established.
