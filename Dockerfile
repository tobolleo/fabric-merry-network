# Production image for the NorthPole npm workspaces.
# Root scripts this image runs:
#   npm run build  — build shared, server, and the Vite frontend
#   npm start      — one process, listen on $PORT, serve the frontend build
# Dev uses Node 26, the installed LTS. The kickoff minimum is 22.

FROM node:26-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
COPY shared/package.json shared/package.json
COPY server/package.json server/package.json
COPY web/package.json web/package.json

RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=8000
EXPOSE 8000

CMD ["npm", "start"]
