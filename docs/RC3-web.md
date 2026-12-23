# Glacier web update | 3.2.0-rc.3

21 December 2026 · Applies to the Budget-Panda web client. This is a release candidate. The existing server schema, API v1 discovery contract and Android signing identity remain unchanged. See [the design guide](Design-references.md) for the reference links and interaction rules.

## What changed

The dashboard gives balance, income, spending and the monthly plan separate cards. Glacier adds a blue navigation highlight, a phone dock, chart transitions, hover feedback and controls for showing and moving dashboard panels. The previously selected theme takes precedence. Use **Settings → Appearance → Glacier** to try the new palette. The hold option on this screen adds a pointer safeguard to the last step of ledger entry removal.

A verification code still uses a single autofillable field. Incorrect digits can be corrected in place. The success animation waits for a provider result. Visual feedback never authorizes access. The original email, password, recovery, family and assigned guest workflows remain in place.

The receipt worker now loads its model and WebAssembly data as smaller, hashed same-origin assets. Keep the four model files together with the worker. The app processes a selected receipt on the device. Attaching a receipt to an entry can still save it with that entry under the configured storage policy.

## Pick the right deployment

| Artifact | Intended use |
|---|---|
| Source package, including the prebuilt browser-only `dist/` | Development, public repository preparation and a local budget. Rebuild for shared access. |
| Separate managed web archive | Static assets compiled for the existing project. The root contains `index.html`, `_headers` and the mobile descriptor. It includes public client configuration. Keep it out of a generic upstream repository. Use only on the intended trusted origin. |
| Existing Android launcher | Open the same approved HTTPS web address. This web release includes no replacement binary. Native Android behavior and upgrade signing need their own verification. |

A local browser budget belongs to the browser profile and site origin. Changing the site, switching to an online workspace or using private browsing can make a local ledger appear empty. Return to the original site and choose **Use this browser**. Export the ledger before clearing site storage or moving devices. Never use a production ledger in a preview.

### Restore shared sign-in on a fresh browser

A site compiled in browser mode has no shared backend to discover. Saving connection settings in one browser does not configure other devices. Build once with the correct public settings. Never put a database password, secret key or service-role credential in Vite variables, source control, Android or a static upload.

1. Verify the existing project, the exact HTTPS origins, email provider and permitted redirects with the project owner. Keep the old deployment ID, a verified backup and a rollback target. For a working RC1 or RC2 with schema status 7, skip database setup. For a new project see [managed Supabase](platform/Managed-Supabase.md).
2. In each host's build settings set the four variables below. Use plain names in the name field, with values entered separately. Set the expected origin independently from a trusted project record. Use a dedicated staging project for tests that sign in or write data.
3. Build with Node 24 and the supplied lockfile from the directory containing `package.json`. The last command checks the expected mode, public settings and the static output for forbidden files and test markers. It cannot validate live permissions.
4. Deploy the **rebuilt** output to the correct site. For [Cloudflare Workers](platform/Cloudflare.md), select the existing Worker name, preserve its configuration and publish the complete static asset set with header rules. Do not overwrite an unrelated Worker script or custom API. For [Vercel](platform/Vercel.md), use the existing project, production scope and root `vercel.json`. Make sure the committed revision actually contains this update before triggering a Git build.
5. Confirm `/budget-panda.json` reports `managed`, version `3.2.0-rc.3`, API 1 and the intended project. Load `/?workspace=online` and `/?workspace=cloud&area=guest` in a clean profile. Expect family email and password, then Group ID and guest email. Check the normal home page, the browser option and the sample separately.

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

The web release extends the checked RC2 package. It went to the existing Worker and Vercel production destinations by direct deployment. It did not update the Git repository. Both public pages offered family and group guest forms. The public Auth settings and schema status endpoints answered successfully for both site origins. The client status was 7. No hosted database change was performed. Access to the active Supabase project's administration settings was unavailable.

Local runs used synthetic records. The core suite passed 95 tests and the platform suite passed 24. The database suite used PGlite with modeled Auth roles and the packaged PostgreSQL policies. Browser checks included 14 landing-page widths, 121 rendered states and 77 automated accessibility scans with no reported failure. Separate managed-profile tests used intercepted requests and four widths. The two npm audits reported no known dependency vulnerabilities at test time.

The following review applies the project's nine controls and its [High-Spec](High-Spec-testing.md) and [OWASP](https://github.com/Alexanderdunlop/OWASP-AI-Security-Prompts) references to the changed web flows. It is a focused regression review. The prior [platform review](platform/Release.md) records the earlier standalone, mobile and infrastructure results separately.

| Control | RC3 evidence | Still to verify at the destination |
|---|---|---|
| 1. Access | Simulated owner, member and guest sign-in, private rows, guest removal, member removal, self-deletion, sign-out and family isolation. | Real account sessions, current grants, private object access and other identity providers. |
| 2. Recovery | Synthetic link exchange, callback cleanup, new password, fresh login, invalid code, corrected code and sign-out. | Real email, expiry, replay denial, bot checks and redirect allowlists. |
| 3. Input | Literal CSV labels, import cancellation and replay, receipt validation and recognition, shared entries, recurrence and corrected OTP input. | Hosted upload limits and native mobile input behavior. |
| 4. CORS | Public Auth settings and status responses accepted both site origins. | Effective preflight, authenticated routes and denied origins in staging. |
| 5. Limits | Local platform tests for bounded requests and throttling. | Production account, proxy, IP, resend and provider limits. |
| 6. Errors | Invalid code preserved for correction without a success signal. Simulated outages retained guest drafts and revoked access closed them. | Redacted production logs, provider errors and real network loss. |
| 7. Indexes | The monthly query selected `hearth_month_records` across 11,680 synthetic rows in 32 households. | Production query latency under representative load. |
| 8. Logging and alerts | Local platform tests include notification behavior. The static web release adds no tracker. | Alert delivery, log retention, redaction and operator access. |
| 9. Recovery of a release | The base setup SQL is unchanged. Existing provider versions were identified before rollout. | Timed production rollback, disaster recovery and restores on independent infrastructure. |

### Reproduce the local checks

Use a clean directory and an isolated environment. The browser suite expects no project variables or profile. Point `BUDGET_PANDA_PLAYWRIGHT` to a local Playwright module, `BUDGET_PANDA_CHROMIUM` to Chromium and `BUDGET_PANDA_AXE` to axe.min.js as described in the [test prerequisites](platform/Release.md). Use the independent managed build above for the final command. The managed test intercepts requests within its own test browser.

```sh
npm ci
npm --prefix infra ci
npm run test:security
npm run test:platform
npm run test:security:browser
BP_EXPECT_MODE=browser node infra/ops/public-check.mjs dist
npm audit
npm --prefix infra audit
node tests/glacier-browser.mjs /path/to/managed-dist
```

### Rollback

Keep the last known good version for **each origin and mode**. Return the Worker to its prior version or restore its complete asset set and headers. Promote the previous known-good Vercel deployment. Verify the descriptor, sign-in, sample isolation and a synthetic record on the same origin. A browser-only Worker rollback brings back per-device setup. If shared sign-in is required, prefer a previously verified managed build. Do not clear IndexedDB, replace the Supabase project, import a second copy of the ledger or re-run setup SQL for a web-only rollback.

Physical Android, manual assistive technology, actual email delivery, production rate limits, the provider console, standalone Linux hosts and additional cloud providers were outside this web retest. The test results do not certify those environments.
