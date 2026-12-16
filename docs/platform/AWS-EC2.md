# Amazon EC2

Budget-Panda 3.2.0-rc2 · 15 December 2026 · Staging guide

For an existing installation read the [RC2 upgrade checklist](Upgrade-rc2.md) before changing service settings. For shared sign-in, set the expected mode and API origin at build time so the build stops if the target is missing or different.

## Prerequisites

Use a billing-enabled AWS account, federated operator with MFA, AWS CLI v2, CloudFormation permissions and narrowly scoped role passing. Plan two private subnets in separate AZs, DNS, encrypted storage and management via SSM Session Manager. Start with the equivalent of 2 vCPU and 4 GB RAM for a small administration VM. Provide a public HTTPS endpoint with a certificate, a private dedicated RDS or Aurora PostgreSQL database and its current trust bundle. Permit database access only from the app and migration security groups. Give the service outbound HTTPS to required endpoints and SMTP to a verified relay. Use short-lived roles, separate migration credentials and a confirmed alarm recipient. See [network and pricing](AWS-costs.md) before creating resources.

Use an isolated test workspace and a project-specific owner account with MFA. Start from the verified ZIP root. Use Node.js 24 and npm with both lockfiles for the full test suite. Allow outbound DNS, clock synchronization, HTTPS to approved package sources and the named providers. Open only public HTTPS and the optional ACME redirect port. Keep the database, cache, service processes and administration traffic private. Verify certificate names and limit privileged access to the setup or recovery job. No real financial data is needed to test these instructions.

## VM deployment

1. Select a patched glibc Linux AMI. Use an encrypted EBS root volume and a separate encrypted data volume. Require IMDSv2, disable public IP assignment and inbound SSH, and use an instance profile for SSM and narrowly scoped resources. Use security groups to accept traffic from a TLS ALB or terminate HTTPS with Caddy. Keep the gateway loopback-only behind a local proxy.
2. Create a private [RDS or Aurora cluster](AWS-RDS.md) or use a managed Supabase project. Use a dedicated migration identity on a private administrative host. Use the [native Linux guide](Linux.md) or deploy just the static site for Supabase.
3. Use Secrets Manager for runtime settings or an encrypted Parameter Store JSON object. Grant only secretsmanager:GetSecretValue on the selected ARN or ssm:GetParameter on the single path. Add kms:Decrypt constrained to that service and key for a custom key. In a service override remove BP_SECRETS_FILE when using the role. Grant S3 object actions only on the records/ prefix and send alerts with a separate permitted topic.
4. Send the systemd journal through a configured CloudWatch agent. Filter application events by code, monitor failed backups, readiness, disk space, database connections and authentication errors. Test notifications using synthetic records.

```sh
aws sts get-caller-identity
aws ssm start-session --target "$INSTANCE_ID"
# On the instance after setting the nonsecret profile path
node infra/cli.mjs verify
systemctl is-active budget-panda
```

If SSM cannot connect, verify endpoint routing, the agent and instance profile. For a failed rollout deregister the candidate target, drain connections and restore the previous target group. Keep immutable AMIs and snapshots, a recovery copy and deployment manifests. See [cost assumptions](AWS-costs.md).

## Release and recovery gate

Before upgrading, retain the previous artifact, runtime profile, secret versions, DNS and service settings. Back up the database, object data and encryption keys separately. Rehearse restoring into an isolated target. Freeze writes for final synchronization and compare member access, currency, identifiers, counts and totals. Stage the new version at a separate hostname or port. Check login, sign-out, a private expense, a shared expense, trip assignment, a denied request and a verified restore. Test a delivery failure and confirm an alert reaches an operator. Switch traffic only after these tests pass. If a gate fails, route back to the retained build and matching profile. After incompatible writes, reconcile the changes against the restored copy before switching. A static rollback cannot undo a database operation.

See [migration and recovery](Migration.md), [configuration](Configuration.md) and the [release review](Release.md). Review measured service consumption after staging. The owner pays for resources, delivery, transfer and retention beyond any applicable allowances.
