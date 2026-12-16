# Cloudflare Workers and Pages

Budget-Panda 3.2.0-rc2 · 15 December 2026 · Staging guide

For an existing installation read the [RC2 upgrade checklist](Upgrade-rc2.md) before changing service settings. For shared sign-in, set the expected mode and API origin at build time so the build stops if the target is missing or different.

## Prerequisites

Use a development machine with about 2 CPU cores, 4 GB RAM and 2 GB of free disk or a comparable hosted builder. Install Git and use a repository where you can authorize imports, change build variables and promote deployments. Assign a DNS owner for a custom domain. Browser mode uses IndexedDB at the exact origin and requires no database. For shared accounts, first complete [managed Supabase](Managed-Supabase.md) with a dedicated staging project, Auth, verified email delivery and the Budget-Panda schema. Use only the public HTTPS origin and publishable key in the build. A Cloudflare account needs permission to import the repo and publish the chosen Worker or Pages project. Keep the current production Worker, its bindings and routes intact until you identify any existing server-side code.

Use an isolated test workspace and a project-specific owner account with MFA. Start from the verified ZIP root. Use Node.js 24 and npm with both lockfiles for the full test suite. Allow outbound DNS, clock synchronization, HTTPS to approved package sources and the named providers. Open only public HTTPS and the optional ACME redirect port. Keep the database, cache, service processes and administration traffic private. Verify certificate names and limit privileged access to the setup or recovery job. No real financial data is needed to test these instructions.

## New static deployment

1. Open [the button generator](deploy.html) locally, supply your GitHub source repository and choose **Deploy to Cloudflare**. Alternatively connect the repository in Workers Builds. Select the repository root and Node 24. The included wrangler.jsonc publishes the built assets. Choose a new staging Worker name to avoid overwriting an existing service.
2. Set build variables VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the build environment for both staging and production, using separate projects. Runtime Worker bindings alone do not populate a Vite build. Build with `npm ci && npm run build` and deploy the output with the Cloudflare-managed Wrangler deploy command. For a local deployment after authenticating a reviewed Wrangler installation, run the commands below.
3. For Pages, select a new Pages Git project in the dashboard, set the framework to Vite, command to `npm run build`, output to `dist`, and install Node 24. The Workers configuration targets Workers Static Assets. For Pages use a deployment branch without the root Workers wrangler.jsonc, or a Pages-specific configuration. Direct upload of the built dist directory also works as a staging path to validate.
4. Inspect the deployed root, the mobile descriptor and one hashed JS file. Confirm the first two send no-store and the hashed asset is immutable. Verify the CSP, anti-framing and receipt reader response headers. Confirm the Auth redirect allowlist and purge stale entry HTML after switching domains.

```sh
npm ci
npm run build
node infra/ops/public-check.mjs
wrangler deploy --name budget-panda-staging
# Pages alternative using an already created project
wrangler pages deploy dist --project-name budget-panda-staging
```

A workers.dev address is a runtime origin. Use a GitHub source URL for imports. If an existing Worker provides custom family endpoints or other bindings, export its configuration and use a separate hostname. This release does not replace that private service. The historic cloudflare patches are references only.

If setup repeats, verify both public variables were present at build time and inspect budget-panda.json for the intended public project. A local connection saved in one browser does not configure other users. For a failed promotion, restore the prior Workers version or previous Pages deployment and verify the same project origin. Check limits for assets, builds, requests and Supabase separately.

[Cloudflare deployment button](https://developers.cloudflare.com/workers/platform/deploy-buttons/) · [Static assets](https://developers.cloudflare.com/workers/static-assets/) · [Headers](https://developers.cloudflare.com/workers/static-assets/headers/)

## Release and recovery gate

Before upgrading, retain the previous artifact, runtime profile, secret versions, DNS and service settings. Back up the database, object data and encryption keys separately. Rehearse restoring into an isolated target. Freeze writes for final synchronization and compare member access, currency, identifiers, counts and totals. Stage the new version at a separate hostname or port. Check login, sign-out, a private expense, a shared expense, trip assignment, a denied request and a verified restore. Test a delivery failure and confirm an alert reaches an operator. Switch traffic only after these tests pass. If a gate fails, route back to the retained build and matching profile. After incompatible writes, reconcile the changes against the restored copy before switching. A static rollback cannot undo a database operation.

See [migration and recovery](Migration.md), [configuration](Configuration.md) and the [release review](Release.md). Review measured service consumption after staging. The owner pays for resources, delivery, transfer and retention beyond any applicable allowances.
