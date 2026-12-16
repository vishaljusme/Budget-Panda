#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
docker compose run --rm --no-deps -e BP_SECRETS_FILE=/run/bp/backup.json -v "$PWD/infra/private/backup.json:/run/bp/backup.json:ro" migrate node infra/cli.mjs backup
