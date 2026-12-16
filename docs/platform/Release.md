# Budget-Panda 3.2.0-rc2 | Security and deployment review

**15 December 2026 · Staging candidate · No production change**

This build extends the verified 3.2.0-rc1 source based on Budget-Panda 3.0.0. The published site and its cloud configuration were outside the test environment. The separate Mobile 3.1.0 evaluation APK and the older 1.2.0 secure launcher have different signing identities. This release updates the launcher and provides managed-project discovery for the evaluation client. No recent private Worker source, proprietary account integration or signing-key export is included.

## Quick links

[Upgrade from RC1](Upgrade-rc2.md) · [Configuration](Configuration.md) · [Architecture](Architecture.md) · [Cloudflare](Cloudflare.md) · [Vercel](Vercel.md) · [Linux](Linux.md) · [Docker](Docker.md) · [PostgreSQL](PostgreSQL.md) · [AWS](AWS-ECS.md) · [Authentication](Authentication.md) · [Storage](Storage.md) · [Migrations](Migration.md) · [Android](Android.md)

## Changes and retest

- **Interface.** Form fields that lacked theme rules now share the application palette and use consistent labels and focus outlines. Settings offers named regions, date and number examples, currency selection, report previews, appearance and a copyable Android address. Receipt and session removal ask for confirmation. The tracker search and entry date now align with neighboring controls. The launcher uses updated light and dark colors.
- **Safety.** The standalone gateway checks specific endpoint methods, trusted client addresses, notification cooldown and bounded readiness probes. The test suite also checks separate login and message counters. A first version blocked valid record updates and deletions. Restoring PATCH and DELETE on the records endpoint resolved that regression. The retest covered owner edits, household denial, reassignment and receipt access. File preflight rejects unsupported headers or oversized pixel counts before image decoding.
- **Cloud access.** A configured workspace hides the project key in Settings and offers a connection test. A synthetic pinned-site test reached sign-in both from the normal entrance and an old setup link. An opt-in expected mode and project check caught a missing cloud configuration and an incorrect target. This control checks the build, never the remote project or user credentials.
- **Reproducibility.** Both lockfiles installed cleanly and the two default web builds matched byte for byte. Both npm audits returned zero known vulnerabilities. Dependency results apply to the lockfiles at test time. This review does not cover every possible security defect.
- **Browser scope.** The theme suite exercised 120 rendered states with 76 automated accessibility scans. Additional sign-in scans covered three pinned profiles at two widths. No violations were reported under the tested WCAG A and AA rule tags. Manual screen-reader, color perception, native picker, mobile keyboard, Safari, Firefox and physical device checks remain. Several instructions outside the preference form are still in English.

## Evidence and boundaries

| Area | Executed here | Release decision |
|---|---|---|
| Browser and web | Clean install from both lockfiles, build, 94 core checks, database and planner suites, synthetic UI tests, IndexedDB, groups, receipts, themes, budget breakdown, recurrence and reports | Suitable for staged review |
| Supabase contract | Base setup SHA-256 matches 3.0.0. PGlite roles, RLS, SQL and client fixtures. Optional regions and private storage SQL applied twice in a modeled Storage schema | Real hosted Auth, Storage and tenant policy audit pending |
| Standalone | Local Debian 13 x86-64, PostgreSQL 17, GoTrue 2.199.0 and PostgREST 16.8. 24 platform tests plus real integration and Chromium journeys. Separate restricted and normal deployments | Local service integration passed. Remote TLS, production mail, load and uptime unverified |
| Web hosts | Browser, managed, self-hosted and PostgreSQL profiles compiled and scanned. Local Caddy release promotion and rollback passed | Cloudflare Workers, Pages and Vercel account settings unverified |
| Operations | Four terminal wizard runs plus overwrite refusals, pinned AMD64 tools, shell syntax, Caddy validation, compose YAML and CloudFormation cfn-lint 1.63.0 | Docker daemon, systemd service, Nginx, ARM64 and AWS infrastructure need live tests |
| Android | Package and signing certificate matched RC1, version code 6, 40 address and 44 workspace checks, APK v2/v3 verification and zipalign | Real install, WebView rendering, screen lock, discovery, downloads and 3.1 QR still need device checks |
| Optional integrations | Local encrypted object handling, statement conversion, private SMTP capture, aggregate logs and local memory limiter | No S3/R2/MinIO network tests, Twilio, SES, OIDC, cache service, rate provider or external alert delivery |
| Cloud databases | PostgreSQL adapter plus AWS private deployment template and documented configuration | RDS, Aurora, Azure, Cloud SQL, DigitalOcean and other managed databases are compatibility candidates only |

