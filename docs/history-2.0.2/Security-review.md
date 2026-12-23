# Security review and release decision

Budget-Panda 2.0.2 · 13 December 2026

**Ready for staging.** The tests used synthetic data on isolated systems. A low-severity stale display issue was corrected and verified. The prior app sent financial fields as URL filters during direct edits. The replacement keeps comparisons in the POST body. The deployment owner needs to verify historical log retention. An authenticated password-recovery display defect was also corrected. The exercise did not establish a privilege increase.

[Full report](Audit-2.0.2.pdf) · [Review evidence](assurance/REPORT.md) · [Coverage matrix](assurance/coverage.csv) · [Migration](../Upgrade.md)

## Deployment checklist

| Control | Local evidence | Site acceptance |
| --- | --- | --- |
| 1. Access control | Owner, member, unrelated family, guest and anonymous permissions tested. | Use test accounts on staging to verify household and guest boundaries. |
| 2. Password recovery | Simulated PKCE exchange, failure, retry and reload passed. | Verify real mail, approved redirects, one-time use and expiry within 30 minutes. |
| 3. Input handling | CSV validation, atomicity, text rendering and split checks passed. | Recheck imports with sanitized copies of local file formats. |
| 4. API origins | Browser mode made no financial API calls. Configured requests use the chosen project. | Check actual Auth and REST CORS policy against approved origins. Document any provider exception. |
| 5. Rate limits | Tested database limits on guest changes and account removal. | Confirm provider sign-in, email, recovery and gateway limits. |
| 6. Error handling | Tested outages, validation, access loss and safe messages. | Confirm hosted error pages and log redaction using staging fixtures. |
| 7. Database indexes | The monthly index served 30 matches from 11,680 synthetic entries in 32 families. | Measure production-like latency and review plans at expected volume. |
| 8. Logs and alerts | Old query keys observed. New edit and delete use POST without query fields. | Review historical retention, body redaction, permissions and alert delivery. |
| 9. Rollback | Linux upgrade, rollback and promotion preserved a test expense. | Record the previous deployment and rehearse rollback on the actual platform. |

## Other boundaries

Browser storage is local to a particular origin and browser profile. Protect the profile and downloaded reports. The hosted private Worker, physical devices, production delivery and live service settings were outside the local test. The APK is the unchanged 1.1.1 launcher and opens the hosted site in the external browser.
