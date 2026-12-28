# Streaming lab

Server-Sent Events through compression and nginx, resumable answers, and a comparison with
WebSocket. Recorded on 2026-12-28 with Node.js 22, nginx 1.31.11 and 1.24, and Redis 8.

```bash
cd labs/streaming && npm install
docker run -d --name sse-redis -p 127.0.0.1:6391:6379 redis:8-alpine
docker run -d --name sse-nginx -p 127.0.0.1:4680:80 -p 127.0.0.1:4681:81 -v "$PWD/nginx.conf:/etc/nginx/nginx.conf:ro" nginx:1-alpine
for f in 01 02 03 04 05; do node "$f"_*.js; done
```

- `01_proxy.js`, `02_fast.js` when the data arrives (`OLD=1` also tests nginx 1.24 on ports 4690 and 4691)
- `resume.js` the code from the article, `03_resume.js` its tests
- `04_cancel.js` a user who closes the page, `05_overhead.js` bytes on the wire
- `06_browser.js` start it and open http://127.0.0.1:4607 for the browser tests
