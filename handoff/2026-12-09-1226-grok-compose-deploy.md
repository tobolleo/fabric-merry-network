Supersedes: 2026-12-09-1155-grok-deployment-md.md

# Production runs the same Compose stack

Local and the `fabric-merry` VM now start from `docker-compose.yml`. The public site was nginx; it is Docker Compose.

## What changed

- `server.js` and `package.json` serve `GET /api/health` and a page that lists the Postgres seed.
- `Dockerfile` builds that one Node process. `docker-compose.yml` is named `northpole`: app on port 80, Postgres 17 only on `127.0.0.1:5432`.
- `DEPLOYMENT.md` describes `docker compose up -d --build` for both places.
- On `195.63.225.33`, Docker is installed, nginx is disabled, and `/opt/northpole` runs `northpole-app-1` and `northpole-db-1`.

## Result

https://fabric-merry.onbetterstack.com/api/health returns `{"ok":true}`. The page lists 13 devices, including on the direct hostname and the IP. Postgres is not reachable from the public internet.

## Still open

This workstation already publishes port 80 from another Compose project, so `docker compose up` here cannot bind 80. The same image was checked on port 18080 before the production start. The files on the server were copied with tar, not committed.
