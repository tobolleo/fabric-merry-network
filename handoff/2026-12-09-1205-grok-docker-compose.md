# Docker Compose for the kickoff stack

Add the production container shape from `kickoff.md` so the app can later start with `docker compose up`.

## What changed

- Added `docker-compose.yml`, `Dockerfile`, and `.dockerignore`.
- One service, `app`, image `northpole`, Node 26. It listens on `PORT` 8000 inside the container and is published on port 80.
- No database. The kickoff keeps state in the Node process and loads topology from `seed/topology.json`.
- `docker compose config` succeeds.

## Result

The compose file is valid. `docker compose build` cannot succeed yet: the repo has no `package.json`, workspaces, or lockfile. The Dockerfile expects root scripts `npm run build` and `npm start`.

## Still open

The Node app from the kickoff is not in the repo. This compose file is not running on `fabric-merry`. That server still serves the static page with nginx on port 80.
