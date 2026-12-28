"""What a plan does after common module changes. Counts actions per case."""
import subprocess
from collections import Counter

from common import plan_actions, tf, workdir

SERVER = '''
variable "names" {
  type    = set(string)
  default = ["api", "web", "worker"]
}
resource "terraform_data" "server" {
  for_each = var.names
  input    = each.key
}
'''


def write(cwd, files):
    for name, text in files.items():
        path = cwd / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)


def change(name, before, after):
    """Applies one version of a configuration, swaps the files and plans the next."""
    cwd = workdir()
    write(cwd, before)
    tf(cwd, "init")
    tf(cwd, "apply", "-auto-approve")
    for old in cwd.rglob("*.tf"):
        if ".terraform" not in old.parts:
            old.unlink()
    write(cwd, after)
    tf(cwd, "init")
    print(f"{name}: {dict(Counter(plan_actions(cwd).values())) or 'no changes'}")
    return cwd


def git(cwd, *args):
    subprocess.run(["git", "-c", "user.name=lab", "-c", "user.email=lab@example.com", *args], cwd=cwd, check=True, capture_output=True)


CALL = 'module "fleet" {\n  source = "./fleet"\n}\n'
MOVED = 'moved {\n  from = terraform_data.server\n  to   = module.fleet.terraform_data.server\n}\n'
print("-- extract three resources into a module")
change("without moved", {"main.tf": SERVER}, {"main.tf": CALL, "fleet/main.tf": SERVER})
change("with moved", {"main.tf": SERVER}, {"main.tf": CALL + MOVED, "fleet/main.tf": SERVER})

COUNT = '''
locals { names = %s }
resource "terraform_data" "server" {
  count            = length(local.names)
  triggers_replace = local.names[count.index]
}
'''
EACH = '''
locals { names = %s }
resource "terraform_data" "server" {
  for_each         = toset(local.names)
  triggers_replace = each.key
}
'''
print("-- remove the first of five names")
five, four = '["a", "b", "c", "d", "e"]', '["b", "c", "d", "e"]'
change("count", {"main.tf": COUNT % five}, {"main.tf": COUNT % four})
change("for_each", {"main.tf": EACH % five}, {"main.tf": EACH % four})
moves = "".join(f'moved {{\n  from = terraform_data.server[{i}]\n  to   = terraform_data.server["{n}"]\n}}\n' for i, n in enumerate("abcde"))
change("count to for_each, no moved", {"main.tf": COUNT % five}, {"main.tf": EACH % five})
change("count to for_each, five moved blocks", {"main.tf": COUNT % five}, {"main.tf": EACH % five + moves})

print("-- a module renames a resource, callers skip versions")
module = lambda label, extra="": f'resource "terraform_data" "{label}" {{ input = 1 }}\n' + extra
v1 = module("server")
v2 = module("instance", "moved {\n  from = terraform_data.server\n  to   = terraform_data.instance\n}\n")
v3 = module("instance")
change("v1 to v2", {"main.tf": CALL, "fleet/main.tf": v1}, {"main.tf": CALL, "fleet/main.tf": v2})
change("v1 to v3, moved block already deleted", {"main.tf": CALL, "fleet/main.tf": v1}, {"main.tf": CALL, "fleet/main.tf": v3})

print("-- depends_on on a module that reads data")
READER = '''
data "local_file" "ami" { filename = "${path.module}/ami.txt" }
resource "terraform_data" "server" { triggers_replace = data.local_file.ami.content }
'''
ROOT = '''
resource "terraform_data" "network" { input = "%s" }
module "app" {
  source = "./app"
  %s
}
'''
for label, line in [("no depends_on", ""), ("depends_on", "depends_on = [terraform_data.network]")]:
    files = lambda tag: {"main.tf": ROOT % (tag, line), "app/main.tf": READER, "app/ami.txt": "ami-1"}
    change(f"change a tag on the network, {label}", files("v1"), files("v2"))

print("-- the module source moves under the same ref")
repo = workdir()
git(repo, "init", "-b", "main")
write(repo, {"main.tf": 'resource "terraform_data" "server" { triggers_replace = "small" }\n'})
git(repo, "add", ".")
git(repo, "commit", "-m", "one")
git(repo, "tag", "v1.0.0")
sha = subprocess.run(["git", "rev-parse", "HEAD"], cwd=repo, capture_output=True, text=True).stdout.strip()
consumers = {}
for ref in ["main", "v1.0.0", sha]:
    cwd = workdir()
    write(cwd, {"main.tf": f'terraform {{\n  required_providers {{\n    local = {{ source = "hashicorp/local" }}\n  }}\n}}\nmodule "m" {{\n  source = "git::file://{repo}?ref={ref}"\n}}\n'})
    tf(cwd, "init")
    tf(cwd, "apply", "-auto-approve")
    consumers[ref] = (cwd, (cwd / ".terraform.lock.hcl").read_text())
write(repo, {"main.tf": 'resource "terraform_data" "server" { triggers_replace = "large" }\n'})
git(repo, "commit", "-am", "two")
git(repo, "tag", "-f", "v1.0.0")
for ref, (cwd, lock) in consumers.items():
    subprocess.run(["rm", "-rf", ".terraform"], cwd=cwd, check=True)
    tf(cwd, "init", "-lockfile=readonly")
    same = (cwd / ".terraform.lock.hcl").read_text() == lock
    label = "commit" if ref == sha else ref
    print(f"ref={label}: {plan_actions(cwd) or 'no changes'}; lock file unchanged: {same}; module mentioned in it: {'module' in lock}")
