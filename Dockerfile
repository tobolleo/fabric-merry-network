# Same image locally and on the server. Node 26 is the installed LTS.

FROM node:26-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server.js api.js diagnosis.js openapi.json ./
COPY web ./web
COPY .grok/config.toml .grok/config.toml

ENV NODE_ENV=production
ENV PORT=8000
EXPOSE 8000

CMD ["npm", "start"]
