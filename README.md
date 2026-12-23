<div align="center">
  <img src="public/panda-mark.webp" alt="Budget-Panda logo" width="110" />
  <h1>Budget-Panda</h1>
  <p><strong>Your money. Your budget. Your infrastructure.</strong></p>
  <p>A flexible personal, family and group finance management platform — from a private browser workspace to a self-hosted deployment.</p>
  <p>
    <img alt="Version 3.3.0 Preview 2" src="https://img.shields.io/badge/version-3.3.0--preview.2-blue" />
    <img alt="Staging release" src="https://img.shields.io/badge/status-preview-orange" />
    <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" />
    <img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-339933?logo=nodedotjs&logoColor=white" />
    <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-supported-4169E1?logo=postgresql&logoColor=white" />
  </p>
  <p><a href="#quick-start">Quick start</a> · <a href="#features">Features</a> · <a href="#deployment">Deployment</a> · <a href="#security-and-privacy">Security</a> · <a href="#documentation">Documentation</a></p>
</div>

> **Release status:** 3.3.0-preview.2 is a staging preview, not a production-certified release. Review the [release evidence](docs/platform/Release.md) and validate your target environment before handling real financial data. The repository is public; repository-wide licensing is pending. See the [planner preview notes](docs/Planner-preview2.md).

## Why Budget-Panda?

Managing money should not require committing to a single hosting provider or sharing your financial records with a service you do not control. Budget-Panda brings everyday budgeting, household collaboration and group expense splitting into one configurable application. Start without a database, or connect a backend you administer when you need shared access.

## Features

| Area | Capabilities |
| --- | --- |
| Budgeting | Monthly income and expenses, category allocations, recurring budgets, commitment estimates and monthly comparisons |
| Accounts | Manual bank and wallet balances, card and loan snapshots, payment labels |
| Money planner (preview) | Payday planning, recurring commitments, safe-to-spend estimates, local transfer projection and what-if scenarios; hosted parity not yet verified |
| Savings | Savings goals, targets, progress and optional deadlines |
| Bills | Subscriptions, EMI schedules, upcoming installments and payment tracking |
| Family | Shared workspaces, individual sign-in, invitations and role-based access with a configured backend |
| Groups and trips | Equal, exact, percentage, weighted and itemized splits; settlement suggestions; guest invitations and QR links |
| Expense capture | Quick entries, tags, search, calendar, on-device English receipt recognition and manual entry |
| Reports | Customizable dashboard, insights, CSV exports and group print/PDF reports |
| Personalization | 13 themes, system appearance, accent colors, compact spacing and configurable regional preferences |
| Languages | English, Tamil, Hindi, Spanish and French for supported navigation, summaries and onboarding controls |
| Currency | Configurable display currency, manual conversion and optional reference FX quotes |
| Mobile | Responsive web interface and an Android secure launcher |
| Infrastructure | Browser-only, managed Supabase, self-hosted Supabase and standalone PostgreSQL profiles |

**Current boundaries:** balances and repayments are recorded manually; the app does not connect to banks or move money. The underlying ledger remains INR-based, with converted reporting rather than independent multi-currency ledgers. Translation coverage is partial. Receipt recognition is English-only; browser attachments are not included in ordinary exports or cloud sync. See the [user guide](docs/Using-3.0.md) and [configuration reference](docs/platform/Configuration.md).

## Choose your workspace

| Mode | Best for | Backend |
| --- | --- | --- |
| Browser-only | Personal budgeting on one device | None; IndexedDB in the current browser and origin |
| Family workspace | Shared household budgeting and cross-device access | Configured authentication and database |
| Group guest | Invited participants in a shared trip or group | Configured backend, assigned email and Group ID |

Browser-only records are accessible to anyone with access to that browser profile. Keep backups and retain the original site address. Local mode does not provide cross-device synchronization.

## Quick start

### Prerequisites

