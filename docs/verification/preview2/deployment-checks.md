# Release controls — 3.3.0-preview.2
23 December 2026. Local browser build and isolated synthetic managed profile. No cloud deployment/SQL changes. High-Spec mapped checks and OWASP web/API business logic, authorization, input and release controls applied as a focused engineering regression using synthetic data. This is not independent penetration testing or certification.

| Check | Fresh current-build evidence | Live/target gate |
|---|---|---|
| Access | 129 app tests, SQL fixture verifies anonymous/role/family/guest rules and planner RPC; hosted SQL fixture for private objects; browser profile isolation and guest revocation; new transfer projection + conflict checks. | Browser profiles are not authenticated tenants. Repeat actual managed/staging role/RLS/grant/object tests with independent synthetic families. Managed RPC allowance parity open. |
| Password reset | Simulated email PKCE, new password, URL cleanup and login; local standalone configuration tests. | Verify actual mail delivery, expiry within 30 minutes, single use, provider redirect/abuse settings. |
| Input | Transfer calculation includes recurring/paid organizer records and validates both selected rows; local race rejected; CSV/file/output tests, SQL validation/parameterization checks. | Repeat live API/file bounds and target-device input. |
| CORS | Local edge policy, configured origin checks, intercepted managed routes; browser-mode zero backend calls in designated scenario. | Actual allowed and denied staging preflights/authenticated requests. No claim of live CORS verification. |
| Rate limits | Local platform counters and edge-policy tests. | Provider/proxy/shared-counter configuration and bounded live enforcement. |
| Error handling | Regression for safe messages, stale state, sign-out, guest interruption, privacy and invalid transfer. | Actual sanitized logs and incidents/support behavior. |
| DB indexes | Fresh PGlite plan selected hearth_month_records across 11,680 synthetic records, 32 families, 30 matches. | Inspect deployed indexes, real representative p95 and lock behavior. |
| Logging and alerts | Local platform bounded notification/observability tests. | Verify target ingestion, redaction, retention, approved synthetic alert delivery and acknowledgement. |
| Rollback | Verified 55/55 prior RC6 browser distribution hashes; local Caddy and offline upgrade/rollback/reactivation, same origin and preserved synthetic expense. | Cloud blue/green reversal/previous versions, separate database and attachment restoration, timed drill. |

Build integrity: fresh dist browser descriptor version 3.3.0-preview.2, mode browser, project null; 58 public files, 45 JS/CSS files inspected by pinned BLA scanner, 2 startup integrity tags; no findings or skips. Synthetic managed fixture 57 public files and 2 tags. Two browser builds byte-for-byte identical. Both npm audits report zero known advisories at this run; this does not cover every dependency or deployed service. Source ZIP carries browser dist; the synthetic managed output is deliberately not distributed for deployment.

Read-only operator discovery: historical provider metadata was inspected; live alias content and the active managed project were not verified. No production sign-in, live provider data changes, new resource spending or release promotion.

Decision: continue in development or isolated staging. Deployment hold remains until operator records all target gate evidence. Physical Android, native standalone full-service deployment, manual accessibility, actual alert delivery and timed cloud/data recovery not newly verified. No Rust rewrite, migration or theme changes.
