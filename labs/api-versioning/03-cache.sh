#!/usr/bin/env bash
# Puts an nginx cache in front of an API that chooses the version from a header.
# Prints the version that two clients asked for and the one they received.
set -euo pipefail
work="$(mktemp -d)"
chmod 755 "$work"
cat > "$work/api.mjs" <<'JS'
import { createServer } from 'node:http';
createServer((request, response) => {
  const version = request.headers['api-version'] ?? request.url.match(/v=(\S+)/)?.[1] ?? 'default';
  const headers = { 'cache-control': 'public, max-age=60', 'content-type': 'application/json' };
  if (request.url.startsWith('/vary')) headers.vary = 'API-Version';
  response.writeHead(200, headers).end(JSON.stringify({ version }));
}).listen(4021, '127.0.0.1');
JS
cat > "$work/nginx.conf" <<CONF
daemon off; worker_processes 1; pid $work/pid; error_log $work/error.log;
events {}
http {
  access_log off;
  proxy_cache_path $work/cache keys_zone=api:1m;
  server { listen 127.0.0.1:4020; location / { proxy_pass http://127.0.0.1:4021; proxy_cache api; add_header X-Cache \$upstream_cache_status; } }
}
CONF
node "$work/api.mjs" & api=$!
nginx -c "$work/nginx.conf" 2>/dev/null & proxy=$!
trap 'kill $api $proxy; wait 2>/dev/null; rm -rf "$work"' EXIT
sleep 1
for path in /plain /vary; do
  for version in 2026-01-01 2026-12-01 2026-01-01; do
    printf '%s asked=%s got=%s cache=%s\n' "$path" "$version" \
      "$(curl -s --noproxy 127.0.0.1 -D "$work/h" -H "API-Version: $version" "http://127.0.0.1:4020$path" | tr -d '{}"' | cut -d: -f2)" \
      "$(grep -i x-cache "$work/h" | tr -d '\r' | cut -d' ' -f2)"
  done
done
