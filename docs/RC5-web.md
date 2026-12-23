# Web release protection | 3.2.0-rc.5

21 December 2026 · Web release candidate built on [RC4](RC4-web.md). The web screens and motion, API version, database scripts, Android launcher and signing identity are unchanged. The deployed web build uses the existing managed project. No migration is required.

## What changed

- Vite copies a limited set of public assets, minifies the app, gives application scripts and styles content-based names and refuses builds configured to emit source maps. The local browser setup retains its SQL download. Managed, self-hosted and standalone PostgreSQL builds omit setup SQL from their web roots. The source version remains in `public/setup.sql` for provisioning.
- Every build runs a read-only BLA inspection on the final output. The build fails on embedded source text, map references or incomplete inspection. A separate review of static files rejects unexpected names, links, credential patterns, debug directives and unsafe deployment profiles. Use a new, empty build directory. Never upload a failed output directory.
- The HTML document pins its startup script and stylesheet with SHA-384 subresource integrity. Publish the entire output atomically. Disable CDN transformations that change JS or CSS bytes. This check covers the initial entry files. It does not cover every lazy chunk or a replacement of both HTML and assets.
- Ordinary users receive no new code from BLA, remote scripts or telemetry. The browser can still inspect downloaded code. A public repository can still be copied. Private records rely on authentication, server authorization and database policy. No anti-debugging, misleading instructions or deliberate resource exhaustion is enabled.

### Scanner provenance and maintenance

