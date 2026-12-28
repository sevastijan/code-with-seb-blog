"""Helpers shared by the Terraform labs."""
import json
import os
import shutil
import subprocess
import tempfile
import time
from pathlib import Path

import boto3
import urllib3
from botocore.config import Config

LAB = Path(__file__).parent
TERRAFORM = os.environ.get("TERRAFORM", "terraform")
S3 = os.environ.get("S3_ENDPOINT", "http://127.0.0.1:5555")
ENV = {
    **os.environ,
    "AWS_ACCESS_KEY_ID": "test",
    "AWS_SECRET_ACCESS_KEY": "test",
    "AWS_ENDPOINT_URL_S3": S3,
    "NO_PROXY": "127.0.0.1,localhost",
    "TF_IN_AUTOMATION": "1",
    "TF_CLI_ARGS": "-no-color",
}


def workdir(source=None):
    """Copies a configuration into a fresh directory, so runs never share files."""
    path = Path(tempfile.mkdtemp(prefix="tf-lab-"))
    if source:
        shutil.copytree(LAB / source, path, dirs_exist_ok=True)
    return path


def tf(cwd, *args, check=True):
    """Runs Terraform to the end and returns the finished process."""
    done = subprocess.run([TERRAFORM, *args], cwd=cwd, env=ENV, capture_output=True, text=True)
    if check and done.returncode:
        raise RuntimeError(f"terraform {' '.join(args)}\n{done.stdout}{done.stderr}")
    return done


def start(cwd, *args):
    """Starts Terraform in its own process group, so a test can kill all of it."""
    return subprocess.Popen(
        [TERRAFORM, *args], cwd=cwd, env=ENV, text=True, start_new_session=True,
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
    )


def state(cwd):
    """Returns the current state as a dictionary."""
    text = tf(cwd, "state", "pull").stdout
    return json.loads(text) if text.strip() else {"serial": 0, "resources": []}


def ids(document):
    """Ids of all managed instances recorded in a state document."""
    return {
        instance["attributes"]["id"]
        for resource in document["resources"] if resource["mode"] == "managed"
        for instance in resource["instances"]
    }


def s3():
    """Client for the local S3 server."""
    return boto3.client("s3", endpoint_url=S3, region_name="us-east-1", aws_access_key_id="test",
                        aws_secret_access_key="test", config=Config(proxies={}))


def reset_s3():
    """Empties the local S3 server and creates the state bucket again."""
    urllib3.request("POST", f"{S3}/moto-api/reset")
    s3().create_bucket(Bucket="tfstate")


def plan_actions(cwd, *args):
    """Plans and returns {address: actions} for everything that would change."""
    tf(cwd, "plan", "-out=lab.tfplan", "-input=false", *args)
    changes = json.loads(tf(cwd, "show", "-json", "lab.tfplan").stdout).get("resource_changes", [])
    return {c["address"]: "/".join(c["change"]["actions"]) for c in changes if c["change"]["actions"] != ["no-op"]}


def wait_until(condition, timeout=60):
    """Polls until the condition holds."""
    deadline = time.time() + timeout
    while not condition():
        if time.time() > deadline:
            raise TimeoutError
        time.sleep(0.02)
