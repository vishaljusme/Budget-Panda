# Managed Supabase

Budget-Panda 3.2.0-rc2 · 15 December 2026 · Staging guide

For an existing installation read the [RC2 upgrade checklist](Upgrade-rc2.md) before changing service settings. For shared sign-in, set the expected mode and API origin at build time so the build stops if the target is missing or different.

## Prerequisites

Provide a Supabase account with a dedicated project, a project owner with SQL Editor and Auth configuration access, a production SMTP sender and a staging HTTPS web origin. The database and Auth run on the provider. A laptop with Git and a current browser suffices for provider setup. A local web build needs about 4 GB RAM. Allow browser HTTPS to the project and site. Reserve privileged direct PostgreSQL access for separate migration or recovery work.

Use an isolated test workspace and a project-specific owner account with MFA. Start from the verified ZIP root. Use Node.js 24 and npm with both lockfiles for the full test suite. Allow outbound DNS, clock synchronization, HTTPS to approved package sources and the named providers. Open only public HTTPS and the optional ACME redirect port. Keep the database, cache, service processes and administration traffic private. Verify certificate names and limit privileged access to the setup or recovery job. No real financial data is needed to test these instructions.

## Keep the existing backend

First record the schema result with `select public.hearth_client_status();`. An existing compatible schema reporting 7 can keep its policies and RPCs. Never run the standalone bootstrap in a Supabase project. On a fresh empty project apply public/setup.sql in the authorized SQL Editor, verify the status and test the anonymous, authenticated, master and guest roles. Keep schema backups and use the [earlier upgrade guide](../Upgrade.md) for older schemas.

Enable email verification, strong passwords, recovery codes expiring in at most 30 minutes, delivery limits and precise redirect URLs. Set the root HTTPS origin as Site URL. Permit the root, /?workspace=cloud and /?area=guest&workspace=cloud on the intended domain only. Verify actual emailed redirects, recovery replay denial and provider logs. Configure custom [SMTP](https://supabase.com/docs/guides/auth/auth-smtp) for real users. Review how your provider enforces session duration and MFA at the API layer.

For standard hosting put only the two Vite values in the build. For optional features use the typed profile instead. Remove conflicting environment variables.

```sh
npm ci
npm --prefix infra ci
cp infra/managed.example.json /secure/config.json
export BP_CONFIG=/secure/config.json
# Edit the site, project and public key. Retain managed mode.
node infra/cli.mjs check
npm run build
node infra/cli.mjs verify
```

Run verify after publishing. Optional regional inheritance requires infra/sql/004-regions.sql and 008-guest-preferences.sql with display.regions enabled. Optional receipt storage requires 005-receipts.sql followed by 006-supabase-storage.sql and an isolated private bp-receipts bucket. Audit all existing Storage policies first. Use storage driver supabase, bucket bp-receipts, maxMB 5. The default profile does not require those extensions. Grant no anonymous table access. Never expose the service role. For invitation-only access set the policy at Auth as well as in the client. Existing Auth settings remain provider-controlled.

On missing functions check migration order and PostgREST schema reload. On policy failures reproduce using a normal JWT rather than relaxing RLS. Back up SQL and Storage independently. Plan for quota pauses, database size, egress, mail, storage and point-in-time recovery costs. A free project can be used for initial basic testing within its plan limits.

## Release and recovery gate

Before upgrading, retain the previous artifact, runtime profile, secret versions, DNS and service settings. Back up the database, object data and encryption keys separately. Rehearse restoring into an isolated target. Freeze writes for final synchronization and compare member access, currency, identifiers, counts and totals. Stage the new version at a separate hostname or port. Check login, sign-out, a private expense, a shared expense, trip assignment, a denied request and a verified restore. Test a delivery failure and confirm an alert reaches an operator. Switch traffic only after these tests pass. If a gate fails, route back to the retained build and matching profile. After incompatible writes, reconcile the changes against the restored copy before switching. A static rollback cannot undo a database operation.

See [migration and recovery](Migration.md), [configuration](Configuration.md) and the [release review](Release.md). Review measured service consumption after staging. The owner pays for resources, delivery, transfer and retention beyond any applicable allowances.
