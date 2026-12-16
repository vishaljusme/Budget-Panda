# Budget-Panda · Historical portable reference

See [the current README](README.md) for 3.2.0-rc2.

## Existing application reference

The retained sections below describe the 3.0.0 portable feature set. Follow the guides above for deployment, current limitations and rollback.

## What changed in 3.0.0

[User guide](docs/Using-3.0.md) · [Vercel](docs/Vercel-install.md) · [Linux](docs/Linux-install.md) · [Upgrade](docs/Upgrade.md) · [Review and test results](docs/Security-review.md)

- **Home** has movable panels, a spending calendar and an explanation of what remains after bills and budget commitments.
- **Money** tracks entries, payment methods, searchable tags, manual account balances, credit cards and loans. Expense entry supports on-device receipt recognition, typed or dictated phrases and manual currency conversion to INR.
- **Plan** includes budgets, savings goals, upcoming bills, EMIs and subscriptions. Marking an installment paid records spending once.
- **Groups** adds illustrated covers, category and payer breakdowns, dated expenses and QR links for assigned guests. The payment suggestions compare two settlement plans.
- **Insights** compares months, highlights category changes and links to entries for review.

Choose **Appearance** for 12 themes, system colors, accent options and compact spacing. Open **All workspaces** or use `?workspace=choose` to switch modes. The welcome screen uses sample figures. The offline HTML demonstration is a separate temporary preview. Deploy the project in the ZIP.

## Start with browser storage

1. Open the site and choose **Start budgeting** or **Use this browser**. The new household starts empty. To open it directly, append `?workspace=device` to the app address.
2. On **Overview**, choose **Add entry** to enter income, an expense or a budget. One-time entries belong to their selected month. **Repeat monthly** supports an end month and later edits to one month or the remaining schedule.
3. Use **Family** to name local participants, **Groups** to split spending, and **Upcoming** to record bills. Use **Settings** to rename your household or switch to a synced workspace.

The app remembers the workspace choice. Browser mode saves financial records in IndexedDB for the current site and browser profile. Anyone who can open that profile can see them. Clearing site data, switching addresses or using private browsing can remove the data or open a different budget. To keep copies of monthly entries, choose **Reports & data → Export CSV**. The PDF is for reading and printing. Monthly exports cover the displayed entries. They do not back up recurrence rules, all group details or account settings.

**Family sign-in** opens the online workspace. Local and synced budgets have separate records. To transfer selected entries, create matching member names in the destination, export the source month to CSV, clear foreign member_id values in the copy, and import it into the destination. Preserve record IDs and dates. Browser profiles have no sign-in credentials. Guest invitations and remote member logins use a synced workspace. To switch without changing either budget, open `?workspace=choose`.

## Deploy with browser storage only

Import the extracted `Budget-Panda/` directory into Vercel with the **Vite** preset, `npm run build` and output directory `dist`. Leave the Supabase environment variables empty. Open your HTTPS deployment and choose **Use this browser**. The archive also includes a prebuilt `dist/` for a static host. Serve the app at a stable address so the browser reopens the same records. The Android app stores browser-mode entries separately from Chrome. Use **Open in browser** in the launcher to reach data in your original profile.

## Budget-Panda 3.0.0 · 15 December 2026

The release includes source, the matching portable build in `dist/`, database scripts, tests and a deployment checklist. Retain your previous archive and deployment for rollback. This version has been verified locally with synthetic households. Confirm your hosting and authentication settings in staging before deploying it to real households.

- **Browser budgets** keep the same IndexedDB stores with optional receipt data and new organizer records. Use the same origin and browser profile. No SQL is required.
- **Upgrading from a fully configured 2.0.2 or 2.1.0 site** requires only the new web files. Keep the existing deployment settings and site address. The schema and API contracts are unchanged.
- **Upgrading a synced 2.0.1 site** requires [the 2.0.2 migration](deploy/upgrade-2.0.2.sql) before switching web builds. Use a dedicated project and a tested backup. A fresh Supabase installation uses [the complete setup](public/setup.sql).
- **Android** can use the existing [1.2.0 URL launcher](android/README.md). Open your updated HTTPS site in it. This source package includes the launcher project. No new APK is needed for the web UI.

[New Linux site](docs/Linux-install.md) · [New Vercel site](docs/Vercel-install.md) · [Upgrade and rollback](docs/Upgrade.md) · [Release review](docs/Security-review.md) · [Checks and staging requirements](RELEASE-CHECKS.txt)

A pending password reset keeps the workspace closed through reloads. Returning to a family tab rechecks membership. Changes to individual synced entries compare the old values inside a database transaction. Reports wait for linked bills and group shares when the organizer is unavailable. Group imports start with fresh access assignments.

