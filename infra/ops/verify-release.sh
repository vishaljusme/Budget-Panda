#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${BP_PREVIOUS_DIST:?Set the path to your previous extracted dist directory}"
: "${BP_AUTH_BIN:?Set the checked auth executable}"
: "${BP_REST_BIN:?Set the checked PostgREST executable}"
: "${BP_AUTH_DIR:?Set the path containing the migrations directory}"
unset BP_EXPECT_MODE BP_EXPECT_PROJECT BP_CONFIG BP_CONFIG_JSON BP_ADMIN_FILE BP_ADMIN_URL BP_SECRET_ARN BP_PARAMETER BP_SECRETS_FILE BP_DIST VITE_SUPABASE_URL VITE_SUPABASE_PUBLISHABLE_KEY
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
npm run test:security
npm run test:security:browser
BP_EXPECT_MODE=browser node infra/ops/public-check.mjs dist
node tests/release-linux.mjs "$BP_PREVIOUS_DIST"
npm run test:platform
node infra/test/hosted-sql.mjs
BP_CONFIG=infra/config.example.json npm run build -- --outDir "$work/pg"
node infra/ops/public-check.mjs "$work/pg"
BP_DIST="$work/pg" npm run test:postgres
node infra/test/restricted.mjs
npm audit --audit-level=high
npm --prefix infra audit --audit-level=high
