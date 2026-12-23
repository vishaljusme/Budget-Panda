# Money planner for Budget-Panda

**3.3.0-preview.1 · 23 December 2026 · Web preview based on RC6**

## Try the sample

Open `Budget-Panda-Money-Planner-Preview.html` in a browser. The sample uses fictional amounts and runs offline. It shares the planner code with the app and uses simplified entry review and navigation. Reload to restore the sample records. Appearance preferences can persist locally.

1. Review the **Daily spending estimate**. The sample begins with ₹32,600 in cash, ₹12,018 in upcoming costs and ₹7,500 in reserves. That leaves ₹13,082 for 13 days, or ₹1,006.30 per day after rounding down.
2. Type `Coffee 85`, select **Review** and save. The daily estimate falls to ₹999.76. Select Coffee in **Where it goes** to find the entry.
3. Mark the internet bill paid. Current cash and upcoming costs each fall by ₹899. The daily amount stays the same because the plan already reserved that bill.
4. Move ₹500 from Groceries to Travel. The two budgets become ₹10,000 and ₹6,700. This changes the allocation only.
5. Choose Japan trip and preview ₹3,000 extra each month. The time to target changes from twelve monthly contributions to eight. Try the extra payment control on the car loan, then reset the sample.

## Use the full app

From the owner's **Overview**, choose **Money planner**. On a device workspace you can also open `/?workspace=device&view=planner`. The planner requires Accounts, Goals and Calendar to be enabled and the organizer to have loaded. Existing members and group guests keep their current access. Only the owner can open the household plan. The planner title is available in English, Tamil, Hindi, French and Spanish. Most new explanatory text is English.

Confirm your next payday and household cash. The optional bank and wallet total comes from the existing manual accounts. Exclude savings already moved out. Add only reserves that are still in the confirmed balance and are absent from dated expenses or bills. The planner does not connect to banks, move funds or submit payments.

| Tool | Calculation and boundaries |
|---|---|
| Daily estimate | From the manual balance, apply net changes to the ledger since the start date and changes to bills marked paid. Deduct open bills due before payday, scheduled expenses, savings, debt reserves and the buffer. Divide by remaining days including today and excluding payday. The window is 1–62 days. The displayed estimate rounds down to a paise and shows a separate gap for shortfalls. |
| Cash forecast | Drag or use arrow keys to see balances after dated costs over a week or through payday. The chart excludes discretionary spending, manual reserves and future income. A day’s scheduled costs affect the next opening point. |
| Quick entry | The parser accepts a category and one INR amount at either end. Confirm the owner, type, date and amount in the existing editor. An entry for a different selected month defaults to its first day. The parser runs locally. Existing reporting currency conversion remains approximate. |
| Move budget | Choose two one-time allocations in the same month, for the same owner or both shared. The available amount takes recorded spending in the source category into account. Repeating rules stay untouched. The managed function verifies both original rows and applies the change as a single operation. A separate new expense can change the unspent estimate. Refresh if another user is editing. |
| Savings and debt | The first modeled contribution or payment is on the chosen payday, or one month from today without an active plan. Monthly dates clamp to the last valid day. Goals assume no interest. Debts use independent fixed payments, a constant nominal annual rate divided by twelve, monthly interest rounded to paise and a 600-month limit. There are no fees, new charges or rollover between debts. A combined date requires terms for every outstanding debt. |
| Saving changes | Preview sliders leave records alone until confirmed. Saving a monthly amount stores the assumption. Recording savings updates goal progress. Neither action updates payday reserves or the account balance. |

Refresh before acting on changes made elsewhere. Reconfirm cash on payday and after changes outside the ledger, backdated entries before the plan start, or separate savings and debt transactions. The app includes overdue open bills in the organizer. Review older unrecorded installments separately. The plan expires at the selected payday. A fresh confirmation replaces it.

## Stage an upgrade

Keep the prior static assets and a restorable database and attachment backup. Separate synthetic testing from the real project. The managed archive preserves the public RC6 project binding. It will contact that project when used online. The local tests intercepted those requests. Verify the project ID and access in the provider dashboard before any rollout. The connected account available for this review did not list the configured project.

1. Use Node 24 and `npm ci`. With no project variables, `npm run build` creates the browser build in `dist`. Serve it with `npm run preview` for a local trial. Keep the original site origin for any real browser workspace upgrade.
2. For existing Supabase installations, verify `select public.hearth_client_status()` returns 7 in the staging SQL editor. Have an authorized database operator review and run [009-planner.sql](../infra/sql/009-planner.sql) first. It installs the transfer function, grant restrictions and organizer validation, without rewriting existing financial rows. Check that `select to_regprocedure('public.bp_move_budget(jsonb,jsonb,numeric)') is not null` returns true. For a new Supabase database, [setup.sql](../public/setup.sql) includes the same definitions. Follow the [managed installation guide](platform/Managed-Supabase.md) for project and login setup.
3. To build against an isolated staging project, set the two public variables below. Check the target and deploy only the contents of the resulting static directory. Never upload the source ZIP to a public web root. Leave privileged keys and database credentials outside the web build.

