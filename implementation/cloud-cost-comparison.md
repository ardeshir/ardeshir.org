# Cloud cost check: AWS vs Azure for the demo slice

December 2026. These are list prices in US East and an estimate, not a quote.
Re-run the numbers in each provider's pricing calculator before the first
`terraform apply` (task DEC.3).

## Result

At list prices, the demo environment costs about the same on both clouds:
roughly **$255/month on AWS and $263/month on Azure**. If you add a scheduled
scale-to-zero for the request-driven services, AWS drops to about $212. Azure
already scales those services to zero.

**Credits decide it.** Azure's self-funded startup offer is worth up to $5,000.
AWS gives about $1,200 to a self-funded founder. With the Azure offer, Azure
costs about **$790 in year one, against $1,340–1,860 on AWS**. Without it, AWS
is cheaper by about $50/month.

**Pick:** Azure, on the condition that the Microsoft for Startups self-funded
offer is granted. Otherwise use AWS and keep ADR-011 as it is. Over two years
the totals come out about even, so year-one cash, which matters most with no
clients or funding, settles it. Task DEC.3 records the outcome.

## Monthly estimate: demo environment

The demo environment is one control plane, two synthetic data planes, Temporal,
the model gateway, the operator console and the thin portal.

| Line item | AWS | Azure | Notes |
| --- | ---: | ---: | --- |
| Containers, always-on (2.75 vCPU / 5.5 GiB) | $79 | $211 | Temporal, two workers, IdP, OTel collector, model gateway. These poll constantly, so they bill as active. |
| Containers, request-driven (1.5 vCPU / 3 GiB) | $43 | $3 | Gateway, two data-plane APIs, executor, console, portal. AWS runs them 24/7. Azure scales them to zero, so only about 20 active hours a month are billed, after the free grant. |
| Load balancer / ingress | $22 | $0 | ALB at $0.0225/h plus about 1 LCU. Container Apps ingress is included. |
| NAT / outbound | $33 | $0 | NAT gateway at $0.045/h plus $0.045/GB. Container Apps outbound is included. |
| Public IPv4 | $11 | $0 | Three addresses at $0.005/h. |
| Postgres x3 (control + 2 data planes) | $55 | $47 | AWS: db.t4g.small for control (Temporal needs 2 GiB) plus 2× db.t4g.micro at about $12 each. Azure: 3× B1ms at about $12 each. Plus storage. |
| Keys and secrets | $9 | $1 | AWS: 3 KMS keys at $1 plus about 15 Secrets Manager secrets at $0.40. Azure: Key Vault software keys, billed per operation. |
| Logs | $2 | $0 | CloudWatch at about $0.50/GB. Log Analytics includes 5 GB/month free. |
| Object storage | $1 | $1 | Nearly empty buckets. |
| **Total, list** | **≈ $255** | **≈ $263** | |
| Total with scheduled scale-to-zero on AWS | ≈ $212 | ≈ $263 | Stopping request-driven ECS services outside demo hours saves about $43. |
| Hosted model API (both) | $20–50 | $20–50 | The same provider prices on both clouds. Capped at $50 by `cost_caps.model_api`. |

## Credits and free tiers

| | AWS | Azure |
| --- | --- | --- |
| New-account offer | Up to $200 in credits on the free plan (6 months) | Free account credit (short-lived) |
| Self-funded startup program | Activate Founders: $1,000. Self-funded companies qualify. Needs a company website. | Microsoft for Startups: up to $5,000. $1,000 valid for 90 days, then $4,000 valid for 180 days after business verification. The Microsoft account must be new to Azure. |
| Credit you can actually use at this burn rate | ≈ $1,200 | ≈ $2,370 (unused credit expires) |
| Restrictions to check | Whether credits cover the chosen model route (for example Bedrock) | Credits do not cover third-party models bought through Azure, including Anthropic models. Azure OpenAI is covered. |
| Free container grant | None for Fargate | 180,000 vCPU-s, 360,000 GiB-s and 2M requests per month |

## Year-one view

| | AWS (scaled to zero) | AWS (list) | Azure (with $5k offer) | Azure (no offer) |
| --- | ---: | ---: | ---: | ---: |
| 12 months of the demo environment | $2,544 | $3,060 | $3,156 | $3,156 |
| Credits used | −$1,200 | −$1,200 | −$2,367 | −$200 |
| **Net, year one** | **≈ $1,344** | **≈ $1,860** | **≈ $789** | **≈ $2,956** |

The hosted model API ($240–600/year) costs the same on both, so it is left out.

## Assumptions

- All containers on ARM where available. Sizes are 0.25–1 vCPU per service.
- Fargate ARM: $0.0324/vCPU-h and $0.00356/GB-h.
- Container Apps consumption: $0.000024/vCPU-s active, $0.000003/GiB-s, $0.40 per million requests.
- Services that poll Temporal stay "active" on Container Apps. If they billed at the idle rate, Azure would be about $120/month cheaper.
- The demo uses Container Apps VNet integration and service endpoints, not private endpoints, which cost about $7/month each on both clouds. Private endpoints and a WAF come in task H3.5, before any real data.
- Egress stays under 100 GB/month, which is free on both.
- Most development runs locally in Docker Compose (P0.5). The dev cloud environment is up only around gates, at roughly $20–40/month on either cloud.
- A cheaper option exists: one small VM running Compose, at about $30–60/month. It gives up the per-principal managed data plane that the M1 gate demonstrates, so the plan doesn't use it.

## Sources

- [AWS Fargate pricing](https://aws.amazon.com/fargate/pricing/)
- [AWS NAT gateway cost (Encore)](https://encore.dev/articles/aws-nat-gateway-cost)
- [RDS db.t4g.micro pricing (Bytebase)](https://www.bytebase.com/dbcost/rds/instance/db.t4g.micro/)
- [Azure Container Apps pricing](https://azure.microsoft.com/en-us/pricing/details/container-apps/) and [billing](https://learn.microsoft.com/azure/container-apps/billing)
- [Azure Container Apps rates from the Retail Prices API (DevZero)](https://www.devzero.io/blog/azure-container-apps-pricing)
- [Azure PostgreSQL Flexible Server B1ms pricing (Bytebase)](https://www.bytebase.com/dbcost/azure-flexible/instance/B1ms/)
- [Microsoft for Startups changes, self-funded offer](https://learn.microsoft.com/en-us/startups/changes-microsoft-for-startups)
- [Azure startup credit terms](https://learn.microsoft.com/en-gb/microsoft-for-startups/benefits/azure)
- [AWS Activate credits](https://aws.amazon.com/aws-startups/learn/everything-you-need-to-know-about-aws-activate-credits/)
- [AWS Free Tier update, up to $200 credits](https://aws.amazon.com/blogs/aws/aws-free-tier-update-new-customers-can-get-started-and-explore-aws-with-up-to-200-in-credits/)