## Account deletion and family ownership

Sign in and open **Settings → Delete my account** to delete your own Budget-Panda account. A family head can also open **Family → Remove member** on another member’s card. For a profile that has not joined yet, the action removes the profile and cancels its invitation. Account deletion is permanent.

When the family continues, the member disappears from the active list. Their sign-in and linked group access are revoked. Existing ledger entries, expense shares and settlements stay with the household, so other people's totals and balances stay consistent. Text someone entered in notes and separately exported files can still contain names.

A departing family head must choose a new head from the other active, linked members. The last active account can close the household by typing **DELETE FAMILY**. This erases its online budgets, expenses and groups along with the account. Browser-only groups and previously exported files are separate copies.

A family head removing a linked member also deletes that identity in the dedicated Supabase Auth project. Back up the project and understand the impact before confirming. Never use a shared authentication project for unrelated applications.

## Enter a household expense

Use **Quick expense** on Overview or **Add entry → Expense**. Under **Expense for**, choose **Shared household** to record one charge and keep its payer. Everyone in the family can see the amount and remarks. The payer and family master can edit it. Quick expense uses the signed-in payer. In Add entry the master can choose another payer.

**Allocated budget** lists the selected month’s plans and their remaining amounts, including scheduled plans. Choosing one fills in the category, type and spending scope. Spending matches a budget by category, type and shared household or personal owner. Matching plans are combined. A purchase can exceed the remaining allocation. The budget stays visible with its overage. The Tracker shows a shared expense with its payer. In CSV, the optional `is_shared` column marks household expenses and `member` identifies the payer. Earlier CSVs and saved personal expenses keep their original scope.

Use the month button on Overview to browse years and months. In either expense form, select a day within that budget month. The day calendar supports arrow keys, Home, End and Escape.

## Shared expense groups

For groups linked to your browser budget, choose **Use this browser → Groups**. For the separate standalone group organizer, open `?area=groups` directly. Choose **Create group** to start an empty group for a trip, flatmates, a meal or an event. The optional dinner example illustrates a complete itemized split and is created only when selected.

Choose **Add expense** and enter the payer. Split equally, by exact amounts, percentages, weighted shares, or by receipt item. For an itemized receipt, enter each line total, select who shared it, then enter tax and tip in rupees. **My treat** assigns the entire cost to the payer. **Record payment** supports partial repayments. Check each person’s paid amount, share and remaining balance, export a CSV, or print to PDF.

Device groups are stored in this browser. Clearing site data removes those records. To use guest access and cross-device sync, open **Groups** after signing in as family master. Create a group there or choose **Import from this browser** on the same site and browser, then match participants to family members. Import makes an independent family copy. Later edits apply to whichever copy you open. Assigned members’ shares feed the household tracker in the expense month.

Existing trips appear in Groups and retain their guest IDs and access rules. Use the [upgrade guide](docs/Upgrade.md) for synced deployments. Guest entries save exact per-person amounts. Organizers can reopen the original item lines on receipts saved from the organizer or device workspace.

## Secure workspace addresses

Open the web app over HTTPS for family and guest accounts. Loopback remains available for development. On plain HTTP over a private IPv4 network, the app offers device-only groups for testing. Protect real financial data with HTTPS. A guest opening an invitation for an unfamiliar Supabase project sees its hostname before choosing to share an email for sign-in.

The native Android launcher's source and signing instructions are in `android/`. Choose your own public or private server address in the APK.

## Optional family sync on Vercel and Supabase

Use the following setup when you want hosted family and guest accounts.

The production ZIP includes the compiled frontend in `dist/` and its matching source. On Vercel, import the extracted project root to apply the supplied headers. Vercel rebuilds the app when you set project variables. The included build supports configuration in the UI.