```sh
export VITE_SUPABASE_URL="https://YOUR-STAGING-PROJECT.supabase.co"
export VITE_SUPABASE_PUBLISHABLE_KEY="YOUR_STAGING_PUBLISHABLE_KEY"
export BP_EXPECT_MODE=managed
export BP_EXPECT_PROJECT="$VITE_SUPABASE_URL"
npm run build -- --outDir ../managed-staging
node infra/ops/public-check.mjs ../managed-staging
```

4. Repeat the sample workflow using test users, including member and guest access, interrupted saves and a stale allocation. Check sign-in, receipt handling, privacy, redirects, headers and recovery on the actual target. See [Cloudflare](platform/Cloudflare.md) and [Vercel](platform/Vercel.md). The managed ZIP contains static files. Apply the host-specific configuration separately.
5. For a standalone gateway use its [PostgreSQL installer](platform/PostgreSQL.md) with the matching gateway version. Its bootstrap runs the updated base SQL with the platform roles and allows the new RPC via POST. A plain PostgreSQL installation needs that setup first. This preview has no full standalone service-stack sign-off. The legacy family API disables transfers.
6. Roll back the web assets to RC6 on the same origin with the same profile. Keep both sets of immutable assets during transition. The new SQL is additive. Do not drop tables or replay old setup scripts over user data. Preserve a backup of new documents before editing with an old client that may omit planning fields. Reverting assets does not reverse ledger edits. Reconcile any accepted transactions separately. For a database recovery, restore into an isolated instance, verify record IDs, balances, access and receipts, then perform a controlled cutover.

## Verification

[Local test output](verification/public/historical-evidence.md) · [Browser checksums](verification/planner/web-dist.sha256) · [Managed checksums](verification/planner/managed.sha256) · [Sample checksum](verification/planner/sample.sha256)

All test records were synthetic. The project regression checklist, High-Spec mapping and OWASP control review informed the tests. This review covers local engineering checks. It does not confer production approval.

- The 129 application tests and 26 platform tests passed. Both dependency audits reported zero advisories at test time. Public build checks examined 58 browser files and 57 managed files. Each build verified two integrity tags.
- Chromium exercised 12 planner widths between 320 and 1536 pixels. The populated planner was checked in 13 palettes plus System at phone and desktop widths. Its 17 automated accessibility scans covered setup, light, dark and all palette choices. The wider theme suite covered 124 states and 80 scans. Automated checks leave manual accessibility review outstanding.
- A synthetic Supabase SDK connection used a local Postgres-compatible PGlite database and the application SQL. A master saved a plan and transferred ₹110.25 between budgets. Both allocations survived a reload. The member did not see the plan. Reject cases covered stale data, cross-family requests, invalid fields and anonymous access. The two-tab device test committed a competing transfer only once.
- The separate managed-build checks used intercepted routes. The offline sample test blocked and counted external requests. The browser and managed bundles passed the release checks. The Android launcher, signing identity and mobile discovery protocol are unchanged. Physical Android, live hosted authentication, actual provider policies, standalone services and cloud rollback remain unverified.

### Nine deployment checks

| Check | Local result | Required on the destination |
|---|---|---|
| 1. Authorization | Family and organizer isolation, grants, transfer permissions, guest revocation and private receipt policies passed in fixtures. | Check deployed policies, grants, buckets and roles with dedicated accounts. |
| 2. Recovery | Simulated recovery, callback cleanup, sign-in and session checks passed. | Verify real delivery, single use, expiry within 30 minutes and redirect allowlist. |
| 3. Input | Amounts, dates, revisions, CSV, receipt handling, projected installments and transfer validation passed. | Repeat uploads and text entry on supported devices and verify provider size limits. |
| 4. Origin rules | Client origin restrictions and gateway method tests passed. | Check CORS preflight and authenticated operations from permitted and unapproved origins. |
| 5. Rate limits | Synthetic login, recovery, OTP and resend quotas passed. | Check the provider settings, proxy identity and shared counters. |
| 6. Error handling | Invalid input, temporary outages and safe error messages were covered. | Verify redaction, support and incident handling. |
| 7. Indexes | The monthly index served 30 matches across 11,680 synthetic rows in 32 households. | Measure query performance and lock contention in staging. |
| 8. Logging and alerts | Bounded alert payloads and suppression passed. | Verify ingestion, retention and receipt of an approved synthetic alert. |
| 9. Rollback | Local Linux and Caddy exercised web upgrade, rollback and reactivation from RC6 with a preserved expense. | Time a cloud rollback and perform a separate backup restore drill. |

### Repeat the local checks

Use a disposable checkout with no project variables. Supply local Playwright, Chromium, axe-core and Caddy paths as described in [RC6](RC6-web.md) and [the testing guide](platform/Release.md). Set `BUDGET_PANDA_AXE` for the accessibility runs.

```sh
npm ci
npm --prefix infra ci
npm run test:security
npm run test:platform
node infra/test/hosted-sql.mjs
npm run test:security:browser
BP_ALL_PALETTES=1 npm run test:planner
node examples/preview-build.mjs
node examples/preview-test.mjs
node tests/release-offline.mjs /path/to/rc6/dist
node tests/release-linux.mjs /path/to/rc6/dist
npm audit
npm --prefix infra audit
```

Use the managed checks in [RC6](RC6-web.md) and `node tests/planner-browser.mjs /path/to/managed` after building a separate managed directory. Keep sample HTML, tests, notes and SQL outside the managed deployment.
