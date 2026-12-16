# Receipt and object storage

Budget-Panda 3.2.0-rc2 · 15 December 2026 · Staging guide

## Prerequisites

Prepare a private filesystem with a dedicated service user and at least 10 GB spare space for testing, or a private bucket and independent backup administrator. Use TLS to the HTTPS object endpoint and a private trusted database connection. The web service needs normal encrypted storage, not public-read bucket access. Apply 005 in addition to the base schema for the optional managed integration. The standalone installer does this automatically.

Use an isolated test workspace and a project-specific owner account with MFA. Start from the verified ZIP root. Use Node.js 24 and npm with both lockfiles for the full test suite. Allow outbound DNS, clock synchronization, HTTPS to approved package sources and the named providers. Open only public HTTPS and the optional ACME redirect port. Keep the database, cache, service processes and administration traffic private. Verify certificate names and limit privileged access to the setup or recovery job. No real financial data is needed to test these instructions.

## Image limits

The client checks the declared format and dimensions of JPEG, PNG and WebP before decoding. Use a static photo up to 16 megapixels and within the configured byte limit. Both directions of the app’s private receipt workflow use JPEG after conversion. Export a smaller photo if the header is unusually large, the image is animated or the dimensions exceed the limit. The standalone service independently decodes the image, resizes and re-encodes it and enforces the configured upload size. Hosted storage still needs its private bucket, policies and limits. Treat all uploads as untrusted.

## Select a storage driver

The default is off unless enabled. Browser-only photos stay in the local ledger. In a connected build use Settings → Private receipts for a persisted expense. Owners and the associated member can access the receipt. A shared expense by itself gives other members no receipt rights. A new server-generated immutable object ID is allocated on each record insertion. A deleted record cannot recover an old receipt by reusing its record ID.

- **Local** uses an absolute private storage.root outside the document root. Give the service exclusive directory ownership and mode 0700. Use encrypted volumes and separate file snapshots.
- **S3** uses a private bucket, region and AWS runtime role. For the application grant only s3:GetObject, s3:PutObject and s3:DeleteObject on the bucket records/* prefix. Deny public access, require TLS and enable default server-side encryption. Use separate ListBucket and prefix conditions for retention and copy jobs. Restrict backup writes to backups/*. The application has no need for account-wide listing.
- **R2 and MinIO** accept an HTTPS origin in storage.endpoint, bucket, region, S3_ACCESS_ID and S3_ACCESS_SECRET. Use a bucket-limited credential. Test path-style routing, conditional creation, pagination, deletion and server-side encryption on the exact provider version. For R2 use region auto when required. Unconditional overwrites are unsafe.
- **Supabase** uses a private bp-receipts bucket. In an isolated project execute 005 and 006 after setup. Inspect storage.objects RLS and remove conflicting public policies through provider-approved change control. The client re-encodes images, the bucket restricts size and MIME, and access checks use private receipt metadata. Server-side content decoding and the additional application encryption used on the standalone path are not available in this direct integration. Validate untrusted uploads through a trusted function before enabling it in production.

Standalone receipt upload accepts JPEG, PNG and WebP below the configured 1 to 12 MB cap and 16 million pixels. It decodes, rotates and re-encodes to JPEG, encrypts with AES-256-GCM bound to the object path and enforces a retention deadline. One photo per stored expense is supported. Scheduled-only rows, arbitrary documents and multiple attachments remain pending. Backup and receipt keys are separate. Recover the matching key first if decryption fails.

```sh
export BP_CONFIG=/secure/source/config.json BP_SECRETS_FILE=/secure/source/secrets.json
export BP_DEST_SECRETS_FILE=/secure/target/secrets.json
node infra/cli.mjs files /secure/target/config.json
node infra/cli.mjs files /secure/target/config.json apply
```

Use an empty target, an offline window, the matching bp_receipts metadata and distinct destination keys. Remove inherited BP_FILE_KEY and object credential overrides first. The dry run verifies sources and initializes local directories. Apply re-encrypts, refuses replacement and reads back each object. Reruns compare existing content and preserve the source. To roll back use the old profile and source keys. The copy command covers the standalone local and S3-compatible format only. Use a separately verified conversion for managed Storage. Back up bucket objects independently of SQL. Allow for storage, API requests, retained versions, egress and optional KMS charges.

## Release and recovery gate

Before upgrading, retain the previous artifact, runtime profile, secret versions, DNS and service settings. Back up the database, object data and encryption keys separately. Rehearse restoring into an isolated target. Freeze writes for final synchronization and compare member access, currency, identifiers, counts and totals. Stage the new version at a separate hostname or port. Check login, sign-out, a private expense, a shared expense, trip assignment, a denied request and a verified restore. Test a delivery failure and confirm an alert reaches an operator. Switch traffic only after these tests pass. If a gate fails, route back to the retained build and matching profile. After incompatible writes, reconcile the changes against the restored copy before switching. A static rollback cannot undo a database operation.

See [migration and recovery](Migration.md), [configuration](Configuration.md) and the [release review](Release.md). Review measured service consumption after staging. The owner pays for resources, delivery, transfer and retention beyond any applicable allowances.
