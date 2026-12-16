# Optional Cloudflare Worker and D1 update

This patch includes the browser workspace choice as well as the 9 December guest-access security changes. Browser mode stores its ledger on the device. Family and guest sign-in continue to use the Worker. For Vercel and Supabase, use the parent project directly.

## Base patch from the previous release

1. Use a clean checkout of the private Worker at commit `07ef436f3b432ad12b831aadbd957e937ad4a237`. Copy `guest-access.patch` to a path outside the checkout.
2. From that checkout, run `git apply --check /path/to/guest-access.patch`, then `git apply /path/to/guest-access.patch`.
3. Use Node 24. Install the root and studio dependencies from their lockfiles. Run `node --test tests/*.mjs`, `npx --no-install tsc --noEmit` and `npm run build` in the root. In `studio/`, run `npm test` and `npm run test:db`.
4. Capture a recoverable D1 backup and the last healthy Worker version. Use your usual deployment process with the staging D1 binding. Switch traffic to the updated Worker and retire previous writers. Apply the idempotent data migration `drizzle/0007_guest_request_receipts.sql` to that same database. If your platform applies migrations before the traffic switch, run the same SQL again after the previous writers have drained. It preserves pending requests created during rollout. Keep the database accessible only to the existing trusted service. A Worker already on the 9 December guest security release has the database revision needed for the browser storage update.
5. With test identities, request access, approve a device, record an expense, and revoke it. Verify a fresh browser gets the same waiting screen until approval or expiry. Check the final HTML headers on the actual workspace URL and open the intended embed. Retain the staging evidence listed in `../RELEASE-CHECKS.txt` before promoting.

The migration adds anonymous, expiring acknowledgements for currently pending requests. Existing balances, financial records and approved sessions keep their original values. No new secret or database table is needed. Rolling back the service code restores its earlier response behaviour. Avoid that version for public enrollment and retain the additive migration on rollback.

## Guest desk update for an r18 private checkout

Linux and Vercel use the parent project directly. The optional guest-desk-r19.patch updates the guest view and its unit tests in studio/. Apply it after the r18 base patch. From the private repository root, run git apply --check /path/to/guest-desk-r19.patch, then git apply /path/to/guest-desk-r19.patch. Run the Worker and studio checks above in staging before publishing. This increment was checked against the r18 studio file contents. Live Worker, D1 and private build settings require the owner’s checkout.
