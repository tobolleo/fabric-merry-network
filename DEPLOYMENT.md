# Deployment

Production runs `docker compose up -d --build`. That starts Postgres and the Node app. The app container listens on port 8000 and Compose publishes it on port 80. Postgres is published only on `127.0.0.1:5432`.

## Local

Docker starts only the database. Node runs on the host, restarts when `server.js` is saved, and the browser reloads. Docker has to be running, and port 5432 has to be free.

```bash
npm run dev
```

That starts Postgres with `docker compose up -d --wait db`, then Node on port 8000. It does not need port 80. Open http://127.0.0.1:8000/.

The database is `northpole` on `127.0.0.1:5432`, user `northpole`, password `northpole`. A new volume loads `db/seed.sql` once. To start only the database, run `npm run db`. To load the seed again, use the command in [Seed](#seed).

## URL

https://fabric-merry.onbetterstack.com/

That hostname is proxied. These hit the same container directly:

- http://fabric-merry-direct.onbetterstack.com/
- http://195.63.225.33/

## Server

| | |
|---|---|
| Zone | `eu-central-1a` |
| Team | `t650794` |
| Name | `fabric-merry` |
| ID | `b325b729-17d0-40b5-b10b-c0e5181202c6` |
| Type | AM2 (2 vCPU, 2 GB RAM, 40 GB disk) |
| Image | `ubuntu-26-04` |
| IPv4 | `195.63.225.33` |
| SSH | `ssh root@195.63.225.33` |
| App directory | `/opt/northpole` |

Login uses the key `wpj-ed25519`, which is `~/.ssh/id_ed25519` on the machine that first deployed the page.

## Update

From a checkout of this repo, on a machine whose public key is attached:

```bash
tar -czf - \
  --exclude .git --exclude .grok --exclude node_modules --exclude handoff \
  . | ssh root@195.63.225.33 'mkdir -p /opt/northpole/.grok && tar -C /opt/northpole -xzf -'
scp .grok/config.toml root@195.63.225.33:/opt/northpole/.grok/config.toml
scp .env root@195.63.225.33:/opt/northpole/.env
ssh root@195.63.225.33 'chmod 600 /opt/northpole/.env && cd /opt/northpole && docker compose up -d --build'
```

On the server:

```bash
curl -fsS http://127.0.0.1/api/health
```

From outside:

```bash
curl -fsS https://fabric-merry.onbetterstack.com/api/health
```

## Seed

`db/seed.sql` replaces the demo network. On a new Postgres volume, Compose loads it once. To run it again:

```bash
docker compose exec -T db psql -U northpole -d northpole -f /docker-entrypoint-initdb.d/01-seed.sql
```

Database URL inside the app container: `postgres://northpole:northpole@db:5432/northpole`.
