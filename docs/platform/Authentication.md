# Authentication, MFA and session management

Budget-Panda 3.2.0-rc2 · 15 December 2026 · Staging guide

## Prerequisites

Use a browser supporting secure Web Crypto, an HTTPS origin, the appropriate Supabase Auth or standalone service and a test mail inbox. For self-hosted Auth reserve the Linux resources in the native guide. Require a trusted operator with Auth settings access. Provide separate OIDC clients per environment. Verify user identity at the provider and enforce family ownership in the database. An SMTP account is required for standalone email. Phone OTP needs a configured SMS provider and consent for delivery charges.

Use an isolated test workspace and a project-specific owner account with MFA. Start from the verified ZIP root. Use Node.js 24 and npm with both lockfiles for the full test suite. Allow outbound DNS, clock synchronization, HTTPS to approved package sources and the named providers. Open only public HTTPS and the optional ACME redirect port. Keep the database, cache, service processes and administration traffic private. Verify certificate names and limit privileged access to the setup or recovery job. No real financial data is needed to test these instructions.

## Local and provider configuration

Supabase Auth and the separately deployed upstream GoTrue service use the same SDK interface. Neither the site nor the APK contains an administrator password. Email/password, PKCE recovery, email verification, email code or link, TOTP and remote session revocation use the provider. The standalone service runs a pinned GoTrue build with its own auth schema on plain PostgreSQL. A user ID matches auth.users.id. Membership and guest assignments are checked independently of display names and external token claims.

In standalone mode use the protected administrator terminal with access to the loopback Auth process. Set BP_CONFIG and BP_SECRETS_FILE as in [Configuration](Configuration.md).

```sh
node infra/cli.mjs invite /secure/first-owner
```

The file contains one intended email address. The command requests an invitation code internally and sends it by authenticated TLS SMTP. It confers no family authority. Enter the email on the site, open **Other sign-in options**, choose **Use invitation code** and set the password. Select **Create a family** for a new workspace. For an existing household, a family master also assigns the email under Family. In invite-only mode pre-provision trip users as well. Use a provider invitation for hosted Supabase and configure its email templates and callback flow separately. The app accepts PKCE authorization codes and rejects bearer tokens in URLs.

Use **Account security** for authenticator setup. Verify the code before relying on it. The standalone pre-request guard requires an active database session and AAL2 when mandatory or an authenticator is enrolled. Session management lists the owner's own devices, supports individual revocation, and permits ending all other sessions. The standard hosted mode supports global sign-out of other devices. Hosted access tokens can outlive sign-out until their expiry. Test restrictive MFA policies covering tables, RPCs and Storage before offering equivalent guarantees on managed Supabase. A UI gate alone has no authority. Test recovery for a lost phone with the identity operator. Do not remove security policies to recover an account.

For standalone phone linking choose auth.phone twilio and supply TWILIO_SID, TWILIO_TOKEN and TWILIO_SERVICE. Link a verified phone under Settings. For a managed project enable SMS in Auth and choose phone provider. Test the email association, throttling, resend and code expiry on dedicated numbers. An account created with only a phone cannot substitute for an assigned verified guest email.

## Federation

- Standalone supports the Keycloak connector. Use auth.external with one value keycloak, KEYCLOAK_ID, KEYCLOAK_SECRET and KEYCLOAK_URL set to the HTTPS realm endpoint. Register the exact site /auth/v1/callback path. Use the identity broker for Authentik or Cognito upstream OIDC. Require signed tokens, issuer and audience verification, a verified email and a controlled linking policy. Keep automatic linking of untrusted email identities disabled. The wizard refuses the untested standalone external plus invite-only combination.
- Managed Supabase supports the configured Keycloak provider or the platform's [custom OIDC provider](https://supabase.com/docs/guides/auth/social-login/auth-oidc) feature where available. Set auth.external to the configured provider identifier, such as custom:authentik. Keep client secrets only in the provider dashboard. Register the Supabase Auth callback and separately allow the application return address. Confirm the actual supported identifier and plan before rollout.
- Browser-based federation requires staging tests with your issuer. The Android launcher rejects cross-origin in-app navigation. Use a verified email method in the launcher until a tested, origin-bound native OIDC handoff is available.

When callbacks fail, compare the exact origin, path, provider application, PKCE browser and time. A code requested in one browser cannot finish in another. Retain existing external mappings and require verified reauthentication after any migration. Revert incorrect provider changes at the IdP and revoke outstanding sessions. SMTP, SMS, external identity and backups may have separate costs.

## Release and recovery gate

Before upgrading, retain the previous artifact, runtime profile, secret versions, DNS and service settings. Back up the database, object data and encryption keys separately. Rehearse restoring into an isolated target. Freeze writes for final synchronization and compare member access, currency, identifiers, counts and totals. Stage the new version at a separate hostname or port. Check login, sign-out, a private expense, a shared expense, trip assignment, a denied request and a verified restore. Test a delivery failure and confirm an alert reaches an operator. Switch traffic only after these tests pass. If a gate fails, route back to the retained build and matching profile. After incompatible writes, reconcile the changes against the restored copy before switching. A static rollback cannot undo a database operation.

See [migration and recovery](Migration.md), [configuration](Configuration.md) and the [release review](Release.md). Review measured service consumption after staging. The owner pays for resources, delivery, transfer and retention beyond any applicable allowances.

## Standalone gateway limits in RC2

The default gateway checks the public client key where required, enforces route-specific HTTP methods, and allows the configured browser origin. It uses 60-second counters. A client source has a general limit of 40 authentication calls and 600 data calls. Within the authentication limit, password attempts have ceilings of 16 per source and 8 per account identifier. Signup, email or SMS code requests, resend and password recovery share ceilings of 8 per source and 3 per identifier. Account buckets use a keyed digest. The source is the network peer unless the operator has configured a trusted reverse proxy. Keep direct connections to that port blocked. Use a shared cache across replicas. A 429 from a local counter includes a retry delay. Check the upstream identity service quotas separately.

The service coalesces readiness probes for up to one second on success and 250 milliseconds on failure. Three server errors within one minute cause one alert attempt if SMTP, SES or SNS notifications are enabled. Attempts are limited to one per process every five minutes. The message omits request data. Verify delivery and monitor failed deliveries in staging. An independent uptime monitor is still necessary to detect a stopped process.
