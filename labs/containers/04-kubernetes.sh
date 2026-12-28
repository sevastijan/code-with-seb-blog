#!/usr/bin/env bash
# Rolling updates in Kubernetes with four kinds of shutdown, under 100 requests a second.
# Usage: ./04-kubernetes.sh <address of a node>   KUBECTL can hold another way to call kubectl.
# Every way gets its own Deployment and Service. Nothing is deleted.
set -euo pipefail
cd "$(dirname "$0")"
node=$1
read -ra k <<< "${KUBECTL:-kubectl}"
load=../kubernetes/update/load.mjs
run="run$(date +%s)"

"${k[@]}" create configmap "$run" --from-literal=server.mjs="$(cat deploy/server.mjs)" >/dev/null

# try <number> <label> <reaction to SIGTERM> <lifecycle as JSON> [command as JSON]
try() {
  local name="$run-$1" port=$((30100 + $1 + RANDOM % 200 * 10))
  "${k[@]}" apply -f - >/dev/null <<YAML
apiVersion: apps/v1
kind: Deployment
metadata: { name: $name }
spec:
  replicas: 2
  selector: { matchLabels: { app: $name } }
  strategy: { rollingUpdate: { maxSurge: 1, maxUnavailable: 0 } }
  template:
    metadata: { labels: { app: $name } }
    spec:
      containers:
        - name: app
          image: node:26-slim
          imagePullPolicy: IfNotPresent
          command: $5
          workingDir: /app
          env:
            - { name: PORT, value: "3000" }
            - { name: VERSION, value: v1 }
            - { name: ON_SIGTERM, value: $3 }
          readinessProbe: { httpGet: { path: /ready, port: 3000 }, periodSeconds: 1, failureThreshold: 2 }
          lifecycle: $4
          volumeMounts: [{ name: code, mountPath: /app }]
      volumes: [{ name: code, configMap: { name: $run } }]
---
apiVersion: v1
kind: Service
metadata: { name: $name }
spec:
  type: NodePort
  selector: { app: $name }
  ports: [{ port: 80, targetPort: 3000, nodePort: $port }]
YAML
  "${k[@]}" rollout status "deployment/$name" >/dev/null
  sleep 4
  node "$load" "http://$node:$port/" 24 > "/tmp/$name.out" &
  local pid=$!
  sleep 2
  "${k[@]}" set env "deployment/$name" VERSION=v2 >/dev/null
  wait $pid
  echo "$2: $(cat "/tmp/$name.out")"
  "${k[@]}" scale "deployment/$name" --replicas=0 >/dev/null
}

direct='["node", "server.mjs"]'
try 1 "no SIGTERM handler      " nothing '{}' "$direct"
try 2 "close at once           " close '{}' "$direct"
try 3 "close, preStop sleep 5 s" close '{ preStop: { sleep: { seconds: 5 } } }' "$direct"
try 4 "not ready, wait, close  " drain '{}' "$direct"
