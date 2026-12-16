# Upgrades, portable migration and recovery

Budget-Panda 3.2.0-rc2 · 15 December 2026 · Staging guide

For an existing installation read the [RC2 upgrade checklist](Upgrade-rc2.md) before changing service settings. For shared sign-in, set the expected mode and API origin at build time so the build stops if the target is missing or different.

## Prerequisites

Use a trusted private administration host, PostgreSQL client tools matching the source or newer, Node 24 and both locked dependency trees. Provide a separate empty destination database, a source owner able to read all finance rows and auth identity references, and a destination owner able to insert verified rows. Use an encrypted scratch volume with space for both source and verification copies and adequate memory. Permit private TLS to both endpoints only for the migration window. Keep administrative paths outside the public application.

Use an isolated test workspace and a project-specific owner account with MFA. Start from the verified ZIP root. Use Node.js 24 and npm with both lockfiles for the full test suite. Allow outbound DNS, clock synchronization, HTTPS to approved package sources and the named providers. Open only public HTTPS and the optional ACME redirect port. Keep the database, cache, service processes and administration traffic private. Verify certificate names and limit privileged access to the setup or recovery job. No real financial data is needed to test these instructions.

## Upgrade the existing site

1. Retain the last working release and export each local browser profile. Browser data is tied to the exact scheme, host, port and browser profile. Never clear site storage to fix a build error. CSV is a financial interchange format, not a complete profile or photo backup.
2. For 3.0.0 with a working Supabase schema 7, keep the project, existing users, RLS, public keys and callback URLs. Apply only the optional extensions required by the selected profile. Verify old and new clients in staging. Releases that predate the schema should first follow the [historic upgrade path](../Upgrade.md).
3. On a site serving Mobile 3.1, verify /budget-panda.json from an actual device against the intended project. Do not overwrite a deployed private Worker with a static asset deployment. Preserve its source, secrets, bindings and traffic rules until differences have been reconciled.
4. For standalone service upgrades, retain the upstream binary pair, database schema, signed client and key inventory. Run doctor and migrate using the same service passwords on a recovery copy first. Verify entry continuity, recurring dates, personal records, original notes and split totals. Schedule the write freeze before moving production.

## Financial data across providers

Managed to self-hosted Supabase, either Supabase mode to or from standalone, and compatible PostgreSQL hosts can use the same financial archive workflow when their application tables match. Treat all provider crossings as pending staging acceptance. Use a matching version at both ends. For managed or remote PostgreSQL use BP_TRANSFER_URL and an optional BP_TRANSFER_CA to select a direct TLS connection. In a local standalone profile the private BP_ADMIN_FILE URI is used instead. Set BP_SECRETS_FILE to a private JSON file with BACKUP_KEY containing a random base64-encoded 32-byte archive key. Preserve that key in a separate recovery vault.

```sh
export BP_CONFIG=/secure/source/config.json BP_SECRETS_FILE=/secure/archive/backup.json
# Inject the source administrator connection using the private environment.
node infra/cli.mjs export /secure/archive/finance.bp
sha256sum /secure/archive/finance.bp
# Select a different, empty, initialized destination with verified users.
export BP_CONFIG=/secure/destination/config.json
# Replace the private source URI or admin file with the destination connection.
export BP_ID_MAP=/secure/archive/identity-map.json
node infra/cli.mjs import /secure/archive/finance.bp
node infra/cli.mjs import /secure/archive/finance.bp "$REVIEWED_SHA256"
```

The export includes family, member, record, series, organizer documents, optional workspace and receipt reference tables plus verified identity references. It excludes password hashes, session tokens and object bytes. Provision Auth independently and verify email ownership. An identity map is a JSON object keyed by old Auth UUID with new Auth UUID values. Unchanged IDs need no mapping. The importer requires a one-to-one mapping and verified matching emails. It preserves household and financial UUIDs and changes only the authenticated user references. It refuses a nonempty financial target and compares the full canonical financial rows before commit. Dry run rolls back. Store encrypted backups as sensitive data. Validate document ownership and invitations, access removal and currency totals separately.

Do not migrate Auth hashes or carry refresh tokens between incompatible providers. Use supported account provisioning, new sign-in and password recovery. Test OAuth identities and guest invitations separately. After a successful copy, revoke old sessions and rotate temporary migration credentials. For partial failures discard the unused destination, retain the source and retry with a fresh target. Keep duplicate writes disabled.

## Full standalone recovery

```sh
export BP_CONFIG=/secure/source/config.json
export BP_SECRETS_FILE=/secure/backup.json BP_ADMIN_FILE=/secure/admin-uri
node infra/cli.mjs backup
# Copy a verified archive to the recovery host and select its fresh database profile.
node infra/cli.mjs restore /secure/archive/snapshot.bp
node infra/cli.mjs restore /secure/archive/snapshot.bp "$REVIEWED_SHA256"
```

This is a private custom-format pg_dump inside an authenticated archive. It includes Auth data. For a full restore prepare an empty database on a compatible cluster with matching service roles and ownership, but no application or auth schemas. Keep the independent role inventory and upstream versions in a vault. Do not initialize a new full schema before pg_restore. The first command validates the archive listing and digest. The second uses one transaction and checks the API version. Use trusted dumps only. Test isolation after recovery, expire sessions and rotate signing material as appropriate. The lab restored to a new database on the same isolated cluster. A new cluster also needs PostgreSQL role setup. On RDS or Aurora prefer a rehearsed provider snapshot followed by isolated verification.

The current snapshot process buffers data and has a 256 MiB pg_dump command-output cap. Portable JSON migration is memory-bound. Use provider-native backups and a reviewed streaming migration for larger data. Recovery objectives need measurement in each environment.

## Schedule and retain

For systemd adapt infra/ops/budget-panda-backup.service and its timer. The backup identity must read the profile, its own 0600 key and a separate restricted dump credential stored at /etc/budget-panda/admin-uri. Do not grant this to the runtime. Install the reviewed units under /etc/systemd/system. Set OnCalendar to the desired backup.utcHour in UTC and verify a manual run before `systemctl enable --now budget-panda-backup.timer`. The JSON field records the intended hour. The timer drives execution. For Compose schedule infra/ops/backup-compose.sh under a trusted administrator. For AWS use managed snapshots and a scheduled private administration job.

Copy verified archives off-host. The backup.bucket option writes a second copy to S3 with read-back verification. Use bucket lifecycle rules and separate retention approval. The explicit `node infra/cli.mjs retention apply` command removes expired local archives while retaining the two newest, and removes expired standalone receipt objects. It needs the appropriate filesystem access and storage keys. Review backups before running. Keep production key storage and logs independent of the database. Storage and recovery tests incur cost.

## Release and recovery gate

Before upgrading, retain the previous artifact, runtime profile, secret versions, DNS and service settings. Back up the database, object data and encryption keys separately. Rehearse restoring into an isolated target. Freeze writes for final synchronization and compare member access, currency, identifiers, counts and totals. Stage the new version at a separate hostname or port. Check login, sign-out, a private expense, a shared expense, trip assignment, a denied request and a verified restore. Test a delivery failure and confirm an alert reaches an operator. Switch traffic only after these tests pass. If a gate fails, route back to the retained build and matching profile. After incompatible writes, reconcile the changes against the restored copy before switching. A static rollback cannot undo a database operation.

See [migration and recovery](Migration.md), [configuration](Configuration.md) and the [release review](Release.md). Review measured service consumption after staging. The owner pays for resources, delivery, transfer and retention beyond any applicable allowances.
