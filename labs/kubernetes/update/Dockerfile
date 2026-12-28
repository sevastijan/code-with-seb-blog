FROM node:24-alpine
WORKDIR /app
COPY app.mjs .
ARG VERSION=1
ENV VERSION=$VERSION
EXPOSE 3000
CMD ["node", "app.mjs"]
