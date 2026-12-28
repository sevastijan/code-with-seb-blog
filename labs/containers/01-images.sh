#!/usr/bin/env bash
# Builds images of the same small API and prints one row per image.
# Usage: ./01-images.sh [name...]   (default: every file in images/)
# BUILD_FLAGS is passed to docker build, TRIVY_FLAGS to docker run for Trivy.
# Nothing is deleted: stopped containers and the work directory stay for a look.
set -euo pipefail
cd "$(dirname "$0")"
read -ra build_flags <<< "${BUILD_FLAGS:-}"
read -ra trivy_flags <<< "${TRIVY_FLAGS:-}"
work="$(mktemp -d)"
names=("$@")
[ $# -gt 0 ] || mapfile -t names < <(basename -s .Dockerfile images/*.Dockerfile)

# Prints how long a command took, in seconds with one decimal.
seconds() {
  local start
  start=$(date +%s%N)
  "$@" >/dev/null 2>&1
  awk -v ns=$(($(date +%s%N) - start)) 'BEGIN { printf "%.1f", ns / 1e9 }'
}
# Reads stdin and prints its size in megabytes.
megabytes() { awk -v bytes="$(wc -c)" 'BEGIN { printf "%.0f", bytes / 1e6 }'; }

printf 'image\tdownload MB\tunpacked MB\tfiles\tuser\tcritical+high\tall CVEs\trebuild s\tready\tstop s\texit code\n'
for name in "${names[@]}"; do
  image="orders:$name"
  context="$work/$name"
  cp -r app "$context"
  build() { docker build -q "${build_flags[@]}" -t "$image" -f "images/$name.Dockerfile" "$context"; }
  build >/dev/null

  files="$(docker create "$image")"
  docker run "${trivy_flags[@]}" -v /var/run/docker.sock:/var/run/docker.sock -v trivy-cache:/root/.cache/trivy \
    aquasec/trivy:latest image --quiet --scanners vuln --format json "$image" > "$work/$name.json"
  read -r severe all <<< "$(node -e '
    const report = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    const found = report.Results.flatMap((result) => result.Vulnerabilities ?? []);
    console.log(found.filter((item) => ["CRITICAL", "HIGH"].includes(item.Severity)).length, found.length)' "$work/$name.json")"
  download="$(docker save "$image" | gzip -1 | megabytes)"

  # One changed source line, no changed dependency.
  echo "// changed $RANDOM" >> "$context/src/server.ts"
  rebuild="$(seconds build)"

  running="$(docker run -d "$image")"
  sleep 3
  ready="$(docker logs "$running" 2>&1 | grep -o 'ready after.*' || echo 'not ready')"
  stop="$(seconds docker stop "$running")"

  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$name" "$download" \
    "$(docker export "$files" | megabytes)" "$(docker export "$files" | tar t | wc -l)" \
    "$(docker inspect -f '{{or .Config.User "root"}}' "$running")" "$severe" "$all" "$rebuild" "$ready" "$stop" \
    "$(docker inspect -f '{{.State.ExitCode}}' "$running")"
done
echo "reports: $work"
