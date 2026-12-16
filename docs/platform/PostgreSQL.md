# Standalone PostgreSQL and other compatible databases

Budget-Panda 3.2.0-rc2 · 15 December 2026 · Staging guide

For an existing installation read the [RC2 upgrade checklist](Upgrade-rc2.md) before changing service settings. For shared sign-in, set the expected mode and API origin at build time so the build stops if the target is missing or different.

## Prerequisites

Size a small staging VM at 2 vCPU, 4 GB RAM and 30 GB SSD plus separate space for the database, files and recovery copies. Use a supported Linux release with glibc, systemd, a non-root release owner, sudo for OS integration, Git, Bash, curl, tar, xz, sha256sum, Node 24 and PostgreSQL client tools 17. The local lab used Debian 13 x86-64. ARM64 archives are pinned but untested. Supply a dedicated PostgreSQL 17 cluster, a temporary database owner with role management and normal application-owned schemas, or choose the static route with Supabase. Allow private TCP 5432 from the service and administrative host only. Provide DNS, a TLS reverse proxy and a working authenticated SMTP relay on 587 or 465 for standalone accounts.

Use an isolated test workspace and a project-specific owner account with MFA. Start from the verified ZIP root. Use Node.js 24 and npm with both lockfiles for the full test suite. Allow outbound DNS, clock synchronization, HTTPS to approved package sources and the named providers. Open only public HTTPS and the optional ACME redirect port. Keep the database, cache, service processes and administration traffic private. Verify certificate names and limit privileged access to the setup or recovery job. No real financial data is needed to test these instructions.

## Dedicated cluster preparation

An unmodified PostgreSQL server does not provide Supabase Auth, auth.uid(), API roles, JWT validation, object access or managed functions. Use a separate cluster for this adapter. The role names are cluster-wide. Never point this installer at a Supabase database or a cluster containing these roles. Keep an administrator-approved backup even for a preparatory run. For local Debian use a fresh PostgreSQL 17 installation. Keep PostgreSQL listening on loopback, require SCRAM-SHA-256 for TCP, and set a strong password interactively in a controlled administrative session.

```sh
sudo apt-get install -y postgresql-17
sudo -u postgres createdb panda
sudo -u postgres psql -d panda
# In psql inspect the server, permissions and set up the dedicated administrator.
# Use the interactive password command for credentials.
```

For remote service choose network tls, the certified endpoint hostname and port, and optionally an absolute database.ca path to a current PEM CA chain. Provide it at the same path for Node, GoTrue and PostgREST. Do not use a pooler or SQL proxy that loses per-request role and claim state. Provide a private BP_ADMIN_FILE containing a single URI such as `postgresql://migration_user:ENCODED_PASSWORD@db.example.org:5432/panda` with URL-encoded fields and no options. Keep the URI out of terminal history and files served by the site.

| Choice | Profile | Validation needed |
|---|---|---|
| Local native | network local, host 127.0.0.1 | Local service integration passed on Debian x86-64 |
| Compose | network compose, host db | Private bridge only. Use TLS for a shared or cross-host network |
| Existing remote, RDS or Aurora | network tls, DNS endpoint | Administrator authority, CREATE ROLE, membership, extensions, RLS and CA |
| Azure Database for PostgreSQL | network tls, private endpoint | Restricted role grants, TLS and schema ownership |
| Google Cloud SQL | network tls, private address with certificate-valid name | TLS verification and provider role limits. Client-certificate-only configurations need an adapter |
| DigitalOcean PostgreSQL | network tls, provider port and CA | Role restrictions and direct connectivity |

The last four are compatibility targets. Never weaken TLS or remove RLS to accommodate a provider. The installer is intended for PostgreSQL 17. An earlier major passing a preliminary version check still requires the full suite.

## Install and verify

```sh
node infra/cli.mjs check
node infra/cli.mjs doctor
node infra/cli.mjs migrate
node infra/gateway.mjs
```

Use the environment paths from infra/ops/variables.example. Run doctor and migrate in a one-off setup process and start the gateway in a separate process without administrative settings. Native installation automates the first three operations. It grants migration-time CREATE on the database temporarily, applies the upstream Auth migrations, adapts claims, installs the shared public/setup.sql with the isolated non-login function owner, then applies versioned guards, regional preferences, receipt metadata, devices and guest preferences. SQL 006 belongs to Supabase Storage only. Verify hearth_private.bp_install, public.hearth_client_status(), role inheritance and permissions, current sessions and cross-family denial. Record PostgreSQL, Auth and PostgREST versions. Use a maintenance window for upgrades, since the Auth migration is its own transaction and setup replay takes locks.

The API uses /auth/v1, /rest/v1 and /api/v1. Bind all three services to loopback on native hosts. Allow only the front proxy to reach the gateway in containers. Never expose the authentication service, its admin paths, PostgREST or the DB port publicly. Size connection and query limits before scaling. A startup refusal typically indicates role collisions, a wrong DNS certificate or database name, changed password, old migration or permissions. Rebuild an isolated test target instead of overriding the checks. Costs include host, storage, replication, backups and maintenance.

## Release and recovery gate

Before upgrading, retain the previous artifact, runtime profile, secret versions, DNS and service settings. Back up the database, object data and encryption keys separately. Rehearse restoring into an isolated target. Freeze writes for final synchronization and compare member access, currency, identifiers, counts and totals. Stage the new version at a separate hostname or port. Check login, sign-out, a private expense, a shared expense, trip assignment, a denied request and a verified restore. Test a delivery failure and confirm an alert reaches an operator. Switch traffic only after these tests pass. If a gate fails, route back to the retained build and matching profile. After incompatible writes, reconcile the changes against the restored copy before switching. A static rollback cannot undo a database operation.

See [migration and recovery](Migration.md), [configuration](Configuration.md) and the [release review](Release.md). Review measured service consumption after staging. The owner pays for resources, delivery, transfer and retention beyond any applicable allowances.