The [BLA project](https://github.com/qybaihe/bla) was identified from the [reference reel](https://www.instagram.com/reel/DhLHzFCg8g3/). The cover and public caption were available. This release includes just the read-only release inspection module from [bla-agents 3.10.18](https://www.npmjs.com/package/bla-agents/v/3.10.18), copied byte for byte from `package/dist/core/release-exposure.js` to `infra/ops/bla-exposure.mjs`. See the [MIT notice](../infra/ops/BLA-LICENSE). It uses built-in Node modules. The full CLI, MCP server and agent setup are absent. No external service or paid account is required.

The npm tarball SHA-512 in base64 is `s8W0YC7PSwZ+lEsCkmp1SrD56h87ZKRLBAxva7EM8l4aBuEaKtdCr9S9OMI66qFHid9FDR63DawNPXe5IEjihA==`. The scanner SHA-256 is `bb5b7fe9c6f94e55442977fc6dc3da73009722190986615e4e3c77a205236c00`. On upgrade, review the upstream license, diff the module, verify package integrity and refresh the digest test only after review. The scanner is vendored, so npm audit alone cannot track it.

The build checks a stable local tree, with at most 2 MiB per file and 32 MiB total. Split large assets into smaller complete files. Do not disable the check to accept an incomplete scan. Credential patterns are an additional precaution and cannot detect every secret.

### Source-map requests

The public build contains no actual .map files or map links. Cloudflare uses `_redirects` to respond to the common `/assets/index.js.map` path and the current entry's map path with a fixed, empty 52-byte JSON document containing no source, names or mappings. Vercel has same-origin rules in `vercel.json`. The observed Vercel responses denied map requests with HTTP 403. A denial or 404 is safe. Do not weaken access controls to produce a 200 response. The standalone API has no map route.

If you already have authorized request logs, export only the request path field, one path per line, without queries, cookies, IPs, profiles or tokens. Count requests locally with the following command.

```sh
npm run --silent audit:maps < paths.txt
```

The result counts the generic index path, hashed bundle paths, other map paths and ignored rows. No new log collection or alerts were activated. Requests may be made by ordinary developers and monitoring tools. A count alone cannot identify a person or prove copying.

## Pick the right deployment

| Artifact | Intended use |
|---|---|
| Source package, including the prebuilt browser-only `dist/` | Development, public repository preparation and a local budget. Rebuild for shared access. |
| Separate managed web archive | Static assets compiled for the existing project. The root contains `index.html`, `_headers` and the mobile descriptor. It includes public client configuration. Keep it out of a generic upstream repository. Use only on the intended trusted origin. |
| Existing Android launcher | Open the same approved HTTPS web address. This web release includes no replacement binary. Native Android behavior and upgrade signing need their own verification. |

A local browser budget belongs to the browser profile and site origin. Changing the site, switching to an online workspace or using private browsing can make a local ledger appear empty. Return to the original site and choose **Use this browser**. Export the ledger before clearing site storage or moving devices. Never use a production ledger in a preview.

### Restore shared sign-in on a fresh browser

A site compiled in browser mode has no shared backend to discover. Saving connection settings in one browser does not configure other devices. Build once with the correct public settings. Never put a database password, secret key or service-role credential in Vite variables, source control, Android or a static upload.

1. Verify the existing project, the exact HTTPS origins, email provider and permitted redirects with the project owner. Keep the old deployment ID, a verified backup and a rollback target. For a working RC1, RC2, RC3 or RC4 with schema status 7, skip database setup. For a new project see [managed Supabase](platform/Managed-Supabase.md).
2. In each host's build settings set the four variables below. Use plain names in the name field, with values entered separately. Set the expected origin independently from a trusted project record. Use a dedicated staging project for tests that sign in or write data.
3. Build with Node 24 and the supplied lockfile from the directory containing `package.json`. The last command checks the expected mode, public settings and the static output for forbidden files and test markers. It cannot validate live permissions.
4. Deploy the **rebuilt** output to the correct site. For [Cloudflare Workers](platform/Cloudflare.md), select the existing Worker name, preserve its configuration and publish the complete static asset set with both header and redirect rules. Do not overwrite an unrelated Worker script or custom API. For [Vercel](platform/Vercel.md), use the existing project, production scope and root `vercel.json`. Make sure the committed revision actually contains this update before triggering a Git build.
5. Confirm `/budget-panda.json` reports `managed`, version `3.2.0-rc.5`, API 1 and the intended project. Load `/?workspace=online` and `/?workspace=cloud&area=guest` in a clean profile. Expect family email and password, then Group ID and guest email. Check the normal home page, the browser option and the sample separately.

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=replace_with_your_publishable_key
BP_EXPECT_MODE=managed
BP_EXPECT_PROJECT=https://your-project.supabase.co
```

```sh
# Run with all four values set in the build environment.
npm ci
npm run build
node infra/ops/public-check.mjs dist
```

If the form still opens setup, inspect the deployed descriptor and active branch first. A stale site or browser build needs the correct compiled assets. Runtime bindings alone will not change a Vite bundle. For an email or bot-check error, verify the provider settings, redirect origin, code template, CAPTCHA client requirements and mail delivery with a dedicated test account. Do not weaken bot protection to fix the page.

## Release evidence and limits

Cloudflare and Vercel received direct deployments. Update the Git source before the next automatic deployment. No environment variable, signing key, user data or database change was made. The Vercel preview used synthetic settings. Production used the existing public configuration. The production Vercel build log confirmed a successful BLA check. Its entry HTML and managed descriptor matched local output. Cloudflare routed all traffic to the staged version and retained the existing headers. A separate command-line request for its descriptor returned 403. The live browser loaded both sample dashboards and switched between Overview and Tracker with the selected animation intact. The Cloudflare index marker returned empty arrays. Public Auth settings and schema status returned 200 for both site origins before and after rollout. The status value remained 7.

The first local integrity check caught an incorrect hash caused by computing it before Vite finished rewriting the JavaScript. Moving the calculation after final bundling fixed it. A browser test initially required an exact title that also includes a sample label. It now selects the named preview group. All retests passed.

### Results

- 103 core and 24 platform tests passed. Synthetic households, simulated identity callbacks and PGlite exercised the packaged permissions and guest restrictions. Both npm audits reported zero known vulnerabilities at the time of testing.
- The browser suite checked 14 widths, 121 rendered states and 77 automated accessibility scans with no reported failure. The managed suite intercepted backend requests. Both builds passed 13 palettes and System mode.
- BLA completed on 42 JavaScript and CSS files per build with zero findings and zero skipped files across browser, managed, self-hosted and PostgreSQL configurations. Isolated Chromium accepted the originals and blocked a modified startup script in all four configurations. Self-hosted and PostgreSQL checks here used sample settings without live provider connections.
- Browser and managed rebuilds matched byte for byte across 55 and 54 files respectively. A local Caddy drill switched from RC4 to RC5, rolled back and promoted RC5 again while retaining a synthetic expense. It also checked receipt reading, guest behavior, headers and incomplete activation rejection.

See [test evidence](verification/public/historical-evidence.md) and [browser build checksums](verification/rc5/web-dist.sha256). Run `sha256sum -c docs/verification/rc5/web-dist.sha256` before rebuilding the supplied browser output.

The following review applies the project's nine controls and its [High-Spec](High-Spec-testing.md) and [OWASP](https://github.com/Alexanderdunlop/OWASP-AI-Security-Prompts) references to the changed web flows. It is a focused regression review. The prior [platform review](platform/Release.md) records the earlier standalone, mobile and infrastructure results separately.

| Control | RC5 evidence | Still to verify at the destination |
|---|---|---|
| 1. Access | Simulated owner, member and guest sign-in, private rows, guest removal, member removal, self-deletion, sign-out and family isolation. | Real account sessions, current grants, private object access and other identity providers. |
| 2. Recovery | Synthetic link exchange, callback cleanup, new password, fresh login, invalid code, corrected code and sign-out. | Real email, recovery link expiry within 30 minutes, replay denial, bot checks and redirect allowlists. |
| 3. Input | Literal CSV labels, import cancellation and replay, receipt validation and recognition, shared entries, recurrence and corrected OTP input. | Hosted upload limits and native mobile input behavior. |
| 4. CORS | Public Auth settings and status responses accepted both site origins. | Effective preflight, authenticated routes and denied origins in staging. |
| 5. Limits | Local platform tests for bounded requests and throttling. | Production account, proxy, IP, resend and provider limits. |
| 6. Errors | Invalid code preserved for correction without a success signal. Simulated outages retained guest drafts and revoked access closed them. | Redacted production logs, provider errors and real network loss. |
| 7. Indexes | The monthly query selected `hearth_month_records` across 11,680 synthetic rows in 32 households. | Production query latency under representative load. |
| 8. Logging and alerts | Local platform tests include notification behavior. The static web release adds no tracker. | Alert delivery, log retention, redaction and operator access. |
| 9. Recovery of a release | The setup SQL is unchanged. The RC4 targets were verified before rollout and a local Caddy rollback passed. | Timed production rollback, disaster recovery and restores on independent infrastructure. |

### Reproduce the local checks

Use a clean directory and an isolated environment. The browser suite expects no project variables or profile. Point `BUDGET_PANDA_PLAYWRIGHT` to a local Playwright module, `BUDGET_PANDA_CHROMIUM` to Chromium and `BUDGET_PANDA_AXE` to axe.min.js as described in the [test prerequisites](platform/Release.md). Use the independent managed build above for the last three commands. Use an isolated browser and synthetic records.

```sh
npm ci
npm --prefix infra ci
npm run test:security
npm run test:platform
npm run test:security:browser
BP_EXPECT_MODE=browser node infra/ops/public-check.mjs dist
npm audit
npm --prefix infra audit
node tests/entry-integrity-browser.mjs dist
node tests/entry-integrity-browser.mjs /path/to/managed-dist
node tests/glacier-browser.mjs /path/to/managed-dist
node tests/motion-browser.mjs /path/to/managed-dist
```

### Rollback

Keep the last known good version for **each origin and mode**. Return the Worker to its prior version or restore its complete asset set and headers. Promote the previous known-good Vercel deployment. Verify the descriptor, sign-in, sample isolation and a synthetic record on the same origin. A browser-only Worker rollback brings back per-device setup. If shared sign-in is required, prefer a previously verified managed build. Do not clear IndexedDB, replace the Supabase project, import a second copy of the ledger or re-run setup SQL for a web-only rollback.

Physical Android, manual assistive technology, actual email delivery, production rate limits, the provider console, standalone Linux hosts and additional cloud providers were outside this web retest. The test results do not certify those environments.