1. Create a Supabase Free project dedicated to Budget-Panda. Open **SQL Editor → New query**, paste the whole file `public/setup.sql` and run it. The script creates public tables named `families`, `members` and `records`. Use a fresh project to avoid clashes with an existing schema.
2. Enable email/password sign-up in Supabase Authentication. Keep email confirmation enabled for invited members. Under **Settings → API Keys**, copy the project URL and a publishable key (legacy anon also works). Keep secret/service-role keys out of the app.
3. Push the project files to a private Git repository. Import that repository into Vercel and select the **Vite** preset. Use Node 24.x, build command `npm run build`, and output directory `dist`. The folder containing package.json is the project root. Alternatively run `npx vercel` from this folder, then `npx vercel --prod` after reviewing the preview.
4. For a shared deployment, set the **public** Vercel environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, then redeploy. Every family member can then use the same URL without configuring each device. For setup entirely in the UI, omit these variables, open **Connection settings**, enter the URL and public key, choose **Verify and continue to sign in**. Repeat on each device used for sign-in or email confirmation. The test checks Supabase Auth and the installed SQL schema.
5. In Supabase **Authentication → URL Configuration**, set Site URL to your exact production origin and add that origin with its root path to allowed redirects. For local development add `http://localhost:5173/`. Open the app and choose **Create an account**. Verify your email, then sign in and choose **Create a family**.
6. The creator becomes the **family master**. In **Family → Add member** enter the member’s name and email. Share your app URL directly. The member signs up, verifies that same email, signs in, and selects **Join a family**. Adding a profile reserves an invitation and does not send email. If invitation emails match in more than one family, supply the family name or ID. A profile without an email can hold budget entries until the master adds an invitation email.

Before production, set the Supabase Auth email OTP expiry to 1,800 seconds or less and verify a recovery link with a dedicated test account. Confirm it expires within 30 minutes and fails on reuse after a completed password reset. Check the project’s sign-in and recovery quotas, alert destination, and previous Vercel deployment. Auth redirect URLs and frontend CSP do not restrict the Supabase API’s CORS response. The current deployment review is in RELEASE-CHECKS.txt.

Supabase's built-in auth mailer can restrict recipients and volume. Configure your own SMTP sender in Supabase before inviting external family email addresses. Email confirmation, recovery delivery and any SMTP provider quotas depend on the project settings.

## Use the workspace

- **Overview** shows monthly income less recorded spending alongside remaining budget and available allocation. Select a week in Cash flow to inspect exact income and expenses, switch to the table for all weeks, or choose Budget pace to compare recorded spending with the plan. In **Budget breakdown**, select a slice or its category label to see the matching monthly entries, member, date, amount and notes. Switch between **Planned** and **Spent** to inspect each total. Quick expense opens the inline form. Recent activity filters income, spending and budget entries. Family masters also see unpaid bills due through the selected month end.
- **Tracker** supports dates, search, member and entry-type filters, remarks and editing. Select a category to inspect or edit an entry. **Budget plan** lists allocations. To start an empty live month, choose **Copy previous month** to copy income and budgets. Expenses keep their original dates.
- The master sees every family member and record. A member sees their own profile, income, budgets and expenses, plus shared household budgets and expenses. They can create, change or delete their own expenses. A member’s Overview totals use entries assigned to that member, including household expenses they paid. The Tracker also shows household expenses paid by other members. The master dashboard distributes shared budgets equally in the member contribution view.
- **Reports & data** includes sample CSV, validated import with preview, CSV export and a downloadable PDF. CSV and PDF exports are scoped to the selected month and the signed-in user’s visibility. Import dates determine the destination month. Current CSV exports retain IDs. Reimporting identical data skips existing records. A conflicting ID rejects the batch.
- In the private hosted edition, **Family sign-in** opens the family login. Enter your own family and profile names to sign in. **Create a new family** opens a separate household. The portable Vercel edition uses verified Supabase email accounts. See [PROVISION.md](PROVISION.md) for both sign-in flows.
- Import a household spreadsheet only in its intended period. The sample CSV uses synthetic data. No named household, account password or personal ledger is preloaded.

## Run and verify

Run `npm run test:security` for the unit, database-permission and query-plan checks. With Playwright and Chromium available, `npm run test:security:browser` builds the site and exercises browser storage, CSV replay, synthetic owner and member sign-in, recovery, group access and logout. [High-Spec test coverage and results](docs/High-Spec-testing.md)

```sh
npm ci
npm run dev
npm test
npm run build
```

After building, run `node tests/browser-storage.mjs` with Playwright and Chromium available to exercise the compiled browser workspace with synthetic records. Set `BUDGET_PANDA_PLAYWRIGHT` to a Playwright module path or `BUDGET_PANDA_CHROMIUM` to an installed Chromium executable if needed.

For authorization tests with a PostgreSQL-compatible test database, run `npm run test:db`. Tests simulate authenticated, unconfirmed, unrelated and anonymous users; they require no cloud credentials. The app does not bundle the test database.

