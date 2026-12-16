# Upgrading to Budget-Panda 3.2.0-rc2

**Decision · Test in staging first.** This is an incremental change to the 3.2.0-rc1 web and secure launcher packages. It preserves the SQL files, workflow, stored preferences and Android application ID. A private Worker with extra routes or authentication needs a source-level merge before promotion. This package includes the portable application only.

## Choose the correct web build

| Destination | What to publish | Required build settings |
|---|---|---|
| One browser | Included `dist/` directory on a static HTTPS host | No database. Browser data stays in the same profile and origin. |
| Cloudflare Workers or Pages, Vercel, static Linux with managed Supabase | Rebuild the source for this project and publish its generated `dist/` | `BP_EXPECT_MODE=managed`, `BP_EXPECT_PROJECT`, `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` |
| Self-hosted Supabase | Rebuild with the existing validated profile | `BP_CONFIG` and `BP_EXPECT_MODE=self-hosted` |
| Standalone PostgreSQL | Rebuild web and deploy the corresponding private API services together | `BP_CONFIG` and `BP_EXPECT_MODE=postgres`, private database and service credentials stored separately |

Work from the extracted folder containing package.json. Use Node.js 24, npm and a separate test project. The two BP_EXPECT variables are optional guardrails. Set them explicitly for a shared deployment. They neither create accounts nor select a backend. A mismatch stops the build. Use the exact HTTPS API origin for BP_EXPECT_PROJECT. For Supabase it equals VITE_SUPABASE_URL. In PostgreSQL mode it equals the web origin. Leave these variables empty for an unconfigured browser build.

For a standard managed deployment, set the following **build environment** variables. In dashboard forms put each name in the key field without an equals sign. Replace the example values with the intended Supabase project and its public client key.

```dotenv
BP_EXPECT_MODE=managed
BP_EXPECT_PROJECT=https://your-project.supabase.co
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_replace_me_at_installation
```

Use the host's configuration settings for public values. Keep private keys, database credentials and server JWT secrets out of the web build. Never upload the complete source directory as public static files. A public URL ending in workers.dev is the app address, not a Git import URL.

```sh
npm ci
npm run build
node infra/ops/public-check.mjs dist
```

If using a profile, install the second lockfile first with `npm --prefix infra ci`. Supply one source of connection settings. The verifier uses exported shell variables. Vite also reads the local environment file at build time. A successful offline check confirms the public artifact structure and target settings. Verify the actual project, credentials, access and schema in staging.

## Protect existing data

1. Keep the previous web files, proxy and hosting configuration, API image, secret versions, Android certificate fingerprint and database migration history. Preserve local browser profiles. Back up the database and separate receipts with their encryption keys and test a restore under a different name.
2. Compare any privately customized authentication, guest, receipt and Worker routes before replacing a deployment. Keep the domain, Supabase project, login callback URLs, user IDs and encryption keys. Check the [migration guide](Migration.md) if any of those change.
3. RC1 to RC2 requires no new SQL on an equivalent profile. Do not replay fresh installation SQL on a working project. The old and new setup SQL and standalone migration trees compared byte for byte. Earlier versions must follow the relevant provider and migration guide.
4. Use a separate HTTPS staging site. Deploy the rebuilt assets. Retain old hashed assets through the rollover. Confirm the descriptor and page have current content, then test a fresh browser with `/?workspace=cloud`. A configured project should show sign-in. A connection screen on every new device usually indicates missing public settings in the build. Check the deployment scope and rebuild.
5. Walk the [nine deployment controls](Release.md) in staging with dedicated accounts. Check sign-in, recovery, member removal, trip access, a private receipt, shared spending, preference inheritance, translations and logout. Verify denied requests using the test profiles. Check real alert routing and one rollback. Keep production traffic on the existing release until those checks pass.
6. Install the signed secure launcher over RC1 using [the Android guide](Android.md). Verify the same site address, screen lock, rotation, background resume, CSV and PDF export and one receipt. The Mobile 3.1 evaluation application is separate. Preserve it and its data.

## Recovery

If a test fails, route traffic back to the previous verified web and API pair. Reapply the corresponding settings and clear only the deployment cache that serves stale HTML or descriptors. Preserve IndexedDB and local storage. Check the saved test expense, household totals and access after rollback. No database rollback is necessary for an unchanged RC1 schema. Use an isolated restore and reconciliation if another migration was performed. Avoid overwriting newer financial entries.

The Android launcher loads the chosen web deployment. For a native rollback, rebuild the previous approved launcher with a higher version code and the same certificate. Uninstalling the app can remove local data.
