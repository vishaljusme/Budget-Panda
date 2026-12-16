# Amazon ECS on Fargate

Budget-Panda 3.2.0-rc2 · 15 December 2026 · Staging guide

For an existing installation read the [RC2 upgrade checklist](Upgrade-rc2.md) before changing service settings. For shared sign-in, set the expected mode and API origin at build time so the build stops if the target is missing or different.

## Prerequisites

Use a billing-enabled AWS account, federated operator with MFA, AWS CLI v2, CloudFormation permissions and narrowly scoped role passing. Plan two private subnets in separate AZs, DNS, encrypted storage and management via SSM Session Manager. Start with the equivalent of 2 vCPU and 4 GB RAM for a small administration VM. Provide a public HTTPS endpoint with a certificate, a private dedicated RDS or Aurora PostgreSQL database and its current trust bundle. Permit database access only from the app and migration security groups. Give the service outbound HTTPS to required endpoints and SMTP to a verified relay. Use short-lived roles, separate migration credentials and a confirmed alarm recipient. See [network and pricing](AWS-costs.md) before creating resources. Provide an ECR repository, Docker BuildKit, dedicated staging hostname and an existing ALB HTTPS listener with a default deny response. The operator may create the task group, its scoped database ingress rule and two IAM roles. Runtime subnets need the ECR API, image layer storage, logs, secrets, SSM, DNS and SMTP connectivity.

Use an isolated test workspace and a project-specific owner account with MFA. Start from the verified ZIP root. Use Node.js 24 and npm with both lockfiles for the full test suite. Allow outbound DNS, clock synchronization, HTTPS to approved package sources and the named providers. Open only public HTTPS and the optional ACME redirect port. Keep the database, cache, service processes and administration traffic private. Verify certificate names and limit privileged access to the setup or recovery job. No real financial data is needed to test these instructions.

## Prepare and deploy the template

The template creates an ECS cluster, one Fargate task, dedicated task security group, logs and error alarm, target group and host-based listener rule. Supply a private existing database and an existing ALB. The listener-to-task connection is HTTP inside the VPC. Organizations requiring TLS to the task must add an HTTPS sidecar and change the target and health protocol before using this design. Restrict outbound 443 and 587 to permitted endpoints or a controlled egress path. The listener must append the real source IP to X-Forwarded-For. Do not enable BP_TRUST_ALB on a directly reachable service.

1. Use the wizard with aws, ecs, postgres, bind 0.0.0.0, API 8787 and database network tls. Use S3 or off for storage. A custom CA must be mounted or copied into the runtime image as a public certificate at the configured path. Set the exact build profile as an SSM String. Put only runtime JSON keys in the Secrets Manager secret. Keep the migration identity and backup key separate.
2. Run doctor and migrate from a controlled private host with the same versions. Test login and RLS against staging. Build and scan the image, then push it to your own ECR with a version tag. Resolve its immutable digest for the template. Use architecture linux/arm64 only after matching image tests.
3. Fill a private CloudFormation parameter file using the interface in infra/aws/service.yaml. Use only ARNs, subnet IDs, site and service identifiers and an image digest. Supply a new host and unused priority. Review planned permissions and the change set before executing it.

```sh
docker build --platform linux/amd64 --secret id=profile,src="$BP_CONFIG" -t "$ECR_URI:3.2.0-rc2" .
docker push "$ECR_URI:3.2.0-rc2"
aws cloudformation validate-template --template-body file://infra/aws/service.yaml
aws cloudformation create-change-set --stack-name bp-staging --change-set-name initial --change-set-type CREATE --capabilities CAPABILITY_IAM --template-body file://infra/aws/service.yaml --parameters file://parameters.json
aws cloudformation describe-change-set --stack-name bp-staging --change-set-name initial
aws cloudformation execute-change-set --stack-name bp-staging --change-set-name initial
```

Check target health, CloudWatch streams, the operator subscription and the authorization suite. A task failing before its health endpoint usually indicates a missing endpoint, execution-role permissions, profile mismatch, incompatible CPU, missing CA or failed secret lookup. Review only sanitized logs. The ECR token action requires a wildcard resource. Pulls are scoped to the named repository. The runtime role does not administer the database, list buckets or hold static AWS keys.

Keep one replica until a shared TLS Redis or Valkey limiter is validated. The optional cache group parameter adds access on 6379. Automatic ECS rollback applies to failed rolling deployments with a previous healthy revision. For blue-green testing use a second stack and a separate host and switch the production listener only after acceptance. Retain old task definitions and matching profiles. Revoke the old DB ingress rule after rollback or decommissioning. Budget for Fargate uptime, ALB, NAT or endpoints, database, alarms, images and logs.

## Release and recovery gate

Before upgrading, retain the previous artifact, runtime profile, secret versions, DNS and service settings. Back up the database, object data and encryption keys separately. Rehearse restoring into an isolated target. Freeze writes for final synchronization and compare member access, currency, identifiers, counts and totals. Stage the new version at a separate hostname or port. Check login, sign-out, a private expense, a shared expense, trip assignment, a denied request and a verified restore. Test a delivery failure and confirm an alert reaches an operator. Switch traffic only after these tests pass. If a gate fails, route back to the retained build and matching profile. After incompatible writes, reconcile the changes against the restored copy before switching. A static rollback cannot undo a database operation.

See [migration and recovery](Migration.md), [configuration](Configuration.md) and the [release review](Release.md). Review measured service consumption after staging. The owner pays for resources, delivery, transfer and retention beyond any applicable allowances.
