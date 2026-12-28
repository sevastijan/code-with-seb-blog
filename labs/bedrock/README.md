# Amazon Bedrock: permissions and quota, checked without an account

No AWS account, no model call. Run with Node 22 or newer.

| File | What it does |
|---|---|
| `policies/` | Twelve IAM and service control policies for inference profiles |
| `permissions.mjs` | Evaluates 19 calls against them with an open source IAM simulator |
| `quota.mjs` | What `max_tokens` and the output burndown rate take from a tokens-per-minute quota |

```bash
npm ci
node permissions.mjs
node quota.mjs
```

The simulator is [`@cloud-copilot/iam-simulate`](https://github.com/cloud-copilot/iam-simulate) (AGPL-3.0). It is not the AWS policy engine. The list of checks behind one call comes from the Bedrock documentation, read on 28 December 2026, so confirm the result in your own account. One value differs from AWS: the simulator does not accept the model ARN without a Region, so the script writes `unspecified` there on both sides.