Free-tier providers impose usage and email limits. Review [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Supabase Free](https://supabase.com/pricing), and [Supabase email delivery](https://supabase.com/docs/guides/auth/auth-smtp) when configuring your accounts. Vercel Hobby is intended for personal non-commercial use.

## Monthly schedules and appearance

A new month shows its own entries and the schedules active in that month.

For existing installations, follow the [upgrade guide](docs/Upgrade.md). In **Add entry**, choose **Repeat monthly** and an optional ending month. For example, a December expense ending in February appears in December, January and February. Repeated expenses count toward recorded spending in each scheduled month. Use a budget entry for a forecast.

To change an occurrence, select **Edit** in the tracker, budget plan or dashboard. **This month only** changes that occurrence. **This and future months** replaces the schedule and later overrides from the selected month onward. You can also skip one occurrence or stop future occurrences. Short months use their last valid day. CSV and PDF contain the selected month's resolved values.

The theme control in the top bar saves your appearance preference on this device. The layout adapts to phones, tablets and desktop widths.

Email confirmation and password recovery links use PKCE. Open the link in the browser where you requested it. Set the production site URL and redirect allowlist in Supabase. When Vercel environment variables specify a project, browser settings cannot override it.

## Trips, bills and review

When updating a synced site, follow the [migration instructions](docs/Upgrade.md) before opening the organizer. The family master manages trips, participants, group spending and repayments. Link a trip participant to a family profile to include that person's share in monthly expenses. A named guest's share belongs only to the trip. Record a repayment under Settlements so it changes participant balances without increasing spending or income.

Budget watch on Overview flags categories that have expenses without a positive plan, exceed their plan, or have used at least 90% of it. Select **Review categories**, or open **Budget plan → Plan vs. spent**, to filter by category or member. Expand a category to inspect its plan and expense entries. Amounts use the selected month's records and the profile's existing permissions.

Use Upcoming to track bills and mark them paid. Use Quick expense on Overview for ordinary purchases. Month-end review compares the selected month with the preceding month. Groups opens a dedicated organizer area. Add a named guest under Create group or Edit group, enter their sign-in email and save. A name without an email is available for splits only. Each trip gets a unique, permanent Trip ID, shown in the organizer workspace. Copy ID to share it separately, or use Guest sign-in link to prefill it. Running the latest public/setup.sql also assigns IDs to existing trips. The organizer sends this link to the guest. The link itself grants no access. Clear the guest email and save to revoke access, or close the trip to stop new expenses and edits.

Guests can open Group guest sign-in from the login page, enter their Trip ID, and verify their assigned email. The organizer can assign trip sign-in to any included participant, including a family member, in **Edit group → Guest sign-in access**. The same ID works after renaming, closing, or reopening a trip. On Supabase, enable email authentication and email confirmation, configure custom SMTP to deliver sign-in links to external guests, and allow the deployed guest callback URL (for example, https://your-site.vercel.app/?area=guest&workspace=cloud) in Authentication → URL Configuration. Use the confirmation-link email template and open the link in the browser that requested it. Guests open one assigned trip at a time. They see group totals, their share and their own expense entries. Every read and edit checks the verified account email. A guest session uses a separate authentication storage key. Email delivery depends on the project's Auth/SMTP settings. Pinned Vercel project variables support shared guest links on custom Supabase domains.

On the hosted edition, Budget-Panda authenticates family profiles with their family name, profile name and password. The master can set a private temporary password for a member in Family. In Groups, assign an email to a participant and share the Trip ID. The traveller requests access with the Trip ID, their assigned email and a device name. In **Guest access requests**, confirm the device name and time with the traveller, then approve. The guest tab opens automatically. Pending requests expire in 15 minutes. Approved access lasts up to eight hours and can be revoked from the same panel. Existing trip totals and ledger records are preserved. Expenses created with a former identity remain available to the organizer for editing.

On Vercel, guests can sign in using the email sign-in link. Their verified email must match the organizer's assignment. Any access restrictions applied by the hosting provider run before application sign-in.

## Review spending and find transactions

Select an allocated budget in either expense form and enter the amount to see the balance after saving it for the selected month. Editing a recorded expense replaces its earlier amount in that preview. On Overview, select a category under **Budget watch** to see the entries behind the warning. **Review categories** opens the full list.

In **Tracker**, search by category, note, member name or ISO date. Combine a member with **Shared household** to see household charges paid by that person. Use **Amount range** for inclusive minimum and maximum values and **Sort by** for date or amount order. The spending, income and budget subtotals cover every matching entry. **Export results** downloads all matches in the displayed order, across all pages.

## Operating boundaries

This release targets browser storage or an optional dedicated Supabase project. The private Worker service is separate. Its patches are retained in [cloudflare](cloudflare/README.md) for operators who already run that service. The private backend is outside this release test.

See [the release review](docs/Security-review.md) for outstanding deployment checks. Keep real household exports, private service credentials and signing keys out of the repository.
