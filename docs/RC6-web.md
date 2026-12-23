# Budget-Panda web security update

**3.2.0-rc.6 · 21 December 2026**  
The release updates the web client and its tests. It keeps the same API version, origin-specific session namespaces, browser database, managed project, SQL, Android launcher and signing identity. No database migration or replacement APK is needed. The [RC5 build and distribution controls](RC5-web.md) remain in place.

## What changed

| Area | RC5 observation in a disposable fixture | RC6 change and regression |
|---|---|---|
| Sign-in links | Some temporary metadata and unsupported authentication fields remained in the URL. | Clean the URL before route selection. Accept one authorization code through the SDK and reject mixed credentials. The browser suite checks family recovery, the guest link and preservation of the intended destination. |
| User-facing errors | Rejected callback promises and two same-origin service paths surfaced synthetic diagnostics. | Show fixed recovery guidance and approved service messages. Preserve normal login feedback and retry instructions. |
| Optional hosted sessions | The in-memory tab credential survived certain expired or stale responses. The adapter could also store a replacement before validating the account. | Clear expired sessions, validate before replacing the token and discard superseded responses. The managed build uses Supabase sessions separately. |
| Client request caching | Project requests inherited the browser's cache setting. | Set no-store for project requests. Keep origin checks, redirect rejection, no referrer and omitted ambient credentials. Immutable public assets keep their cache policy. |
| Private printing | The workspace still participated in print layout behind the privacy dialog. | Exclude the page body while the shield is active. Chromium checks two hide and reveal cycles, including Escape. The shield is visual privacy for the active tab. Sign out before handing over a device. |

The new acceptance tests were run first on a verified copy of RC5. Ten of eleven new unit cases and the browser print case failed. All twelve passed on RC6. Three more session and navigation tests and two standalone configuration tests passed. These are observations about local controls. No unauthorized access was demonstrated. See the [test record](verification/public/historical-evidence.md) and [browser build checksums](verification/rc6/web-dist.sha256).

## Reproduce the checks

Use a disposable copy with synthetic data and Node 24. Provide local Playwright, Chromium and axe-core paths as described in [release prerequisites](platform/Release.md). Start the browser suite without project variables. Keep actual credentials and production records out of the tests.

```sh
npm ci
npm --prefix infra ci
npm run test:security
npm run test:platform
node infra/test/hosted-sql.mjs
npm run test:security:browser
BP_EXPECT_MODE=browser node infra/ops/public-check.mjs dist
npm audit
npm --prefix infra audit
```

For the offline upgrade check, supply a previous browser build and Caddy. This validates the configuration and exercises the release utility and same-origin browser storage with intercepted file responses. Run the companion HTTP test on an isolated Linux test host with working loopback.

```sh
export BUDGET_PANDA_CADDY=/path/to/caddy
node tests/release-offline.mjs /path/to/rc5/dist
node tests/release-linux.mjs /path/to/rc5/dist
```

Run these checks against an independently built managed directory. Use a test configuration and intercepted synthetic routes. For native PostgreSQL, follow the full stack prerequisites in the platform guide before using the integration runner.

```sh
BP_EXPECT_MODE=managed node infra/ops/public-check.mjs /path/to/managed
node tests/glacier-browser.mjs /path/to/managed
node tests/motion-browser.mjs /path/to/managed
node tests/privacy-browser.mjs /path/to/managed
node tests/entry-integrity-browser.mjs /path/to/managed
```

## Nine deployment checks

| Check | Evidence in this run | Additional evidence for the target |
|---|---|---|
| 1. Access | Synthetic owners, members and guests, private organizer, row policies, revocation, deletion and family closure in local PostgreSQL-compatible PGlite. | Compare active project policies, functions, role grants and private storage rules. Run with dedicated staging accounts. |
| 2. Recovery | Simulated email and verifier exchange, recovery-only UI, reload, password update and new sign-in. Standalone configuration asserts 900 seconds and token rotation. | Real mail delivery, managed expiry within 30 minutes, one successful use only, provider redirect and abuse controls. |
| 3. Input | CSV boundaries, literal text, formula handling, file preflight, OCR, amount confirmation, sharing, recurring edits and atomic import. | Provider upload policy, real device input and full standalone API integration. |
| 4. Origins | Client origin binding, redirect policy and gateway route checks. | Verify allowed and denied browser origins, preflight and authenticated operations in isolated staging. Client policy alone cannot prove server CORS. |
| 5. Limits | Simulated sign-in, reset, OTP and resend quotas with a denial after the configured allowance. | Confirm provider configuration and effective shared limits across instances, including proxy identity. |
| 6. Errors | Service diagnostics replaced with safe messages. Invalid login, corrected OTP, interrupted guest work and revoked access passed. | Confirm production redaction, retention and incident support procedures. |
| 7. Indexes | Local planner selected the monthly index for 30 rows among 11,680 records across 32 households. | Compare deployed indexes and latency under representative staging load. |
| 8. Operations | Local alert formatting stayed bounded and omitted request data. | Confirm ingestion, retention, on-call receipt and acknowledgement through an approved synthetic incident. |
| 9. Rollback | The offline release tool rejected damaged content and preserved an expense across upgrade, rollback and reactivation. Caddy validated. | Sandbox denied server sockets. Repeat real HTTP delivery, timed cloud reversal and a separate data restore drill in staging. |

The suite passed 117 application and 26 platform tests. Both package audits reported zero known advisories. Chromium covered 121 rendered states, 77 automated accessibility scans, 14 theme choices, and managed UI behavior at four widths. Browser and managed builds reproduced byte for byte. Self-hosted and standalone profiles passed frontend build and startup-integrity checks only. The active managed database was outside the connected account's project list. No production records were used or changed by the tests. Physical Android, live credentials, native service deployment, manual accessibility testing and an independent penetration assessment remain outside these results.

## Upgrade and rollback

Use the existing release pipeline on the same domain and project. For managed deployments keep the current publishable key and project URL. Build from source using the existing variables or upload the complete, verified managed directory to the intended static host. Keep the source archive private until you review it for publication. The prebuilt dist inside that archive uses browser mode. Keep the separate managed ZIP for the configured project. Never serve the repository root.

Check the public mobile descriptor for version 3.2.0-rc.6 and the intended mode. Confirm the family sign-in and guest links, then use synthetic users in a staging copy to check private access. Retain RC5, the prior platform deployment identifiers and an independent data backup. If sign-in, privacy or data integrity regress, restore the previous full release in the same mode on the same origin and verify its descriptor. Restore the prior Worker version or promote the previous Vercel production deployment. Do not clear browser storage or reapply SQL for this web rollback. A web rollback cannot restore deleted user data.

Changes were delivered from a release snapshot. Reconcile it with the maintained source branch before the next automatic deployment. Keep the existing protected release history.
