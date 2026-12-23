# Data handling and privacy

This document describes the application's intended data flows, not a legal privacy policy for a particular hosted service. Operators must publish their own accurate notice, retention and contact details.

- Device workspaces store financial records in IndexedDB under the current browser origin. They are not anonymous or password-isolated from other people using the same device/profile. Back up records securely; clearing site data can delete local records.
- Connected workspaces use the configured authentication and database provider. Financial and household records, identity, invitations and optional receipt objects are handled by that provider or the operator's private infrastructure. Access depends on effective roles and policies; target deployments require verification.
- Receipt recognition is on-device for supported files; review the storage guide for attachment access, exports and backups. Optional reference FX and delivery integrations depend on the profile.
- Manage invitations, account deletion and retention through the documented flows. An operator's backups and provider retention may outlive deletion from the active workspace. Never publish real exports, OTPs, screenshots, logs or token-bearing links.
- Keep the app on a trusted HTTPS origin; keep privileged credentials outside browser builds. Report concerns through SECURITY.md. See docs/platform/Authentication.md, docs/platform/Storage.md and docs/platform/Migration.md.
