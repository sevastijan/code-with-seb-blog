FROM node:24-alpine
WORKDIR /app
COPY node_modules node_modules
COPY package.json *.mjs ./
CMD ["node", "worker.mjs"]
