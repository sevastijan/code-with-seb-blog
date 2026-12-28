# AWS for AI applications: cost and a tested Fargate configuration

Nothing here needs an AWS account and nothing creates a resource. Run with Node 22 or newer.

| File | What it does |
|---|---|
| `prices.json` | List prices for Frankfurt, read on 28 December 2026 |
| `check-prices.mjs` | Compares 11 of those prices with the public AWS price list (needs a network) |
| `compute.mjs` | Lambda Event Functions, Lambda Web Functions and Fargate for an endpoint that waits for a model |
| `hidden-costs.mjs` | Cost of the network, addresses, image pulls and logs around two small tasks |
| `fargate/` | Terraform for one service: load balancer, tasks, two roles, scaling, deploy role for GitHub Actions |
| `test-fargate.sh` | Tests that configuration with a mocked provider, then breaks it in five ways |

```bash
node check-prices.mjs
node compute.mjs
node hidden-costs.mjs
TERRAFORM=terraform ./test-fargate.sh   # downloads the AWS provider, about 700 MB on disk
```

The workload (20 seconds per answer, 0.2 seconds of CPU, 220 busy hours a month) is an assumption at the top of `compute.mjs`. Checked with Terraform 1.17.3 and the AWS provider 6.75.0. A mocked test proves what the configuration says, not that AWS accepts it.
