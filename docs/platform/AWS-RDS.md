# Amazon RDS and Aurora PostgreSQL

Budget-Panda 3.2.0-rc2 · 15 December 2026 · Staging guide

For an existing installation read the [RC2 upgrade checklist](Upgrade-rc2.md) before changing service settings. For shared sign-in, set the expected mode and API origin at build time so the build stops if the target is missing or different.

## Prerequisites

Use a billing-enabled AWS account, federated operator with MFA, AWS CLI v2, CloudFormation permissions and narrowly scoped role passing. Plan two private subnets in separate AZs, DNS, encrypted storage and management via SSM Session Manager. Start with the equivalent of 2 vCPU and 4 GB RAM for a small administration VM. Provide a public HTTPS endpoint with a certificate, a private dedicated RDS or Aurora PostgreSQL database and its current trust bundle. Permit database access only from the app and migration security groups. Give the service outbound HTTPS to required endpoints and SMTP to a verified relay. Use short-lived roles, separate migration credentials and a confirmed alarm recipient. See [network and pricing](AWS-costs.md) before creating resources.

Use an isolated test workspace and a project-specific owner account with MFA. Start from the verified ZIP root. Use Node.js 24 and npm with both lockfiles for the full test suite. Allow outbound DNS, clock synchronization, HTTPS to approved package sources and the named providers. Open only public HTTPS and the optional ACME redirect port. Keep the database, cache, service processes and administration traffic private. Verify certificate names and limit privileged access to the setup or recovery job. No real financial data is needed to test these instructions.

## Database deployment

Choose a currently supported PostgreSQL-compatible engine close to the tested PostgreSQL 17 major. Create a dedicated private database, encrypted at creation, with a subnet group across AZs. Enable deletion protection and automated backups. Select Multi-AZ based on recovery objectives, with separate snapshots before every migration. Configure TLS enforcement, CA rotation and logs that exclude financial data and statement parameters. Grant inbound TCP 5432 only from the application and temporary migration groups. Use the writer DNS name for migration and API access.

```sh
aws rds describe-db-instances --db-instance-identifier "$DB_ID" --query 'DBInstances[0].[EngineVersion,StorageEncrypted,PubliclyAccessible,BackupRetentionPeriod]'
# For Aurora inspect the cluster instead
aws rds describe-db-clusters --db-cluster-identifier "$CLUSTER" --query 'DBClusters[0].[EngineVersion,StorageEncrypted,BackupRetentionPeriod]'
node infra/cli.mjs doctor
```

Use the [RDS TLS guidance](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.SSL.html) and pin the correct CA bundle. Example database configuration uses host db.example.org, port 5432, name panda, network tls, ca /etc/budget-panda/rds-ca.pem. Verify hostname matching independently for all three database clients. This RC uses SCRAM role credentials from runtime secrets. IAM role access to AWS services does not imply support for renewable IAM database tokens.

A managed administrator is not an unrestricted superuser. Prove the initial role grants, required extensions, creation of schemas, function ownership and RLS behavior in a disposable cluster. Stop on insufficient privileges. Do not claim production support based on a successful TCP connection. Follow [the migration guide](Migration.md) for dry-run import, verified identity mapping and object copy. Test restore to a different endpoint, update CA and hostname, replay checks and change traffic only after success. Retain the old writer read-only for rollback. Include instance or capacity unit costs, storage, I/O, backups, cross-AZ transfer and monitoring.

## Release and recovery gate

Before upgrading, retain the previous artifact, runtime profile, secret versions, DNS and service settings. Back up the database, object data and encryption keys separately. Rehearse restoring into an isolated target. Freeze writes for final synchronization and compare member access, currency, identifiers, counts and totals. Stage the new version at a separate hostname or port. Check login, sign-out, a private expense, a shared expense, trip assignment, a denied request and a verified restore. Test a delivery failure and confirm an alert reaches an operator. Switch traffic only after these tests pass. If a gate fails, route back to the retained build and matching profile. After incompatible writes, reconcile the changes against the restored copy before switching. A static rollback cannot undo a database operation.

See [migration and recovery](Migration.md), [configuration](Configuration.md) and the [release review](Release.md). Review measured service consumption after staging. The owner pays for resources, delivery, transfer and retention beyond any applicable allowances.
