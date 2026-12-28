"""Loses, rolls back and overwrites a state file in a versioned bucket."""
import json

from common import LAB, ids, plan_actions, reset_s3, s3, state, tf, workdir

reset_s3()
bucket = s3()
bucket.put_bucket_versioning(Bucket="tfstate", VersioningConfiguration={"Status": "Enabled"})
KEY = "app/terraform.tfstate"
cloud, cwd = workdir(), workdir("servers")
variables = lambda n: (f"-var=cloud={cloud}", f"-var=server_count={n}", "-var=seconds=0")
apply = lambda n: tf(cwd, "apply", "-auto-approve", "-input=false", *variables(n))
plan = lambda n: plan_actions(cwd, *variables(n))
error = lambda *args: " ".join(tf(cwd, *args, check=False).stderr.split())

print("-- move a local state to S3")
(cwd / "main.tf").write_text((LAB / "servers/main.tf").read_text().replace('backend "s3" {', 'backend "local" {}\n}\nlocals {\n  unused = {'))
tf(cwd, "init")
apply(2)
(cwd / "main.tf").write_text((LAB / "servers/main.tf").read_text())
print("plain init:", error("init", "-input=false")[:90])
tf(cwd, "init", "-migrate-state", "-force-copy", "-backend-config=use_lockfile=true")
print("plan after -migrate-state:", plan(2) or "no changes", "| old local file still there:", (cwd / "terraform.tfstate").exists())

print("-- pushing the wrong state")
two = state(cwd)
apply(3)
three = state(cwd)
print("serials", two["serial"], three["serial"])
(cwd / "old.json").write_text(json.dumps(two))
print("older serial:", error("state", "push", "old.json"))
(cwd / "other.json").write_text(json.dumps({**three, "lineage": "11111111-2222-3333-4444-555555555555", "serial": 99}))
print("other lineage:", error("state", "push", "other.json"))

print("-- the state object is deleted")
versions = lambda: [v for v in bucket.list_object_versions(Bucket="tfstate")["Versions"] if v["Key"] == KEY]
bucket.delete_object(Bucket="tfstate", Key=KEY)
print("plan:", plan(3))
print("versions kept:", len(versions()))
marker = next(m for m in bucket.list_object_versions(Bucket="tfstate")["DeleteMarkers"] if m["Key"] == KEY)
bucket.delete_object(Bucket="tfstate", Key=KEY, VersionId=marker["VersionId"])
print("delete marker removed, plan:", plan(3) or "no changes", "| lineage kept:", state(cwd)["lineage"] == three["lineage"])

print("-- one server is missing from the state")
tf(cwd, "state", "rm", "terraform_data.server[2]")
print("plan:", plan(3), "| servers in the cloud:", len(list(cloud.iterdir())))
missing = (ids(three) - ids(state(cwd))).pop()
with (cwd / "main.tf").open("a") as file:
    file.write(f'\nimport {{\n  to = terraform_data.server[2]\n  id = "{missing}"\n}}\n')
print("plan with an import block:", plan(3))
print(tf(cwd, "plan", "-input=false", *variables(3)).stdout.strip().splitlines()[-1])