- Windows, macOS or Linux development machine; approximately 4 GB RAM and 2 GB free disk recommended.
- [Node.js 24.x](https://nodejs.org/) and npm.
- [Git](https://git-scm.com/) or [GitHub Desktop](https://desktop.github.com/) for repository access.
- A current browser. No database or cloud account is needed for browser-only use.

Clone the repository, or extract the source ZIP and open a terminal in the directory containing `package.json`.

```sh
git clone https://github.com/vishaljusme/Budget-Panda.git
cd Budget-Panda
```

Install dependencies and start development:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To build and preview the release:

```sh
npm run build
npm run preview
```

Choose **Start budgeting** to create an empty local workspace. The welcome dashboard is illustrative and does not seed your financial records.

## Deployment

Budget-Panda separates its web application from authentication, database and optional infrastructure services. Select the deployment model that fits your needs.

| Platform | Deployment model | Guide |
| --- | --- | --- |
| Cloudflare Workers | Static assets; optional managed Supabase | [Cloudflare](docs/platform/Cloudflare.md) |
| Cloudflare Pages | Vite static build; Pages-specific configuration | [Cloudflare](docs/platform/Cloudflare.md) |
| Vercel | Vite static build; optional managed Supabase | [Vercel](docs/platform/Vercel.md) |
| Linux | Static hosting or native services | [Linux](docs/platform/Linux.md) |
| Docker Compose | Self-managed application and PostgreSQL services | [Docker](docs/platform/Docker.md) |
| Self-hosted Supabase | Operator-managed Auth, REST and database | [Self-hosted Supabase](docs/platform/Self-hosted-Supabase.md) |
| Standalone PostgreSQL | PostgreSQL with GoTrue and PostgREST adapters | [PostgreSQL](docs/platform/PostgreSQL.md) |
| AWS | EC2, ECS/Fargate and RDS/Aurora deployment paths | [EC2](docs/platform/AWS-EC2.md) · [ECS](docs/platform/AWS-ECS.md) · [RDS](docs/platform/AWS-RDS.md) |

AWS and other managed PostgreSQL targets require live compatibility and infrastructure validation. Existing private Cloudflare Worker services are not replaced by this static application; historical patches are documented [separately](cloudflare/README.md).

### Deploy from GitHub

<p>
  <a href="https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2Fvishaljusme%2FBudget-Panda"><img alt="Deploy to Cloudflare" src="https://img.shields.io/badge/Deploy%20to-Cloudflare-F38020?logo=cloudflare&logoColor=white" /></a>
  <a href="https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fvishaljusme%2FBudget-Panda"><img alt="Deploy to Vercel" src="https://vercel.com/button" /></a>
</p>

These are repository import shortcuts, not unattended installers. These buttons import the default branch, not necessarily this preview. Provider authorization, backend provisioning, build variables and staging checks are still required. Use a new staging project rather than overwriting an existing service. The [deployment link generator](docs/platform/deploy.html) can also be opened locally from the source tree.

### Cloud build settings

| Setting | Value |
| --- | --- |
| Framework | Vite |
| Node.js | 24.x |
| Root | Directory containing `package.json` |
| Install | `npm ci` |
| Build | `npm run build` |
| Output | `dist` |

For shared sign-in, provision a dedicated Supabase project using the [managed Supabase guide](docs/platform/Managed-Supabase.md). On a fresh project apply `public/setup.sql` in the authorized SQL Editor. For an existing project, check its schema compatibility before applying any migration. Configure verified email delivery and exact HTTPS authentication redirects.

### Environment variables

Copy `.env.example` to `.env.local` for a connected local build, or set the values in the cloud provider's build environment.

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-public-publishable-key
```

Leave both unset for browser-only mode. These values are browser-visible. Never put service-role keys, database passwords, SMTP credentials or signing keys in `VITE_*` variables. Rebuild after changing public settings. Optional build checks `BP_EXPECT_MODE` and `BP_EXPECT_PROJECT` help prevent connecting a shared build to the wrong project.

### Self-hosted installation

Follow the Linux or Docker guide for system packages, TLS, DNS, private network access and database setup. The local operator wizard generates configuration for supported profiles:

```sh
npm ci
npm --prefix infra ci
node infra/cli.mjs wizard "$HOME/.budget-panda"
```

This shell example is intended for Linux/macOS or a compatible shell. Complete the generated profile's checks, migration, invitation and verification steps before starting the service. No public database installer is exposed. See [configuration](docs/platform/Configuration.md) for private secret handling, optional storage, delivery, cache and backup integrations.

## Architecture

```mermaid
flowchart TD
    U[Web browser / Android launcher] --> W[React and Vite application]
    W --> L[Browser-only workspace / IndexedDB]
    W --> M[Managed or self-hosted Supabase]
    W --> G[Standalone gateway]
    M --> A[Auth and REST services]
    G --> B[GoTrue and PostgREST]
    A --> P[(PostgreSQL)]
    B --> Q[(Private PostgreSQL)]
    G -. optional .-> S[Private storage and operational integrations]
```

The frontend shares ledger and group logic across deployment profiles. Database policies and restricted RPCs enforce backend access; frontend feature flags are not authorization controls.

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 7, JavaScript |
| Local persistence | IndexedDB |
| Hosted backend | Supabase Auth, PostgreSQL, PostgREST |
| Standalone backend | Node.js, GoTrue, PostgREST, PostgreSQL |
| Optional storage | Private Supabase Storage, encrypted filesystem or S3-compatible storage |
| Receipt recognition and exports | Tesseract components, jsPDF, CSV |
| Infrastructure | Docker Compose, Caddy and provider-specific deployment configuration |
| Android | Native Java launcher with WebView |

See the [architecture reference](docs/platform/Architecture.md) for adapter boundaries and compatibility details.

## Android

The Android secure launcher connects to a compatible Budget-Panda HTTPS site. Android 8 or newer, a current System WebView and device screen lock are recommended. It is not a separate fully native finance engine. Verify the APK checksum and signing certificate before installation; physical-device validation remains required.

[Android installation, build and rollback guide](docs/platform/Android.md) · [Launcher source](android/README.md)

## Security and privacy

The project includes backend row-level security, restricted database operations, scoped family and guest access, provider-based authentication, optional MFA, input validation, security headers and recovery tooling. Their effectiveness depends on the chosen profile and its actual configuration.

Before deploying or publishing:

- Use separate staging and production projects, strong operator credentials and MFA.
- Verify tenant isolation, guest permissions, recovery expiry and replay denial, input validation, CORS, rate limits, safe errors and database query plans.
- Keep databases and privileged services private; use HTTPS and least-privilege credentials.
- Scan source and Git history for secrets, review dependencies and perform authorized OWASP and High-Spec testing.
- Back up data, files and keys independently; rehearse restore and rollback.
- Never commit `.env.local`, privileged keys, signing material, backups or real financial records.

Report vulnerabilities privately using [SECURITY.md](SECURITY.md). Do not post credentials or real financial data in public issues.

## Testing and release readiness

Run the checks from the repository root after installing both dependency sets:

```sh
npm ci
npm --prefix infra ci
npm test
npm run test:security
npm run test:platform
npm run test:security:browser
```

Browser and real PostgreSQL integration tests require additional prerequisites; follow the [release review](docs/platform/Release.md) before running them. The source archive includes local verification evidence, but hosted Auth and Storage, live provider settings, external integrations, production load, and physical Android behavior require further testing. The proposed CI and Security workflows require successful GitHub runs and required-check enforcement before promotion. See [repository hardening](docs/Repository-hardening.md).

## Repository structure

```text
Budget-Panda/
├── src/            Web application and business logic
├── public/         Static assets and Supabase setup SQL
├── infra/          Configuration, services, migrations and operations
├── deploy/         Deployment and upgrade resources
├── cloudflare/     Historical Worker integration patches
├── android/        Android launcher source and tests
├── provision/      Optional administrative provisioning
├── tests/          Application and security checks
├── docs/           User, platform and verification documentation
├── Dockerfile
├── compose.yaml
├── vercel.json
├── wrangler.jsonc
└── package.json
```

## Documentation

| Topic | Reference |
| --- | --- |
| Using Budget-Panda | [User guide](docs/Using-3.0.md) |
| Architecture and compatibility | [Architecture](docs/platform/Architecture.md) |
| Branding, language, currency and configuration | [Configuration](docs/platform/Configuration.md) |
| Authentication and identity | [Authentication](docs/platform/Authentication.md) |
| Private receipts and storage | [Storage](docs/platform/Storage.md) |
| Backup, portability and rollback | [Migration](docs/platform/Migration.md) |
| Planner preview | [Preview 2 notes](docs/Planner-preview2.md) |
| Upgrade from RC1 | [RC2 upgrade checklist](docs/platform/Upgrade-rc2.md) |
| Changelog | [Version history](CHANGELOG.md) |
| Roadmap | [Pending work](ROADMAP.md) |
| Data handling | [Privacy](PRIVACY.md) |
| Support | [Support guide](SUPPORT.md) |
| Release evidence | [Release review](docs/platform/Release.md) |
| AWS operating costs | [AWS cost planning](docs/platform/AWS-costs.md) |
| Security testing | [High-Spec testing](docs/High-Spec-testing.md) |

## Contributing

Contributions should preserve existing data compatibility, access controls and deployment flexibility. See [CONTRIBUTING.md](CONTRIBUTING.md).

The repository currently uses `Dev` for development and `main` for reviewed releases. Create a feature branch from `Dev`, make focused changes, run relevant tests, and submit a pull request to `Dev`. Promote tested changes to `main` through a separate pull request. Do not assume branch protection is enforced; verify repository rules before promoting changes.

## Roadmap

Planned priorities (not release commitments): complete hosted and physical-device validation, automate build and security checks, expand translation and currency coverage, improve deployment onboarding, and finalize open-source licensing and release distribution.

## License and third-party notices

The repository is public. A repository-wide open-source license has not yet been selected. No new license grant is implied by this README. Existing notices and third-party terms continue to apply. See [third-party notices](docs/Third-party-notices.txt) and [infrastructure notices](docs/verification/infra-package-notices.txt).

---

<div align="center">
  <strong>Budget-Panda</strong><br />
  Personal finance, on your terms.<br />
  <a href="https://github.com/vishaljusme/Budget-Panda">Repository</a> · <a href="https://github.com/vishaljusme/Budget-Panda/issues">Issues</a> · <a href="https://github.com/vishaljusme/Budget-Panda/releases">Releases</a>
</div>

