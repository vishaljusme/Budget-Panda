# Changelog

Versions below describe available source history, not proof that a given version is deployed.

## Unreleased — repository hardening
- Proposed CI, dependency auditing, CodeQL, Dependabot, review templates and public governance documentation. No application behavior or migration change.
- Repaired public verification references and distinguish locally retained raw evidence from public summaries.
- CI configurations require their first successful GitHub run and branch ruleset enforcement before promotion.

## 3.3.0-preview.2 — 2026-12-23
- Corrected device budget transfer projection and atomic conflict validation. [Details](docs/Planner-preview2.md).
- Managed derived allowance parity and live provider checks remain open.

## 3.3.0-preview.1
- Money planner preview and migration 009 staging path. [Details](docs/Planner-preview.md).

## 3.2.0 release candidates
- [RC6](docs/RC6-web.md): session, diagnostic and privacy fixes.
- [RC5](docs/RC5-web.md): public bundle and release controls.
- [RC4](docs/RC4-web.md): motion and appearance development.
- [RC3](docs/RC3-web.md): Glacier theme and web changes.
- [RC2](docs/platform/Release.md): multi-profile release candidate.

## Earlier versions
- [3.0 architecture and usage](docs/Using-3.0.md)
- [2.0.2 upgrade notes](docs/Upgrade.md)

Web, standalone gateway/Docker and Android have independent historical version identifiers. Do not change version strings merely for cosmetic alignment: verify API/discovery, signing and migration compatibility first.
