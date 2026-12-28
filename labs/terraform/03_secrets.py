"""Looks for a password in the state file, the plan file and the plan JSON."""
import json
import os
import zipfile

from common import tf, workdir

PROVIDER = f'''
terraform {{
  required_providers {{
    postgresql = {{ source = "cyrilgdn/postgresql" }}
  }}
}}
provider "postgresql" {{
  host     = "127.0.0.1"
  port     = {os.environ.get("LAB_PG_PORT", "5432")}
  username = "postgres"
  password = "lab"
  sslmode  = "disable"
}}
'''
CONFIGS = {
    "sensitive variable": PROVIDER + '''
variable "password" {
  type      = string
  sensitive = true
}
resource "postgresql_role" "app" {
  name     = "app_sensitive"
  login    = true
  password = var.password
}
''',
    "ephemeral variable, write-only argument": PROVIDER + '''
variable "password" {
  type      = string
  sensitive = true
  ephemeral = true
}
resource "postgresql_role" "app" {
  name                = "app_write_only"
  login               = true
  password_wo         = var.password
  password_wo_version = "1"
}
''',
}
SECRET = "hunter2-lab-secret"


def places(cwd):
    """Names every artefact that contains the secret in clear text."""
    found = []
    with zipfile.ZipFile(cwd / "p.tfplan") as plan:
        if any(SECRET.encode() in plan.read(n) for n in plan.namelist()):
            found.append("plan file")
    if SECRET in tf(cwd, "show", "p.tfplan").stdout:
        found.append("terraform show")
    if SECRET in tf(cwd, "show", "-json", "p.tfplan").stdout:
        found.append("terraform show -json")
    tf(cwd, "apply", "-input=false", *(["-var", f"password={SECRET}"] if "ephemeral" in (cwd / "main.tf").read_text() else []), "p.tfplan")
    if SECRET in (cwd / "terraform.tfstate").read_text():
        found.append("state file")
    return found


for name, config in CONFIGS.items():
    cwd = workdir()
    (cwd / "main.tf").write_text(config)
    tf(cwd, "init")
    tf(cwd, "plan", "-input=false", f"-var=password={SECRET}", "-out=p.tfplan")
    print(f"{name}: found in {places(cwd) or 'nothing'}")

# terraform_data with a store block copies the value into the state on purpose.
cwd = workdir()
(cwd / "main.tf").write_text('''
variable "password" {
  type      = string
  sensitive = true
  ephemeral = true
}
''' + '''
resource "terraform_data" "db" {
  store {
    input     = var.password
    sensitive = true
    version   = 1
  }
}
''')
tf(cwd, "init")
tf(cwd, "plan", "-input=false", f"-var=password={SECRET}", "-out=p.tfplan")
print("terraform_data store:", places(cwd))

# Another team reads one harmless output through terraform_remote_state.
owner = workdir()
(owner / "main.tf").write_text(CONFIGS["sensitive variable"].replace("app_sensitive", "app_owner") + 'output "url" { value = "db.internal" }\n')
tf(owner, "init")
tf(owner, "apply", "-auto-approve", "-input=false", f"-var=password={SECRET}")
reader = workdir()
(reader / "main.tf").write_text(f'''
data "terraform_remote_state" "db" {{
  backend = "local"
  config  = {{ path = "{owner}/terraform.tfstate" }}
}}
output "url" {{ value = data.terraform_remote_state.db.outputs.url }}
''')
tf(reader, "init")
tf(reader, "apply", "-auto-approve")
own_state = json.loads((reader / "terraform.tfstate").read_text())
print("reader's outputs:", {k: v["value"] for k, v in own_state["outputs"].items()})
print("secret in reader's own state:", SECRET in json.dumps(own_state))
print("secret in the file the reader must be allowed to open:", SECRET in (owner / "terraform.tfstate").read_text())
