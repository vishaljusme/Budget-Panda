# Shared motion across themes | 3.2.0-rc.4

21 December 2026 · Web release candidate. This update extends [RC3](RC3-web.md). It leaves the financial data model, server setup, API v1 discovery contract, Android launcher and signing identity unchanged.

## What to try

Choose any palette in **Settings → Appearance**. Try **Overview → Tracker → Budget plan** on the desktop sidebar, the mobile dock or the interactive sample. The selection follows the same 370 ms movement in all 13 themes and System mode. The active item changes immediately. Tapping a second destination while moving sends the highlight directly from its current position. Theme and accent changes blend surface colors over 220 ms. Your saved palette stays selected.

The [design guide](Design-references.md) covers hover and press feedback, switches, menus, goal progress, chart reveals and verification feedback. A touch screen uses tap feedback. Hover effects require a pointing device. Enabling reduced motion stops the moving highlight, even during a transition. Forced colors preserve an explicit outline.

## Maintaining consistency

Keep shared motion in `src/motion.css` and selection placement in `src/Glide.jsx`. Define theme colors with the existing tokens. When adding a palette, update the expected option count in `tests/motion-browser.mjs` and run both browser and managed checks. Do not delay a form submission, state change or financial value for an animation.

## Pick the right deployment

| Artifact | Intended use |
|---|---|
| Source package, including the prebuilt browser-only `dist/` | Development, public repository preparation and a local budget. Rebuild for shared access. |
| Separate managed web archive | Static assets compiled for the existing project. The root contains `index.html`, `_headers` and the mobile descriptor. It includes public client configuration. Keep it out of a generic upstream repository. Use only on the intended trusted origin. |
| Existing Android launcher | Open the same approved HTTPS web address. This web release includes no replacement binary. Native Android behavior and upgrade signing need their own verification. |

A local browser budget belongs to the browser profile and site origin. Changing the site, switching to an online workspace or using private browsing can make a local ledger appear empty. Return to the original site and choose **Use this browser**. Export the ledger before clearing site storage or moving devices. Never use a production ledger in a preview.

### Restore shared sign-in on a fresh browser

A site compiled in browser mode has no shared backend to discover. Saving connection settings in one browser does not configure other devices. Build once with the correct public settings. Never put a database password, secret key or service-role credential in Vite variables, source control, Android or a static upload.

1. Verify the existing project, the exact HTTPS origins, email provider and permitted redirects with the project owner. Keep the old deployment ID, a verified backup and a rollback target. For a working RC1, RC2 or RC3 with schema status 7, skip database setup. For a new project see [managed Supabase](platform/Managed-Supabase.md).
2. In each host's build settings set the four variables below. Use plain names in the name field, with values entered separately. Set the expected origin independently from a trusted project record. Use a dedicated staging project for tests that sign in or write data.
3. Build with Node 24 and the supplied lockfile from the directory containing `package.json`. The last command checks the expected mode, public settings and the static output for forbidden files and test markers. It cannot validate live permissions.
4. Deploy the **rebuilt** output to the correct site. For [Cloudflare Workers](platform/Cloudflare.md), select the existing Worker name, preserve its configuration and publish the complete static asset set with header rules. Do not overwrite an unrelated Worker script or custom API. For [Vercel](platform/Vercel.md), use the existing project, production scope and root `vercel.json`. Make sure the committed revision actually contains this update before triggering a Git build.
5. Confirm `/budget-panda.json` reports `managed`, version `3.2.0-rc.4`, API 1 and the intended project. Load `/?workspace=online` and `/?workspace=cloud&area=guest` in a clean profile. Expect family email and password, then Group ID and guest email. Check the normal home page, the browser option and the sample separately.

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

The existing Cloudflare Worker and Vercel production alias received direct web deployments. The Git repository has not changed. Merge this source before the next automatic build to avoid reverting the interface. No hosted project configuration or database changes were made. The Vercel preview initially stopped because production configuration was absent from preview scope. An isolated preview then built successfully with test-only public values. Production used the existing managed project.

