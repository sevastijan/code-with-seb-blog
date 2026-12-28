#!/usr/bin/env bash
# Usage: run.sh stop | run.sh scale ; KUBECTL can hold another way to call kubectl.
set -euo pipefail
cd "$(dirname "$0")"; k=${KUBECTL:-kubectl}
# worker <name> <replicas> <grace seconds> <redis database> <mode> <job ms>
worker() { sed "s/NAME/$1/g;s/REPLICAS/$2/;s/GRACE/$3/;s/DB/$4/;s/KIND/$5/;s/LENGTH/$6/" worker.template.yaml | $k apply -f - >/dev/null; }
redis() { $k exec deploy/redis -- redis-cli -n "$@"; }
fill() { redis "$1" flushdb >/dev/null; redis "$1" rpush jobs $(seq "$2") >/dev/null; }
counts() { redis "$1" mget started finished | tr '\n' ' '; }
$k apply -f redis.yaml >/dev/null; $k rollout status deploy/redis >/dev/null; sleep 2

if [ "$1" = stop ]; then
  # name grace mode job length; every variant is updated while it works
  variants=("naive-10s 30 naive 10000 3" "safe-10s 30 safe 10000 4" "safe-40s 30 safe 40000 5" "safe-40s-90 90 safe 40000 6")
  for v in "${variants[@]}"; do set -- $v; fill "$5" 500; worker "$1" 5 "$2" "$5" "$3" "$4"; done
  for v in "${variants[@]}"; do $k rollout status "deploy/${v%% *}" >/dev/null; done
  sleep 3
  for v in "${variants[@]}"; do $k rollout restart "deploy/${v%% *}" >/dev/null; done
  sleep 60
  for v in "${variants[@]}"; do set -- $v; redis "$5" del jobs >/dev/null; done
  sleep 45
  for v in "${variants[@]}"; do set -- $v; echo "$1 (grace $2 s): started, finished: $(counts "$5")"; $k delete deploy "$1" --wait=false >/dev/null; done
else
  fill 1 40; fill 2 40
  worker by-cpu 1 60 1 safe 10000; worker by-queue 1 60 2 safe 10000
  $k apply -f scaling.yaml >/dev/null
  for i in $(seq 1 13); do
    echo "$(((i - 1) * 10)) s  by-cpu: $($k get deploy by-cpu -o jsonpath='{.status.readyReplicas}') workers, $(counts 1)  by-queue: $($k get deploy by-queue -o jsonpath='{.status.readyReplicas}') workers, $(counts 2)"
    sleep 10
  done
  $k get hpa
fi
