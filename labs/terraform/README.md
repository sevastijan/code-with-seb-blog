# Terraform lab

Scripts behind the series on Terraform. Nothing here talks to a cloud account:
the state bucket is a local S3 server (moto), "servers" are files in a temporary
directory, and the other resources are roles in a local Postgres.

Recorded on 2026-12-28 with Terraform 1.17.3, moto 5.2.7, the
cyrilgdn/postgresql provider, hashicorp/aws 6.75.0 (mocked) and Postgres 16 on
Linux x86_64. The recording used a Postgres installed on the machine; `run.sh`
starts one in Docker instead.

## Run

You need Terraform 1.17 or newer, Python 3, Docker and `psql`. The last script
downloads the real AWS provider, which takes about 800 MB on disk.

```bash
python3 -m venv .venv && .venv/bin/pip install -r labs/terraform/requirements.txt
PYTHON=.venv/bin/python bash labs/terraform/run.sh
```

`06_plan_apply.py` drops the roles `api`, `web` and `jobs`. Never point
`LAB_PG_PORT` at a database you need.

## Files

- `01_two_applies.py` two applies at once: no lock, `use_lockfile`, `-lock-timeout`
- `02_killed_apply.py` interrupts and kills an apply, compares servers with the state
- `03_secrets.py` looks for a password in the plan, the plan JSON and the state
- `04_recovery.py` moves a state to S3, deletes and restores it, imports a lost object
- `05_modules.py` plans after module changes: `moved`, `count`, `depends_on`, moved Git refs
- `06_plan_apply.py` stale plans, drift, refresh modes, exit codes, failures, `prevent_destroy`
- `07_module_test.sh` tests an AWS module with a mocked provider
