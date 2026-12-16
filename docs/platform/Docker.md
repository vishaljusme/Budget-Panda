# Docker Compose

Budget-Panda 3.2.0-rc2 · 15 December 2026 · Staging guide

For an existing installation read the [RC2 upgrade checklist](Upgrade-rc2.md) before changing service settings. For shared sign-in, set the expected mode and API origin at build time so the build stops if the target is missing or different.

## Prerequisites

Size a small staging VM at 2 vCPU, 4 GB RAM and 30 GB SSD plus separate space for the database, files and recovery copies. Use a supported Linux release with glibc, systemd, a non-root release owner, sudo for OS integration, Git, Bash, curl, tar, xz, sha256sum, Node 24 and PostgreSQL client tools 17. The local lab used Debian 13 x86-64. ARM64 archives are pinned but untested. Supply a dedicated PostgreSQL 17 cluster, a temporary database owner with role management and normal application-owned schemas, or choose the static route with Supabase. Allow private TCP 5432 from the service and administrative host only. Provide DNS, a TLS reverse proxy and a working authenticated SMTP relay on 587 or 465 for standalone accounts. Provide Docker Engine with BuildKit and Compose v2 supporting build secrets, health conditions and --wait. Use a trusted Docker administrator. Local bind-mounted private files in this Compose example must be owned by numeric UID 1000 and be mode 0600, with the directory mode 0700. On other hosts prepare a restricted equivalent or adapt the container UID. Avoid mounting a working repository into the runtime.

Use an isolated test workspace and a project-specific owner account with MFA. Start from the verified ZIP root. Use Node.js 24 and npm with both lockfiles for the full test suite. Allow outbound DNS, clock synchronization, HTTPS to approved package sources and the named providers. Open only public HTTPS and the optional ACME redirect port. Keep the database, cache, service processes and administration traffic private. Verify certificate names and limit privileged access to the setup or recovery job. No real financial data is needed to test these instructions.

## Prepare the single-host stack

From the root, install the administrator tools and use the terminal wizard. Select linux, compose, postgres, db, panda, port 5432, the same HTTPS origin as BP_HOST and the default gateway 8787. The provided Compose file is for its bundled database only. Keep all private files outside the build context via .dockerignore. Review the generated database password, API configuration, file encryption key and recovery key custody. Edit secrets.json to add verified SMTP settings.

```sh
npm --prefix infra ci
node infra/cli.mjs wizard
export BP_HOST=money.example.org
bash infra/ops/quick.sh
docker compose ps
docker compose exec api curl -fsS http://127.0.0.1:8787/readyz
```

The quick command builds with a profile secret, starts PostgreSQL, runs the separate migration job and starts the API and HTTPS edge in order. Inbound ports are 80 and 443. A volume holds the database and different volumes hold receipts, backups and Caddy data. The DB administrator secret goes to the DB and one-off migration process. Runtime users receive no migration password. For an invite-only site put the recipient email in infra/private/first-owner, then use the protected CLI inside the API container.

```sh
docker compose exec -T api node infra/cli.mjs invite /dev/stdin <infra/private/first-owner
bash infra/ops/backup-compose.sh
docker compose cp api:/var/backups/budget-panda ./recovery-copy
```

Keep the recovery copy off-host and store the key separately. Snapshot the private files volume independently. Test a restore before promotion. Pin the reviewed image digests for production. Rebuild on a profile change. If migration exits, review the confidential migration job status and file permissions, don't recreate the database. For rollback select the old image and its matching profile and reuse the retained volumes, or attach a tested restored set after incompatible changes. Avoid volume deletion during upgrades. The host and outbound delivery still incur costs. Container startup, UID mapping, edge certificates, volumes and image verification are pending real Docker tests.

## Release and recovery gate

Before upgrading, retain the previous artifact, runtime profile, secret versions, DNS and service settings. Back up the database, object data and encryption keys separately. Rehearse restoring into an isolated target. Freeze writes for final synchronization and compare member access, currency, identifiers, counts and totals. Stage the new version at a separate hostname or port. Check login, sign-out, a private expense, a shared expense, trip assignment, a denied request and a verified restore. Test a delivery failure and confirm an alert reaches an operator. Switch traffic only after these tests pass. If a gate fails, route back to the retained build and matching profile. After incompatible writes, reconcile the changes against the restored copy before switching. A static rollback cannot undo a database operation.

See [migration and recovery](Migration.md), [configuration](Configuration.md) and the [release review](Release.md). Review measured service consumption after staging. The owner pays for resources, delivery, transfer and retention beyond any applicable allowances.
