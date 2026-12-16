> Historical reference. For 3.2.0-rc2 start with the [current release guide](platform/Release.md).

# Budget-Panda 3.0.0 release review

**15 December 2026 · Web release · Ready for staging**

The portable web build runs on a static host with browser storage or optional Supabase accounts. The review used test identities, disposable data and local services. No production accounts, credentials or financial data were used. The database setup and supported online API contracts remain unchanged from 2.1.0.

[Local test output](verification/local-results.txt) · [Web file hashes](verification/distribution-sha256.txt) · [Deployment checks](../RELEASE-CHECKS.txt) · [Upgrade and rollback](Upgrade.md)

## Findings and fixes

| Observation | Change | Retest |
| --- | --- | --- |
| A date check rejected four-digit years beginning with 2, preventing a new schedule from saving. | Corrected validation and added inclusive-range, short-month boundary and invalid-format checks. | A 2026 subscription saved and its first installment survived payment and reload. Short months use the last valid day. |
| A general Caddy header overrode the scanner policy. | Made the application and scanner matchers exclusive. Only the scanner needs WebAssembly. | Chromium running against Caddy read ₹1,250 from a synthetic image. The response header matched the scanner policy. |
| Reusing a whole category budget after a payment would reserve too much money. | Deduct posted spending and same-name bills from the plan before reserving what remains. | The same bill before and after payment produced the same amount available. |
| A private balance label could be retained when switching a draft to another payer. | Clear the selected method when the payer changes. Limit account nickname choices to the owner's personal entry. | Source reviewed. Database tests verified that the balance document was absent from member reads and protected from member edits. The private label switch was reviewed in source only. |

## Local verification

- All 90 Node tests passed. Coverage includes integer paise, currency rounding, notes, receipt total suggestions, recurring payments, settlement conservation, document validation and theme definitions.
- PostgreSQL checks passed for anonymous access, row and column grants, family isolation, private accounts, organizer revisions, member and guest scopes, revocation, account removal, import conflicts and recurring entries. The query planner used the household and date index with 11,680 synthetic entries across 32 households.
- The real web bundle ran in Chromium against local services. Tests covered sign-in failure, household creation, invitations, sign-out, recovery, a saved group split, cancellation, membership loss, an outage and retry. The provider and email service were simulated. A guest QR was rendered and the underlying group ID was matched. A physical camera scan remains untested.
- Browser storage checks covered profile separation, concurrent edits, local receipt recognition, attachment and restoration, payment labels, account creation, goals, bills, export and import, month isolation, shared spending, editing, deletion and undo. Local mode made zero backend requests in the tested flows.
- The design suite checked 14 viewport widths. A separate axe-core 4.11.1 pass at 390, 800 and 1,440 pixels reported zero violations in 36 screen and viewport combinations. These automated checks cover a sample of WCAG A and AA rules. They cannot establish full conformance. Phone gestures used simulated touch events.
- A clean installation of the source rebuilt all 42 distribution files with matching SHA-256 hashes. The separate offline HTML preview reopened with a fresh sample budget. The preview checks found no HTTP requests, local storage keys or persistent databases.
- The lockfile audit returned zero known advisories at the time of this review. A local QR renderer and a bundled English OCR reader are new. The roughly 7.9 MB uncompressed scanner worker loads on image selection. It has no network destination under the supplied worker policy. The OCR tests used one generated image and cannot predict accuracy on a particular receipt. The user confirms any suggestion.
- The Caddy drill verified page and worker headers, cache policy, 404s, partial-deploy rejection and promotion. An existing ordinary expense survived the 2.1.0 to 3.0.0 upgrade, rollback and reactivation at a stable origin. Older clients cannot manage the additional organizer records. Pause edits and preserve receipts during a rollback.
- The Android 1.2.0 launcher source passed 40 address cases and 44 workspace policy checks. Its document picker limits file types to text and CSV. This web release leaves the Android binary unchanged. Use the website for receipt photos. The launcher and a web browser have separate storage.

## Data boundaries

Manual financial accounts, goals and payment templates reuse the owner-only organizer service. The database checks ownership, document size, JSON shape and revisions. Validation for the new financial fields runs in the app. The original service accepts generic owner documents, so an owner can still save inconsistent data with a custom client. Browser storage has no profile authentication or independent encryption. The temporary privacy cover ends on navigation or reload. An optional platform verification prompt does not replace account authentication.

The OCR selection is processed on the device. A receipt image is retained only when attached to a one-time browser expense. It stays outside CSV, PDF and synchronization. Any method, rate or tags saved as remarks are visible wherever the record is visible. The supplied policies disable site microphone access. Keyboard dictation depends on the user's device provider.

## Outstanding before production

Complete the [nine deployment checks](../RELEASE-CHECKS.txt) in the intended environment. Verify real HTTPS and headers, the Vercel worker response, project and role configuration, email delivery, single-use reset links with expiry within 30 minutes, provider CORS and rate limits. Confirm log delivery, redaction, monitoring, actual alert receipt, restore and rollback on the chosen host. Test platform verification, screen readers, a physical Android device and any other supported browser. Browser-only sites can omit provider checks when those features are disabled. The private hosted Worker is outside this portable build.

[Reproduce the checks](High-Spec-testing.md) · [User guide](Using-3.0.md)
