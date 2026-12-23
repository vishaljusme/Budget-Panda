# 3.3.0-preview.2 — Device planner transfer consistency

23 December 2026 · Incremental web preview · not approved for production.

## Finding and change

The planner computes its remaining category allowance from the projected monthly ledger (raw entries, recurring occurrences and paid bills/group expenses). Preview 1's browser transfer transaction instead summed only raw IndexedDB records. A new expense from a recurring schedule or paid bill could be omitted in the transaction's calculation. A legitimate amount backed by a recurring plan could also be refused. This discrepancy matters when the planner's visible snapshot is stale. No actual household loss or server-side authorization bypass was established.

Preview 2 uses the same monthLedger and organizerRows projections for the device transfer path. Web Crypto stable IDs are computed outside the write transaction to avoid IndexedDB auto-commit. The write transaction opens settings, records, series and documents, verifies all three input snapshots against their current values, and validates both updated rows and current membership before committing. Changes to the relevant month, schedules or organizer documents cause a refresh/retry instead of a partial write. Changes to unrelated organizer documents can conservatively cause a retry as well. The same owner/category and one-time allocation rules remain unchanged; generated rows cannot be moved. The sum of the two selected allocations is preserved. No recurring rule or receipt is rewritten.

This is a device-workspace fix, not a new database migration. The managed RPC still checks owner/family, original two rows and atomicity, but does not independently calculate the full derived monthly allowance. That parity remains a staging design and test task. Full live authorization must still be verified. This preview does not claim that local browser profiles provide authenticated multi-user isolation.

## Verification

`tests/planner-transfer-browser.mjs` proves recurring expense and paid bill denials, valid recurring-plan-backed transfer, total preservation, and a deterministic race in which a new expense commits while the stable-ID projection is waiting. Tests use only intercepted requests and synthetic records. The first three behavior cases reproduced against unmodified 3.3.0-preview.1 and passed after the correction. The race case is a new invariant test. The regular browser suite additionally exercises competing moves and profile isolation.

Run:

```sh
npm ci
npm --prefix infra ci
npm run test:security
npm run test:platform
node infra/test/hosted-sql.mjs
npm run test:security:browser
BP_ALL_PALETTES=1 npm run test:planner
BP_EXPECT_MODE=browser npm run audit:release -- dist
```

Set the local Playwright, Chromium, axe-core and Caddy paths per [RC6](RC6-web.md). See the fresh evidence in `docs/verification/preview2/` for the public test summary, nine control review and exact browser manifest. Raw operational logs are retained separately. Existing preview 1 evidence is historical and retained without altering it.

## Upgrade and release gate

No new SQL or Android changes. For an upgrade from RC6, follow [the planner's API 7 and migration 009 staging instructions](Planner-preview.md). For preview 1 with migration 009 already applied, do not reapply SQL just for this client update. Keep the same origin to preserve local data. Preserve both old and new immutable bundles and a restorable database/attachment backup. Roll back the client to the previous compatible version on the same origin if required; rollback does not undo accepted data writes.

The included dist is browser-only; it has no connected project. A separate synthetic managed profile was built for isolated tests and is not a deployable customer configuration. The active project bound to the historical managed build was not listed in the accessible Supabase account. During the engineering session, Git branch verification was blocked by certificate trust; no application deployment, migration or credential changes were made. Cloud acceptance, hosted transfer policy parity, real identity flows, operational alert delivery, cloud rollback, independent restore, physical Android and manual accessibility remain open. See the handover for the next actions.
