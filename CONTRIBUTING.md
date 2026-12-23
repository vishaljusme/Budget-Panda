# Contributing

For interface changes, review [the four Budget-Panda design references and motion rules](docs/Design-references.md) and the [web release checks](docs/RC6-web.md). Keep new interactions usable with a keyboard, touch and reduced motion. Preserve saved themes and avoid moving the hit area of a control during selection.

Start from a branch with both lockfiles intact. Use Node 24. Keep service credentials and deployments outside the repository. Do not bundle production data in fixtures, screenshots, crash reports or browser exports. Extend the shared ledger and keep legacy stored values, original currencies and identity mappings stable.

Include a synthetic positive and negative authorization test for each new operation, migrations for supported schemas and an explicit downgrade plan. Run infra/ops/verify-release.sh after preparing the dependencies in docs/platform/Release.md. Add responsive tests for UI changes. Test real external services only in authorized staging projects. Verify third-party license and trademark rights before public distribution.
