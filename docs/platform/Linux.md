# Native Linux and EC2 host installation

Budget-Panda 3.2.0-rc2 · 15 December 2026 · Staging guide

For an existing installation read the [RC2 upgrade checklist](Upgrade-rc2.md) before changing service settings. For shared sign-in, set the expected mode and API origin at build time so the build stops if the target is missing or different.

## Prerequisites

Size a small staging VM at 2 vCPU, 4 GB RAM and 30 GB SSD plus separate space for the database, files and recovery copies. Use a supported Linux release with glibc, systemd, a non-root release owner, sudo for OS integration, Git, Bash, curl, tar, xz, sha256sum, Node 24 and PostgreSQL client tools 17. The local lab used Debian 13 x86-64. ARM64 archives are pinned but untested. Supply a dedicated PostgreSQL 17 cluster, a temporary database owner with role management and normal application-owned schemas, or choose the static route with Supabase. Allow private TCP 5432 from the service and administrative host only. Provide DNS, a TLS reverse proxy and a working authenticated SMTP relay on 587 or 465 for standalone accounts.

Use an isolated test workspace and a project-specific owner account with MFA. Start from the verified ZIP root. Use Node.js 24 and npm with both lockfiles for the full test suite. Allow outbound DNS, clock synchronization, HTTPS to approved package sources and the named providers. Open only public HTTPS and the optional ACME redirect port. Keep the database, cache, service processes and administration traffic private. Verify certificate names and limit privileged access to the setup or recovery job. No real financial data is needed to test these instructions.

## Choose the runtime

For browser storage or either Supabase option, run `npm ci && npm run build` with the appropriate public build variables. Stage the static output using `python3 deploy/linux/release.py stage bp320rc2 dist` and `python3 deploy/linux/release.py activate bp320rc2` as the owner of the configured release directory. Use deploy/linux/Caddyfile with the correct hostname and root. This path needs no gateway process. See [the earlier detailed Caddy procedure](../Linux-install.md) for directory setup and replace its release label.

For standalone PostgreSQL install Caddy or Nginx, a service identity and separate backup operator. Example for Debian 13 after configuring a trusted Node 24 distribution and package sources follows. Review commands as a Linux administrator. Ubuntu may need a supported PostgreSQL package repository. On Fedora or RHEL use dnf equivalents, maintain SELinux labels, and authorize the proxy to reach only the selected loopback port. Other distributions need their own package and service tests.

```sh
sudo apt-get update
sudo apt-get install -y curl ca-certificates xz-utils tar postgresql-client-17 caddy
node -v
sudo useradd --system --home /var/lib/budget-panda --shell /usr/sbin/nologin budgetpanda
sudo useradd --system --home /var/backups/budget-panda --shell /usr/sbin/nologin bpbackup
sudo install -d -o budgetpanda -m 0700 /var/lib/budget-panda
sudo install -d -o bpbackup -m 0700 /var/backups/budget-panda
sudo install -d -m 0755 /opt/budget-panda/releases /etc/budget-panda
```

## Stage as a non-root release owner

Extract into a new directory on a trusted filesystem, away from the public web root. Set up [PostgreSQL](PostgreSQL.md). Use the external wizard and keep the private directory outside this release. Supply the direct administrator URI in a private file with mode 0600. Use the same database passwords and JWT and file keys for compatible upgrades. Use a fresh migration account when possible.

```sh
npm --prefix infra ci
node infra/cli.mjs wizard "$HOME/.bp-staging"
export BP_CONFIG="$HOME/.bp-staging/config.json"
export BP_SECRETS_FILE="$HOME/.bp-staging/secrets.json"
export BP_ADMIN_FILE="$HOME/.bp-staging/admin-uri"
# Complete SMTP and other selected settings with a private editor.
bash infra/ops/native.sh
unset BP_ADMIN_FILE
```

The last command installs locked dependencies, builds static assets, checks pinned upstream binaries, verifies the database and applies migrations. It refuses to run as root. It expects the standard shell tools and PostgreSQL utilities on PATH. Remove any preexisting .env files. The service needs read access only to its immutable release, config.json and runtime secrets. Use a new destination per version and review the copied assets before switching the symlink.

```sh
release=/opt/budget-panda/releases/3.2.0-rc2
sudo install -d -m 0755 "$release"
sudo cp -a dist infra public src services package.json "$release/"
sudo chown -R root:root "$release"
sudo chmod -R a+rX,go-w "$release"
sudo install -o root -m 0644 "$BP_CONFIG" /etc/budget-panda/config.json
sudo install -o budgetpanda -m 0600 "$BP_SECRETS_FILE" /etc/budget-panda/secrets.json
sudo install -o bpbackup -m 0600 "$HOME/.bp-staging/backup.json" /etc/budget-panda/backup.json
sudo ln -s "$release" /opt/budget-panda/candidate
sudo mv -Tf /opt/budget-panda/candidate /opt/budget-panda/current
sudo install -m 0644 infra/ops/budget-panda.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now budget-panda
curl -fsS http://127.0.0.1:8787/readyz
```

Confirm /usr/bin/node is Node 24, or edit the unit to use the installed system binary. The source tree copied above must contain **no** infra/private directory, local .env, backup, administrator URI or credentials. Prefer the verified ZIP with separate external secrets. Never make a secret file world-readable.

## Publish and maintain

Set the Caddy service's BP_HOST to the actual DNS name, or replace the placeholder in a reviewed copy of infra/ops/Caddyfile. Validate with `BP_HOST=money.example.org caddy validate --config infra/ops/Caddyfile`. Install that site as a separate include, preserving existing virtual hosts. For Nginx adapt infra/ops/nginx.conf and run `nginx -t` before reload. Serve at the root. The proxy must overwrite X-Real-IP and avoid logging verification query strings. Use a load balancer with private TLS if traffic leaves the machine.

Use `node infra/cli.mjs verify` with the same BP_CONFIG. A 503 calls for checking the service binaries, ports, DB network, schema version and unit journal. Fix a wrong origin by rebuilding and replacing the whole release. For a failed upgrade point current to the old version, restore its configuration, restart the service, and verify readiness. Match backup identities and backup key permissions before enabling the separate timer described in [Migration](Migration.md). Budget for VM, disk, offsite storage, outbound traffic, mail and operational time.

## Release and recovery gate

Before upgrading, retain the previous artifact, runtime profile, secret versions, DNS and service settings. Back up the database, object data and encryption keys separately. Rehearse restoring into an isolated target. Freeze writes for final synchronization and compare member access, currency, identifiers, counts and totals. Stage the new version at a separate hostname or port. Check login, sign-out, a private expense, a shared expense, trip assignment, a denied request and a verified restore. Test a delivery failure and confirm an alert reaches an operator. Switch traffic only after these tests pass. If a gate fails, route back to the retained build and matching profile. After incompatible writes, reconcile the changes against the restored copy before switching. A static rollback cannot undo a database operation.

See [migration and recovery](Migration.md), [configuration](Configuration.md) and the [release review](Release.md). Review measured service consumption after staging. The owner pays for resources, delivery, transfer and retention beyond any applicable allowances.
