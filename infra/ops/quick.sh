#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${BP_HOST:?Set BP_HOST to your DNS name}"
test -s infra/private/db-password
test -s infra/private/secrets.json
node -e 'const c=require("./infra/private/config.json");if(c.database.network!=="compose"||c.database.name!=="panda"||c.database.port!==5432||c.bind!=="0.0.0.0"||c.ports.gateway!==8787||c.site!=="https://"+process.env.BP_HOST||!require("./infra/private/secrets.json").SMTP_USER)throw Error("Check Compose profile and SMTP settings")'
docker compose config --quiet
docker compose up --build --wait --wait-timeout 180
BP_CONFIG=infra/private/config.json node infra/cli.mjs verify
