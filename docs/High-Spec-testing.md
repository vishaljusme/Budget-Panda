# High-Spec regression testing

## 3.3.0-preview.2

See [the device transfer consistency review](Planner-preview2.md) and fresh evidence in `verification/preview2/`. Applicable High-Spec and OWASP business logic/input handling, concurrent write/integrity, local profile isolation, API/tenant fixture, and release packaging controls were reviewed without changing the hosted SQL contract. The new browser fixture is part of `test:security:browser`. Local engineering results do not establish target authorization, provider policy, or independent security certification.

## 3.3.0-preview.1

Read the [planner release notes](Planner-preview.md) for test scope, reproduction steps, deployment gates and rollback. The existing project mapping was used for this preview. Coverage adds a household owner transfer, competing browser writes, rejected stale snapshots, recalculation across a year boundary, goal and debt projections, mobile layouts and accessibility. Live providers still require separate checks. This is an engineering regression review. It carries no independent security certification.

## 3.2.0-rc.6

The [RC6 test record](verification/public/historical-evidence.md) includes the pre-repair assessment, test output and remaining provider checks. Web coverage includes account recovery, callback cleanup, guest access and privacy while printing. API coverage includes role decisions, request policy, server error handling and session changes. Source and release coverage includes dependency review, integrity checks, reproducible web artifacts and offline rollback. Business workflows include household edits, recurrence, file handling and group splits.

This run follows the project mapping and pinned High-Spec reference below. The upstream checklist was not independently refreshed. No third-party penetration testing or certification is represented. See [RC5](RC5-web.md) for the previous release.

## 3.2.0-rc2

See the [RC2 review](platform/Release.md) for scope, retests and the nine release controls. The original 3.0.0 coverage notes appear below for traceability.

| Review area | RC2 evidence | Before rollout |
|---|---|---|
| Web and identity | Full-stack local login, password visibility, profile isolation, recovery expiry and replay denial, MFA, selective logout, device checks, offline error handling, receipts and CSV rendering | Real identity callbacks, assistive technology and physical mobile testing |
| API and tenant separation | RPC allowlist, allowed methods, CORS, session guard, row ownership, workspace inheritance, private objects, account removal, guest assignments and authenticated request limits | Real provider RLS, CDN, trusted proxy and multi-replica quotas |
| Source and supply chain | Reviewed changed configuration, UI, authentication, API, storage and Android code. Two locked installs, static bundle scans, both npm audits and signature verification | Owner-controlled build runner, key custody, licensing and cloud permission review |
| Business logic | Shared expenses, assigned budgets, recurring overrides, timeline, partial imports, report exports, record ID reuse and backup restoration | Representative staging data and restore timing |

The references guide this defensive review. No external certification or third-party penetration test is implied. The test report and exact build checksums belong to RC2.

---

## 3.0.0 history

Budget-Panda 3.0.0 · 15 December 2026

