#!/usr/bin/env bash
# Shows how both servers treat the same bodies.
post() { printf '%-9s %-46s ' "$1" "$3"; curl -s -w ' %{http_code}\n' -H 'content-type: application/json' -d "$3" "$2" | cut -c1-230; }
for body in '{"book_id": 7, "quantity": 2}' '{"book_id": "7", "quantity": 2}' '{"book_id": 7, "quantity": 2, "admin": true}' '{"book_id": 7, "quantity": 99}'; do
  post fastapi "$PY/orders" "$body"; post strict "$PY/orders/strict" "$body"; post express "$JS/orders" "$body"
done
echo "log: $(curl -s "$PY/log")"
echo "openapi paths: $(curl -s "$PY/openapi.json" | grep -o '"/[a-z/{}_]*":' | tr -d '":' | tr '\n' ' ')"