No new provider is certified for production. The lab used synthetic data. Browser routing for the PostgreSQL journey forwarded the configured test HTTPS origin to the local HTTP gateway. This tests the compiled application and actual database, Auth and REST behavior without proving real DNS or TLS. Cloud client fixtures use a local provider model. No third-party account, email recipient or production service was contacted for tests.

## Nine deployment controls

| Control | Local evidence | Required at destination |
|---|---|---|
| 1 · Access | Private versus shared records, invite, member removal, master succession, cross-family denial, verified trip guest, split integrity, receipt permissions and enrolled MFA. A restricted installation denied signup and disabled guest/member actions. | Confirm effective role grants and test all enabled services including file storage, independent IdPs and signed-in users. |
| 2 · Recovery | Real Auth used a synthetic mail sink. The PKCE flow accepted a fresh link, rejected a backdated 16-minute-old token and blocked reuse of the link and code after password update. Configured lifetime 900 seconds. | Test actual email sender, clock, callback/PKCE origin, invalidation and provider expiry of at most 30 minutes. |
| 3 · Input | Schema types, bounds, parameter binding, column grants, fixed target table list, image decoding and rejection, ownership checks and untrusted text handling. | Verify provider request limits, upload validation and output encoding on the final origin. |
| 4 · CORS | Gateway rejected foreign Origin, accepted configured origin and checked tokens independently. Auth administrator paths were unavailable. | Check CDN, preflight, proxy handling, provider API and allowed redirect origins. |
| 5 · Limits | Local limiter produced HTTP 429 in a bounded authentication test. Login, recovery and OTP bucket limits passed isolated tests. The SQL fixture exercised guest write quotas. | Verify per-user, IP, resend and recovery limits with your proxy. Test a shared backend for multiple replicas. |
| 6 · Errors | Denials, invalid file, stale edits, temporary service interruption and startup refusal exercised. The gateway limits returned error details. | Review hosted errors, SDK logging, authentication query redaction and external observability pipelines. |
| 7 · Indexes | The authenticated monthly query selected hearth_month_records in the PGlite planner fixture with 11,680 entries across 32 households. | Verify on the real provider and representative data with planner statistics and latency targets. |
| 8 · Logs and alerts | Gateway route, duration and status logs recorded. The automated alert trigger, delivery failure and cooldown passed with a fake notifier. The ECS template defines a CloudWatch metric and SNS alarm. | Confirm delivery to an authorized on-call recipient, log retention and redaction, and readiness and backup alarms. |
| 9 · Rollback | Local Caddy switched between RC1 and this candidate without losing the recorded test expense. An encrypted pg_dump restored to a fresh database. Portable dry-run rollback and canonical row comparison passed. | Rehearse release promotion and recovery across target infrastructure, objects, key replicas and new auth accounts. Measure recovery time. |

## Defensive review and remediation

