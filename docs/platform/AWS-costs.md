# AWS networking and monthly estimates

Budget-Panda 3.2.0-rc2 · Staging assumptions · 15 December 2026

Use this page with [EC2](AWS-EC2.md), [RDS](AWS-RDS.md) or [Fargate](AWS-ECS.md). A cost estimate requires a region, billing account, usage assumptions and current prices from the [AWS Pricing Calculator](https://calculator.aws/). No account was provisioned or billed for this review.

## Example budget

The example below uses **illustrative input rates in USD** solely to show how the estimator works. It is not an AWS quote. Replace every unit price with your region's quote and review tax, IPv4, retention, cross-zone, support and failure recovery separately. Do not assume free service.

| Input assumption | Monthly estimate |
|---|---:|
| One task, 730 hours of 1 vCPU and 2 GB | $36.50 |
| One running DB, 20 GB storage, 20 GB backup | $26.30 |
| ALB and one average capacity unit | $24.09 |
| NAT and 10 GB processed | $33.30 |
| 5 GB objects, 2 GB logs, one secret and $10 contingency | $11.53 |
| **Illustrative total** | **$131.72** |

```sh
node infra/aws/estimate.mjs vCPUHour=.04 memoryGBHour=.005 dbHour=.03 dbGB=.12 backupGB=.10 albHour=.025 lcuHour=.008 natHour=.045 natGB=.045 objectGB=.025 logGB=.50 secretMonth=.40 other=10
```

For EC2 replace the compute line with instance hours and EBS. For Aurora replace the DB line with instance or capacity-unit cost, storage, I/O and retention. Add a second zone, endpoints, Redis, WAF, snapshots, egress, S3 requests, KMS and SES or SMS if used. The template enables Container Insights. A single task is a staging topology with interruption risk. Set an account budget and billing alert before deployment.

## Network controls

Use a separate test VPC and production VPC. Route public DNS to an ALB with ACM TLS, HTTPS only, and a default-deny listener. Isolate API tasks, cache and database from public IP access. Allow only the ALB group to reach TCP 8787. Limit DB and cache access to the task group plus a time-limited migration group. Enable RDS encryption and verified TLS. Use encrypted EBS, object server-side encryption, private bucket policies, versioning and independent test restores. The sample uses private HTTP between ALB and tasks. Extend the template with task-side TLS if required.

Use VPC endpoints or restricted egress to reach AWS package, secret and logging services. ALB access logs, reverse-proxy logs, WAF events and traces can expose authentication parameters. Do not record authorization headers, bodies, callback queries or receipt bytes. Prove monitoring with a synthetic event and verify delivery before promotion. Confirm log retention and compliance requirements for each region.

## Secrets and operations

Use the ECS execution role to retrieve only the non-secret profile parameter. Use the application role to retrieve a separate runtime secret. For an alternate system using encrypted SSM parameters, grant ssm:GetParameter on one path and kms:Decrypt on the correct key with encryption-context restrictions. Remove conflicting environment sources. Runtime IAM cannot administer database users or read backup keys. A dedicated operations identity may use ses:SendEmail on a verified identity, sns:Publish on an approved topic, or S3 list/read/write on an isolated backup prefix. Configure and test those optional policies independently. ElastiCache requires a rediss URI, TLS and a scoped cache ACL. Failure to reach a required cache stops protected operations.

[Pricing calculator](https://calculator.aws/) · [Fargate](https://aws.amazon.com/fargate/pricing/) · [RDS](https://aws.amazon.com/rds/postgresql/pricing/) · [VPC](https://aws.amazon.com/vpc/pricing/)
