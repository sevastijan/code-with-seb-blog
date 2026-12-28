#!/usr/bin/env sh
# Two requests on one connection through nginx, with and without a short timeout for the copy.
for conf in nginx.conf nginx-timeout.conf; do
  docker run -d --rm --name shadow-lab-ka --network shadow-lab_default -v "$PWD/$conf:/etc/nginx/nginx.conf:ro" nginx:alpine >/dev/null
  sleep 1
  echo "$conf"
  docker run --rm --network shadow-lab_default curlimages/curl -s -o /dev/null -o /dev/null -w '  %{time_total}s, new connections %{num_connects}\n' http://shadow-lab-ka:8080/ http://shadow-lab-ka:8080/
  docker stop -t 1 shadow-lab-ka >/dev/null
done
