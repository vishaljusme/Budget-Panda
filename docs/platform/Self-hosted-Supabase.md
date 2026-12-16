# Self-hosted Supabase

Budget-Panda 3.2.0-rc2 · 15 December 2026 · Staging guide

For an existing installation read the [RC2 upgrade checklist](Upgrade-rc2.md) before changing service settings. For shared sign-in, set the expected mode and API origin at build time so the build stops if the target is missing or different.

## Prerequisites

Start with a dedicated Linux VM, 4 cores, 8 GB RAM and at least 80 GB SSD for a small staging stack. Install Docker Engine, Compose v2, Git and an HTTPS proxy. The operator needs host administration, access to the provider secrets, DNS and SMTP. Use an isolated network for PostgreSQL, Studio, Auth, PostgREST and object services. Restrict Studio to an administrator network. The public endpoint must serve the Supabase API paths on one HTTPS origin.

Use an isolated test workspace and a project-specific owner account with MFA. Start from the verified ZIP root. Use Node.js 24 and npm with both lockfiles for the full test suite. Allow outbound DNS, clock synchronization, HTTPS to approved package sources and the named providers. Open only public HTTPS and the optional ACME redirect port. Keep the database, cache, service processes and administration traffic private. Verify certificate names and limit privileged access to the setup or recovery job. No real financial data is needed to test these instructions.

## Set up the provider first

Follow the upstream [Docker installation](https://supabase.com/docs/guides/self-hosting/docker). Pin a reviewed release in a separate checkout. Replace all sample passwords, dashboard credentials, JWT and encryption secrets, configure SMTP and the external URLs, and check version compatibility. Run these commands in that stack's docker directory after configuration.

```sh
docker compose config --quiet
docker compose pull
docker compose up -d
docker compose ps
```

Apply the [managed schema steps](Managed-Supabase.md) using the local administrator. Verify Auth roles, auth.uid(), PostgREST and Storage RLS. In the Budget-Panda repository run `npm ci && npm --prefix infra ci`, copy infra/managed.example.json outside the checkout, set mode to self-hosted and use the Supabase gateway origin and its public key. A valid legacy anon JWT is accepted. Run `BP_CONFIG=/secure/config.json npm run build` and publish dist. Keep the project pinned so guests can use your custom domain without sending connection keys in links.

If login redirects to a private hostname, reconcile the external gateway URL, Site URL, proxy scheme and callback paths. If email fails, inspect SMTP TLS and sender verification. Back up provider volumes, auth data and object storage independently. Keep the previous Compose files, image digests and keys, and follow upstream migrations one supported version at a time. Storage, host, updates, certificates and operations are your responsibility.

## Release and recovery gate

Before upgrading, retain the previous artifact, runtime profile, secret versions, DNS and service settings. Back up the database, object data and encryption keys separately. Rehearse restoring into an isolated target. Freeze writes for final synchronization and compare member access, currency, identifiers, counts and totals. Stage the new version at a separate hostname or port. Check login, sign-out, a private expense, a shared expense, trip assignment, a denied request and a verified restore. Test a delivery failure and confirm an alert reaches an operator. Switch traffic only after these tests pass. If a gate fails, route back to the retained build and matching profile. After incompatible writes, reconcile the changes against the restored copy before switching. A static rollback cannot undo a database operation.

See [migration and recovery](Migration.md), [configuration](Configuration.md) and the [release review](Release.md). Review measured service consumption after staging. The owner pays for resources, delivery, transfer and retention beyond any applicable allowances.
