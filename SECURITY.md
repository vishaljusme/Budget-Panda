# Reporting a security concern

Use the repository's private vulnerability reporting channel when enabled. If none exists, contact the project maintainer privately. Do not share credentials, screenshots of real budgets, OTPs, session identifiers, token-bearing URLs, receipts or database dumps. Include the release, deployment mode, impact and a minimal description using synthetic data. Never test on another person's account or a live deployment without authorization.

Operators should isolate affected instances, restrict access, preserve sanitized evidence, revoke affected credentials and restore from a known healthy release when necessary. Follow docs/platform/Release.md and Migration.md. This candidate is intended for staged evaluation. Do not treat passing automated tests as assurance for a different provider or deployment.

## Web distribution

See [RC5 release protection](docs/RC5-web.md) for the BLA scanner, startup integrity, safe aggregate counters and limits. Run `npm run audit:release -- dist` after building. Treat the browser bundle as public. Keep authorization and secrets on the server. The production app never asks users to install agent software. Do not treat requests for missing maps as proof of abuse.

Read the [RC6 controls and retest record](docs/RC6-web.md) for the scope of the web session and privacy fixes.
