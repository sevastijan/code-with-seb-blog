#!/usr/bin/env bash
# Update the Deployment under load with fewer and fewer safeguards, then hang one process.
# Usage: kubernetes.sh <url> ; KUBECTL can hold another way to call kubectl.
set -euo pipefail
url=$1; k=${KUBECTL:-kubectl}
# try <label> <jq filter that removes safeguards>
try() {
  $k delete deployment app --ignore-not-found --wait >/dev/null 2>&1
  $k create --dry-run=client -o json -f - < kubernetes.yaml | jq -c "$2" | $k apply -f - >/dev/null
  $k rollout status deployment/app >/dev/null; sleep 4
  node load.mjs "$url" 22 > /tmp/load.out & load=$!
  sleep 2; $k set image deployment/app app=lab-app:2 >/dev/null
  wait $load; echo "$1: $(cat /tmp/load.out)"
}
c='.spec.template.spec.containers[0]'
only='if .kind == "Deployment" then'
try "no probes, no preStop" "$only del($c.readinessProbe, $c.livenessProbe, $c.lifecycle) else . end"
try "probes, no preStop   " "$only del($c.lifecycle) else . end"
try "probes and preStop   " "."
node load.mjs "$url" 25 > /tmp/load.out & load=$!
sleep 1; curl -s -m 1 "$url/hang" || true
wait $load; echo "one process hangs    : $(cat /tmp/load.out)"
$k get pods -l app=app