The review used the [OWASP reference](https://github.com/Alexanderdunlop/OWASP-AI-Security-Prompts) and the pinned High-Spec [web](https://github.com/CYB3R-BO1/High-Spec/blob/e7c4729e3a000ca57de05366fbd19f00da5f2611/checklists/web.md), [API](https://github.com/CYB3R-BO1/High-Spec/blob/e7c4729e3a000ca57de05366fbd19f00da5f2611/checklists/api.md) and [source](https://github.com/CYB3R-BO1/High-Spec/blob/e7c4729e3a000ca57de05366fbd19f00da5f2611/checklists/source.md) checklists. These are review prompts. They provide no independent certification or proof that all vulnerabilities were found.

- **Database permissions.** Early standalone migrations lacked the grant to create a schema and the reference needed for user IDs. GoTrue RLS also hid active sessions from the guard. Temporary migration privileges and narrow non-login role policies fixed startup and active-session validation. Installer replay, per-user lookup and post-logout denials passed.
- **Receipt reuse.** A file path derived from a user-visible row ID could associate an old object with a later row. An independent lifetime-specific UUID, immutable writes, authenticated encryption and owner-aware read access now isolate images. The test reuses a record ID, checks key rotation and confirms that sharing the expense does not share its receipt.
- **Hosted object policies.** Scoped anonymous and authenticated policies separately to avoid changing public access to an unrelated bucket. In a simulated Storage schema the owner could upload, view and delete. Other accounts could not access the file. Replacement was denied even with a broad pre-existing update policy. Confirm the actual Storage API and service policies before use.
- **Sessions.** The application now checks the standalone session after token verification. Selective revocation denied a previously valid access token and refresh. An authenticator challenge yielded AAL2 and a lower-assurance token was refused. A local invite created a verified identity once. No raw OTP or token appears in the evidence.
- **Public build.** The original client environment test and browser fixture initially rejected the new public projection and helper import. Both were updated to explicitly permit just the new interface. Build tests check the remaining allowlist, secret markers, exposed config structure and the emitted discovery file. The fresh dependency audits returned zero npm advisories. Container images, upstream executable vulnerabilities, system packages and Android WebView need independent continuous checks.
- **Source and UI.** The route allowlist limits API paths and methods. Financial fields have database constraints and explicit writable columns. Session-bearing requests use the selected origin and bearer authentication. File content is decoded before standalone storage. Browser suites exercised login, recovery, authorization failures, stale updates, entry controls, privacy checks, assignment and revocation, PDF and CSV behavior and mobile views. The automated axe sample found no flagged violations on four sampled surfaces at three widths. Assistive technology and non-English page coverage remain incomplete.

## Reproduce

Use an isolated test machine as a non-root user. Install Node 24, npm, Python 3, Caddy, Playwright with Chromium and PostgreSQL 17 server and client tools. Put the PostgreSQL bin directory on PATH. Make sure no real deployment environment is loaded. Keep an extracted previous 3.0.0 dist directory. Use a terminal with network permission for npm advisories. Set BUDGET_PANDA_PLAYWRIGHT to the absolute package entry, BUDGET_PANDA_CHROMIUM to the browser executable and BUDGET_PANDA_CADDY if Caddy is outside PATH.

```sh
npm ci
npm --prefix infra ci
tools_dir="$(mktemp -d)"
npm install --prefix "$tools_dir" --no-save playwright@1.62.1 axe-core@4.11.1
"$tools_dir/node_modules/.bin/playwright" install chromium
export BUDGET_PANDA_PLAYWRIGHT="$tools_dir/node_modules/playwright"
export BUDGET_PANDA_AXE="$tools_dir/node_modules/axe-core/axe.min.js"
bash infra/ops/get-services.sh "$HOME/bp-tools-rc2"
export BP_AUTH_DIR="$HOME/bp-tools-rc2"
export BP_AUTH_BIN="$BP_AUTH_DIR/auth" BP_REST_BIN="$BP_AUTH_DIR/postgrest"
export BP_PREVIOUS_DIST=/secure/previous/Budget-Panda/dist
bash infra/ops/verify-release.sh
node infra/ops/public-check.mjs
cfn-lint -r us-east-1 -t infra/aws/service.yaml
```

This procedure creates disposable databases and processes on loopback. It must never target a real household. Review the evidence under docs/verification/rc2. Earlier directories contain historical results only.

The supplied release test runs the theme suite within the browser checks. Set BUDGET_PANDA_AXE to run its optional accessibility scans. The public-build verifier and default test profile use no private operator secrets. The synthetic profile checks in docs/verification/rc2/pinned.txt used local request interception and no live hosted project.

## Limitations before public release

Complete the live controls above. Finish multilingual coverage beyond the selected labels and reports, add immutable per-transaction FX storage before claiming a full multiledger system, and validate device behavior with the signed APK. This RC supports private receipt images only, with no general document library. The installation wizard is operator-only. No live infrastructure administration console is exposed. The release includes CloudFormation and no separate Terraform project. The administrator must agree on the repository license and verify third-party distribution rights. The published Git source URL is needed to embed permanent deployment buttons.
