# Lab: Docker Compose and Kubernetes

Code behind two articles: [Kubernetes vs Docker Compose](https://www.codewithseb.com/blog/kubernetes-vs-docker-compose)
and [Kubernetes for AI workloads](https://www.codewithseb.com/blog/kubernetes-ai-workloads).

| File | What it does |
|---|---|
| `update/app.mjs`, `update/load.mjs` | A service with a slow start, and 100 requests per second against it |
| `update/compose.yaml` | One container behind a published port |
| `update/compose.rolling.yaml`, `update/rolling.sh` | The same service behind Traefik, updated without downtime |
| `update/kubernetes.yaml`, `update/kubernetes.sh` | A Deployment updated with fewer and fewer safeguards, and one hanging process |
| `jobs/worker.mjs` | A queue worker that waits for a slow model |
| `jobs/run.sh scale` | The worker scaled by CPU and by queue length |
| `jobs/run.sh stop` | Jobs lost during an update for four kinds of shutdown |
| `jobs/gpu.yaml` | A Pod that asks for a GPU |

## Run it

Needs Docker, Node.js 22, `jq`, `kubectl` and a local cluster with metrics-server, for example
[k3s](https://k3s.io/) or kind. `run.sh scale` also needs [KEDA](https://keda.sh/).
Load the images `lab-app:1`, `lab-app:2` and `lab-worker:1` into the cluster first.

```bash
cd update
docker build --build-arg VERSION=1 -t lab-app:1 . && docker build --build-arg VERSION=2 -t lab-app:2 .
TAG=1 docker compose up -d && node load.mjs http://127.0.0.1:8088/ 12   # meanwhile: TAG=2 docker compose up -d
./kubernetes.sh http://127.0.0.1:30080
cd ../jobs
npm install && docker build -t lab-worker:1 .
./run.sh scale && ./run.sh stop
```

The published numbers come from k3s 1.37.4 and KEDA 2.21 in a container on a machine with 4 cores.
No model is called; the worker only waits.
