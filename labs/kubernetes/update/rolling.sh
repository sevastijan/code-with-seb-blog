#!/usr/bin/env bash
# Update a Compose service without downtime: start the new container, wait, stop the old one.
set -euo pipefail
export TAG=$1
compose=(docker compose -f compose.rolling.yaml)
old=$("${compose[@]}" ps -q app)
"${compose[@]}" up -d --no-deps --no-recreate --scale app=2 app
new=$("${compose[@]}" ps -q app | grep -v "$old")
until [ "$(docker inspect -f '{{.State.Health.Status}}' "$new")" = healthy ]; do sleep 0.5; done
sleep 2 # give the proxy time to notice the new container
docker stop "$old" >/dev/null && docker rm "$old" >/dev/null
