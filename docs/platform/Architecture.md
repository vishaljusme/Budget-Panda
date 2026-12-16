# Architecture and compatibility

Budget-Panda 3.2.0-rc2 extends the portable 3.0.0 application. The same React entry forms, ledger rules, integer-paise calculations, recurrence, group splitting, organizer documents and exports remain shared. Standalone PostgreSQL uses the existing Auth and PostgREST wire contract so these features do not require a second implementation. The database engine is PostgreSQL. Supabase software components are still dependencies for the standalone Auth and REST adapters.

## Interfaces and boundaries

| Responsibility | Implemented boundary | Adapters and failure behavior |
|---|---|---|
| Data | src/data.js, browser-ledger.js, organizer-store.js and infra/lib/database.mjs | Browser IndexedDB, managed or self-hosted Supabase, or a gateway with local PostgREST. Direct PostgreSQL access is restricted to trusted services or offline administration. |
| Authentication | src/Identity.jsx and project-auth.js, infra/lib/database.mjs and invitation.mjs | Provider SDK and PKCE. Standalone GoTrue owns credentials, issues tokens and rotates refresh tokens. Email, optional phone and external identities use provider adapters. |
| Authorization | public/setup.sql and infra/sql, infra/lib/services.mjs | PostgreSQL RLS and security-definer RPCs. A restricted pre-request guard verifies active standalone sessions. File access queries private metadata under the caller's JWT. |
| File storage | src/Preferences.jsx and infra/lib/services.mjs | Existing browser images, private Supabase Storage, encrypted filesystem or S3 protocol including R2 and MinIO. Disabled by default on hosted builds. |
| Delivery | infra/lib/services.mjs, invitation.mjs and Auth service environment | Authenticated SMTP, SES SMTP for Auth, optional SES API or SNS for operations, Twilio phone challenges. No automatic paid fallback. |
| FX | src/platform.js and EntryExtras.jsx | User-supplied rates and opt-in Frankfurter reference quotes. The API receives currency codes only. Manual entry survives a provider failure. |
| Cache | cache in infra/lib/services.mjs | Bounded in-memory fixed-window limiter for a single instance or TLS Redis/Valkey shared counters. No financial response cache. |
| Log and monitor | observability, infra/gateway.mjs, infra/aws/service.yaml | JSON event counters, liveness, readiness, stdout, CloudWatch log driver and alarm. No public financial metrics. Optional operations notification through CLI. |
| Recovery | infra/lib/portability.mjs | Authenticated archives, data-only dry runs, verified file copy, offsite S3 and separate full pg_dump restore. |
| Configuration | infra/lib/config.mjs, public-build.mjs and src/platform.js | Strict schema, exclusive setup files, projected public settings, secrets from restricted files, AWS or environment, family defaults and scoped browser preferences. |

## Public contract

- GET /budget-panda.json returns format budget-panda/mobile/1, apiVersion 1, minClient 1, a capability list, site when pinned, profile and optional public project. Browser builds return a null project. Never put session or administration tokens in discovery.
- The standalone gateway serves GET /healthz and /readyz. GET /api/v1/capabilities returns allowlisted profile metadata. /auth/v1 and /rest/v1 accept the existing SDK requests. Protected calls use the public apikey and authenticated Bearer token. The application ID is public and grants no special rights. The REST endpoint schema status is 7, independent of discovery version 1.
- Standalone GET, POST and DELETE /api/v1/receipts/{expense-uuid} operate on one private receipt. POST accepts raw image bytes. GET returns an attachment. The current account or family head must have metadata access. A denied lookup returns an unavailable response.
- Standalone RPCs bp_devices and bp_close support per-user device controls. bp_set_region and bp_guest_region are optional extensions. A trip ID resolves an assignment and does not prove identity. Guests still need a matching verified email and permission for the selected trip.
- Existing app behavior is request-based. No new realtime database replication, public object serving or privileged browser route was added. The private historical hosted-family Worker and its bindings were outside the portable release. Preserve them separately.

## Design constraints

The database adapter shares the existing SQL contract. It does not run the unmodified Supabase script on a bare cluster. Staged migrations provide Auth schema, claims, database roles and privilege boundaries first. Current support is incremental. Provider SDK calls still exist in older UI modules. There is no complete replacement authentication framework, arbitrary database abstraction or hosted admin console. Verify connection settings with the actual provider before use.

The native launcher retains its WebView session store. A trusted server delivers the interface over TLS. Selecting a site trusts its web code. Discovery validates compatibility and origin and does not cryptographically attest the website publisher. Use release control, version-pinned assets and TLS. Restrict access to the signing and deployment pipeline. Independent signed interface updates, hardware-backed token vaults and a complete native financial UI remain future work.
