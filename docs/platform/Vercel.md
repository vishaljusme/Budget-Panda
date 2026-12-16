# Vercel

Budget-Panda 3.2.0-rc2 · 15 December 2026 · Staging guide

For an existing installation read the [RC2 upgrade checklist](Upgrade-rc2.md) before changing service settings. For shared sign-in, set the expected mode and API origin at build time so the build stops if the target is missing or different.

## Prerequisites

Use a development machine with about 2 CPU cores, 4 GB RAM and 2 GB of free disk or a comparable hosted builder. Install Git and use a repository where you can authorize imports, change build variables and promote deployments. Assign a DNS owner for a custom domain. Browser mode uses IndexedDB at the exact origin and requires no database. For shared accounts, first complete [managed Supabase](Managed-Supabase.md) with a dedicated staging project, Auth, verified email delivery and the Budget-Panda schema. Use only the public HTTPS origin and publishable key in the build. Use a Vercel account authorized to import the repository and edit project settings for the target environments.

Use an isolated test workspace and a project-specific owner account with MFA. Start from the verified ZIP root. Use Node.js 24 and npm with both lockfiles for the full test suite. Allow outbound DNS, clock synchronization, HTTPS to approved package sources and the named providers. Open only public HTTPS and the optional ACME redirect port. Keep the database, cache, service processes and administration traffic private. Verify certificate names and limit privileged access to the setup or recovery job. No real financial data is needed to test these instructions.

## Install or upgrade

Use [deploy.html](deploy.html) from the extracted folder, or select **Add New → Project** and import your GitHub repository. Set the root to the directory containing package.json. The included vercel.json selects Vite, `npm ci`, `npm run build` and `dist`. No Node backend, SMTP credentials or PostgreSQL URL belong in this project.

```sh
cp .env.example .env.local
# Fill only the two public fields for a connected local test.
npm ci
npm run build
node infra/ops/public-check.mjs
npm run preview
```

For connected deployment add each key **without an equals sign** in Settings → Environment Variables. Enter the value separately. Use VITE_SUPABASE_URL with the project origin and VITE_SUPABASE_PUBLISHABLE_KEY with the publishable key. These are browser-visible values. Rebuild after every change. Scope preview and production to distinct projects. For local-only use leave both unset.

Check /budget-panda.json, /?workspace=cloud and /?area=guest on the preview URL. Add the exact URL to Auth before testing. A blank project means a build without both values. A valid project with login errors calls for reviewing the SQL version, the Auth allowlist, delivery quotas and user email confirmation. Promote a tested deployment, keep its deployment ID, and revert to it via the project deployment history if the next release fails. Reconfirm Auth and the CSP on the public domain. Costs depend on plan eligibility, bandwidth and build use, with separate Supabase charges.

[Vercel import buttons](https://vercel.com/docs/deploy-button) · [Previous static instructions](../Vercel-install.md)

## Release and recovery gate

Before upgrading, retain the previous artifact, runtime profile, secret versions, DNS and service settings. Back up the database, object data and encryption keys separately. Rehearse restoring into an isolated target. Freeze writes for final synchronization and compare member access, currency, identifiers, counts and totals. Stage the new version at a separate hostname or port. Check login, sign-out, a private expense, a shared expense, trip assignment, a denied request and a verified restore. Test a delivery failure and confirm an alert reaches an operator. Switch traffic only after these tests pass. If a gate fails, route back to the retained build and matching profile. After incompatible writes, reconcile the changes against the restored copy before switching. A static rollback cannot undo a database operation.

See [migration and recovery](Migration.md), [configuration](Configuration.md) and the [release review](Release.md). Review measured service consumption after staging. The owner pays for resources, delivery, transfer and retention beyond any applicable allowances.
