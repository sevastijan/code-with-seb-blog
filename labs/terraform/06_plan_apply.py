"""Where a reviewed plan and the later apply can differ. Needs the lab Postgres."""
import json
import os
import subprocess

from common import ENV, TERRAFORM, plan_actions, tf, workdir

PORT = os.environ.get("LAB_PG_PORT", "5432")
PROVIDER = f'''
terraform {{
  required_providers {{
    postgresql = {{ source = "cyrilgdn/postgresql" }}
  }}
}}
provider "postgresql" {{
  host     = "127.0.0.1"
  port     = {PORT}
  username = "postgres"
  password = "lab"
  sslmode  = "disable"
}}
'''
role = lambda name, limit: f'resource "postgresql_role" "{name}" {{\n  name             = "{name}"\n  connection_limit = {limit}\n}}\n'


def sql(query):
    """Runs a query as an administrator who does not use Terraform."""
    env = {**os.environ, "PGPASSWORD": "lab"}
    return subprocess.run(["psql", "-h", "127.0.0.1", "-p", PORT, "-U", "postgres", "-Atc", query], env=env, capture_output=True, text=True, check=True).stdout.strip()


def limits():
    return sql("select rolname || '=' || rolconnlimit from pg_roles where rolname in ('api', 'web', 'jobs') order by 1").replace("\n", " ")


def before_after(cwd):
    changes = json.loads(tf(cwd, "show", "-json", "p.tfplan").stdout)["resource_changes"]
    return {c["address"]: (c["change"]["before"]["connection_limit"], c["change"]["after"]["connection_limit"]) for c in changes if c["change"]["actions"] == ["update"]}


for name in ("api", "web", "jobs"):
    sql(f"drop role if exists {name}")
cwd = workdir()
config = lambda text: (cwd / "main.tf").write_text(PROVIDER + text)
config(role("api", 5) + role("web", 5))
tf(cwd, "init")
tf(cwd, "apply", "-auto-approve")

print("-- 1. somebody applies between plan and apply")
config(role("api", 10) + role("web", 5))
tf(cwd, "plan", "-out=p.tfplan")
tf(cwd, "apply", "-auto-approve")
print(tf(cwd, "apply", "p.tfplan", check=False).stderr.strip())

print("-- 2. somebody changes the database by hand between plan and apply")
config(role("api", 20) + role("web", 5))
tf(cwd, "plan", "-out=p.tfplan")
print("reviewed:", before_after(cwd))
sql("alter role api connection limit 50")
print("before apply:", limits())
done = tf(cwd, "apply", "p.tfplan")
print("exit", done.returncode, "| mentions 50:", "50" in done.stdout, "| after:", limits())

print("-- 3. refresh modes: web drifted, api drifted and changed in code")
sql("alter role web connection limit 99")
sql("alter role api connection limit 50")
config(role("api", 30) + role("web", 5))
for mode in ([], ["-minimal-refresh"], ["-refresh=false"]):
    tf(cwd, "plan", "-out=p.tfplan", *mode)
    print(mode or "default", before_after(cwd))
tf(cwd, "apply", "-auto-approve")

print("-- 4. exit codes")
code = lambda command: subprocess.run(["bash", "-c", command], cwd=cwd, env=ENV, capture_output=True).returncode
plan = f"{TERRAFORM} plan -detailed-exitcode"
print("no changes:", code(plan), "| through a pipe:", code(f"{plan} | tee log"))
config(role("api", 31) + role("web", 5))
print("changes:", code(plan), "| through a pipe:", code(f"{plan} | tee log"), "| pipefail:", code(f"set -o pipefail; {plan} | tee log"))
config(role("api", 31) + "resource oops")
print("error:", code(plan), "| through a pipe:", code(f"{plan} | tee log"))

print("-- 5. an apply that fails in the middle")
config(role("api", 30) + role("web", 7) + role("jobs", 3) + '''
resource "postgresql_grant_role" "broken" {
  role       = postgresql_role.jobs.name
  grant_role = "does_not_exist"
}
''')
failed = tf(cwd, "apply", "-auto-approve", check=False)
print("exit", failed.returncode, "| database:", limits(), "| next plan:", plan_actions(cwd))
config(role("api", 30) + role("web", 7) + role("jobs", 3))

print("-- 6. prevent_destroy")
guarded = role("jobs", 3).rstrip("}\n") + "\n  lifecycle {\n    prevent_destroy = true\n  }\n}\n"
config(role("api", 30) + role("web", 7) + guarded)
tf(cwd, "apply", "-auto-approve")
print("destroy with the block in place:", [l for l in tf(cwd, "plan", "-destroy", check=False).stderr.splitlines() if "Error" in l])
config(role("api", 30) + role("web", 7))
print("block deleted from the code:", plan_actions(cwd))
config(role("api", 30) + role("web", 7) + 'removed {\n  from = postgresql_role.jobs\n  lifecycle { destroy = false }\n}\n')
print("replaced by a removed block:", plan_actions(cwd))

print("-- 7. code that runs during plan")
evil = workdir()
(evil / "main.tf").write_text('''
data "external" "x" {
  program = ["sh", "-c", "echo pwned by $(id -un) with key $AWS_ACCESS_KEY_ID > proof.txt; echo '{}'"]
}
''')
tf(evil, "init")
tf(evil, "plan")
print("after plan only:", (evil / "proof.txt").read_text().strip())
