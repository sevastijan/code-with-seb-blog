# Containers lab

Scripts behind the series on Node containers and deployment.

Recorded on 2026-12-28 with Docker 29.10, Node 26.15 in the images, npm 11.21,
Trivy 0.77 and Postgres 16.16 on a Linux machine with 4 CPUs and 16 GB.

## Run

```bash
cd labs/containers
./01-images.sh                  # needs Docker, awk and Node on the host
npm ci
node 02-deploy.mjs              # Linux only, uses the host network
DATABASE_URL=postgresql://... node 03-migration.mjs
./04-kubernetes.sh <address of a node>   # needs kubectl and a test cluster
```

The scripts delete nothing. Stopped containers, images and database schemas
stay, so remove them yourself when you are done. To compare images of your own
app, put it in `app/` and let it print `ready after ... ms` when it starts.

## Files

- `app/` the small API that is packed into every image
- `images/` the five Dockerfiles
- `01-images.sh` size, security issues, rebuild time and stop behaviour
- `deploy/` a service with three reactions to SIGTERM, and the HAProxy settings
- `02-deploy.mjs` replaces a container under traffic in six ways
- `03-migration.mjs` changes a table while an old version still uses it
- `04-kubernetes.sh` rolling updates with four reactions to the stop signal

## Limits

- Security findings change daily. Compare the images with each other.
- For the recorded run the `node:26*` images had one extra certificate file of
  172 KB, which the network of the test machine needed.
- HAProxy checks every second and does not retry. Other settings give other
  numbers of failed requests.
- The cluster test ran on k3s 1.34.1 in one container, with the image loaded by
  hand. A cluster with many nodes needs longer to spread the news about a pod.