This release carries forward the existing project tests based on the [High-Spec checklists](https://github.com/CYB3R-BO1/High-Spec/tree/e7c4729e3a000ca57de05366fbd19f00da5f2611/checklists) and [playbooks](https://github.com/CYB3R-BO1/High-Spec/tree/e7c4729e3a000ca57de05366fbd19f00da5f2611/playbooks). The pinned reference comes from the prior package. Its upstream revision was not independently refreshed in this run.

## New design checks

The browser suite runs `tests/design-browser.mjs` with synthetic entries. It checks 14 viewport widths from 320 through 1,440 pixels. It covers preview controls, category details, sample isolation, keyboard dismissal, reduced motion, empty-month actions, phone navigation, saved themes, cash flow chart modes and the remembered workspace. The production welcome page has no ledger dependency and writes no preview entries. Its own illustrations, font and icons ship locally.

The 3.0 suite also exercises a synthetic receipt through the real English reader, browser-only attachments, tag search, entry deletion and undo, the privacy screen, dashboard layout persistence, month validation, end-dated bills and recording payment. Phone events simulate a long press and left and right swipes. Database tests add a private account document and check the member projection and edit refusal. The guest scenario checks the generated invitation URL and QR rendering. The test uses the existing assignment flow without sending real messages.

The separate automated accessibility pass uses axe-core 4.11.1 on Chromium at 390, 800 and 1,440 pixels. The pages include welcome, overview, online setup, local groups, accounts, goals, subscriptions, insights, customization, appearance, expense entry and group details. The check is a sample of WCAG A and AA rules. Manual screen reader, physical phone and browser compatibility testing remain open.

## Applied controls

- Verified the anonymous role has five read-only public routines and no access to application tables. Authenticated record updates retain column and family restrictions.
- Tested a local Supabase-compatible flow with a simulated identity and email service. The real SDK exchanges the callback code and a disposable PostgreSQL database runs the application schema. Test identities and credentials are isolated from the web distribution.
- Exercised an outdated schema message, form sign-in, family creation, invited membership, role-based visibility, recovery, sign-out, reload, guest assignment and revocation. Test service availability and session loss are distinct cases.
- Confirmed direct edits and deletes send an empty query string to the new POST routine. Verified stale comparisons fail, input is bounded and imported rows roll back together on conflict.
- Checked CSV formula escaping, literal previews, cancelled uploads, stable repeat imports, moved group shares, retained historical records and paise-level split calculations.
- Inspected package contents, Android URL handling, deployment headers, project-origin constraints and synthetic environment isolation. The release test includes a Linux promotion and rollback with a stored expense.

The application contains no first-party AI, GraphQL, SSO or MFA workflow. Actual provider settings and delivery are separately accepted by the deployer. These checks cover the portable release. They do not certify a hosted instance.

# Repeat the checks

## Source and database

Use Node.js 24 from the repository root. The security command runs the regular unit suite, a disposable PostgreSQL integration database and the monthly ledger query-plan check. The query used the family/date index on 11,680 synthetic entries. The advisory check uses the npm registry.

```sh
npm ci
npm run test:security
npm audit
```

## Browser and Linux

Run the browser checks from a clean checkout with the deployment-specific Supabase build variables unset. The script builds the portable site and exercises browser, member, owner and guest flows using a local provider fixture. On a Linux test machine with Chromium’s system libraries, this example installs Playwright separately from the application.

```sh
tools_dir="$(mktemp -d)"
npm install --prefix "$tools_dir" --no-save playwright
"$tools_dir/node_modules/.bin/playwright" install chromium
export BUDGET_PANDA_PLAYWRIGHT="$tools_dir/node_modules/playwright"
npm run test:security:browser
```

To use an existing Chromium install, set BUDGET_PANDA_CHROMIUM to its executable. With Caddy on PATH and the original web 2.1.0 distribution available, run the optional Linux drill with this command.

```sh
node tests/release-linux.mjs /path/to/2.1.0/dist
```

Caddy served the configured security headers. A saved expense survived the 2.1.0 → 3.0.0 switch, rollback and reactivation at the same address. The 1.2.0 Android launcher source passed 40 address and 44 workspace policy cases. A fully configured 2.0.2 or 2.1.0 site needs no SQL update.

## Before public rollout

The local checks cover access control, input validation, errors, the monthly index and Linux rollback. The database fixture also verified the guest-write and account-removal limits. For a synced deployment, verify the actual Auth and REST origin policy, sign-in and recovery limits, and recovery email delivery, single use and expiry within 30 minutes. Check public HTTPS and alert delivery and confirm the rollback in your own hosting project.

For source changes, trace user input into SQL, HTML and any new dynamic execution paths. For each new finding, record the release, fixture role, intended behavior, observed result, affected records and retest outcome. Keep tokens and real household details out of the evidence. See RELEASE-CHECKS.txt for the nine deployment checks.
