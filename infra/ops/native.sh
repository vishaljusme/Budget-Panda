#!/usr/bin/env bash
# Non-root, new release directories only. Never fetch or execute remote installers as root.
set -euo pipefail
umask 027
cd "$(dirname "$0")/../.."
[[ $EUID != 0 ]] || { echo 'Use the unprivileged release owner.';exit 1; }
[[ ! -e infra/private ]] || { echo "Move private files outside the release before staging.";exit 1; }
for bin in node npm curl tar sha256sum xz pg_dump pg_restore;do command -v "$bin" >/dev/null;done
[[ "$(node -p 'process.versions.node.split(".")[0]')" == 24 ]] || exit 2
export BP_CONFIG="${BP_CONFIG:-/etc/budget-panda/config.json}" BP_SECRETS_FILE="${BP_SECRETS_FILE:-/etc/budget-panda/secrets.json}"
export BP_AUTH_DIR="$PWD/services" BP_AUTH_BIN="$PWD/services/auth" BP_REST_BIN="$PWD/services/postgrest"
[[ -f "$BP_CONFIG" && -f "$BP_SECRETS_FILE" && ! -e services && ! -e dist.active ]] || exit 3
# Keep all administrative connection details away from package install scripts.
env -i HOME="$HOME" PATH="$PATH" npm ci --no-audit
env -i HOME="$HOME" PATH="$PATH" npm --prefix infra ci --omit=dev --no-audit
env -i HOME="$HOME" PATH="$PATH" BP_CONFIG="$BP_CONFIG" npm run build
bash infra/ops/get-services.sh "$BP_AUTH_DIR"
node infra/cli.mjs doctor
node infra/cli.mjs migrate
touch dist.active
echo 'Release staged. Switch the service symlink after the backup and staging checks.'
