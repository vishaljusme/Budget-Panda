# Repository hardening and release governance

The CI and Security workflows run only checks on public source and synthetic fixtures, with read-only default permissions. CodeQL has job-scoped permission to upload security results; actions are pinned by commit. No workflow deploys, migrates a database, accesses credentials or publishes releases. Never use a privileged pull_request_target workflow to execute contributor code.

The first GitHub run must be reviewed. CI covers application tests, local SQL fixtures, platform tests, browser and automated accessibility tests, release scanning and relative links. It does not replace live Supabase authorization, actual recovery/rate/CORS settings, real alerts, physical Android, independent backup restoration or production rollback. The browser runner uses separately locked Playwright and axe-core tools in tools/ci. Additional container and SBOM checks are follow-up tasks.

## Maintainer setup after a successful CI run

1. Verify the workflow files and successful checks on the proposed branch. Check CodeQL setup for conflicts with any existing default configuration.
2. In Settings > Rules > Rulesets, preserve deletion and force-push blocks and PR review. Require the actual named checks (Unit, SQL and platform; Browser, accessibility and release; Dependency audit; CodeQL JavaScript and TypeScript). Protect Dev when the branch strategy is reconciled. Require independent approval only when an independent reviewer is available.
3. Verify secret scanning alerts and enable repository push protection, private vulnerability reporting and dependency alerts where eligible. Full history secret review and remediation must be handled privately.
4. Turn on Issues if desired, review issue forms, add repository description/topics and enable Discussions if desired. Do not add a license or change rights without the owner's decision.
5. Keep staging and production separate in Cloudflare/Vercel/Supabase; verify which branches trigger builds. Keep production promotion manual. Do not merge a preview to a production-connected branch before live acceptance.
6. Record the nine deployment gates and approved rollback target in private operator notes. Do not publish private logs or real customer information.

Dependabot and issue templates are effective on the default branch after review and merge; a draft feature branch alone does not activate them repository-wide.