Cloudflare reported 100% traffic on the new version. A standalone HTTP check returned 403, so the public sample was checked in a regular browser on both hosts. Both opened Tracker and returned to Overview with the same selected state, icon animation and button transition timings. The Vercel production descriptor matched the managed build. Both site origins received successful public Auth settings and schema status responses. Schema status was 7. These checks do not establish that a signed-in account can access its records. Administrative access to the active Supabase project was unavailable.

### Local regression tests

The core suite passed 95 tests and the platform suite passed 24. PGlite ran the packaged SQL with modeled Auth roles and synthetic households. The browser suite checked 14 widths, 121 rendered states and 77 automated accessibility scans with no reported failures. A separate managed test used intercepted requests at four widths. Both the browser and managed builds passed the motion suite for all themes, System light and dark, accent overrides, compact spacing, rapid navigation, reduced motion and forced colors. These checks used Chromium with simulated mobile viewports.

Both npm audits reported zero known vulnerabilities at test time. Rebuilding produced 53 matching files per mode. See [test output](verification/public/historical-evidence.md) and [browser build checksums](verification/rc4/web-dist.sha256). Verify the supplied browser build from the source root with `sha256sum -c docs/verification/rc4/web-dist.sha256` before replacing it with a managed build.

The following review applies the project's nine controls and its [High-Spec](High-Spec-testing.md) and [OWASP](https://github.com/Alexanderdunlop/OWASP-AI-Security-Prompts) references to the changed web flows. It is a focused regression review. The prior [platform review](platform/Release.md) records the earlier standalone, mobile and infrastructure results separately.

| Control | RC4 evidence | Still to verify at the destination |
|---|---|---|
| 1. Access | Simulated owner, member and guest sign-in, private rows, guest removal, member removal, self-deletion, sign-out and family isolation. | Real account sessions, current grants, private object access and other identity providers. |
| 2. Recovery | Synthetic link exchange, callback cleanup, new password, fresh login, invalid code, corrected code and sign-out. | Real email, recovery link expiry within 30 minutes, replay denial, bot checks and redirect allowlists. |
| 3. Input | Literal CSV labels, import cancellation and replay, receipt validation and recognition, shared entries, recurrence and corrected OTP input. | Hosted upload limits and native mobile input behavior. |
| 4. CORS | Public Auth settings and status responses accepted both site origins. | Effective preflight, authenticated routes and denied origins in staging. |
| 5. Limits | Local platform tests for bounded requests and throttling. | Production account, proxy, IP, resend and provider limits. |
| 6. Errors | Invalid code preserved for correction without a success signal. Simulated outages retained guest drafts and revoked access closed them. | Redacted production logs, provider errors and real network loss. |
| 7. Indexes | The monthly query selected `hearth_month_records` across 11,680 synthetic rows in 32 households. | Production query latency under representative load. |
| 8. Logging and alerts | Local platform tests include notification behavior. The static web release adds no tracker. | Alert delivery, log retention, redaction and operator access. |
| 9. Recovery of a release | The base setup SQL is unchanged. Existing provider versions were identified before rollout. | Timed production rollback, disaster recovery and restores on independent infrastructure. |

### Reproduce the local checks

Use a clean directory and an isolated environment. The browser suite expects no project variables or profile. Point `BUDGET_PANDA_PLAYWRIGHT` to a local Playwright module, `BUDGET_PANDA_CHROMIUM` to Chromium and `BUDGET_PANDA_AXE` to axe.min.js as described in the [test prerequisites](platform/Release.md). Use the independent managed build above for the last two commands. Use an isolated browser and synthetic records.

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
node tests/motion-browser.mjs /path/to/managed-dist
```

### Rollback

Keep the last known good version for **each origin and mode**. Return the Worker to its prior version or restore its complete asset set and headers. Promote the previous known-good Vercel deployment. Verify the descriptor, sign-in, sample isolation and a synthetic record on the same origin. A browser-only Worker rollback brings back per-device setup. If shared sign-in is required, prefer a previously verified managed build. Do not clear IndexedDB, replace the Supabase project, import a second copy of the ledger or re-run setup SQL for a web-only rollback.

Physical Android, manual assistive technology, actual email delivery, production rate limits, the provider console, standalone Linux hosts and additional cloud providers were outside this web retest. The test results do not certify those environments.
