Supersedes: 2026-12-09-1205-grok-docker-compose.md

# Postgres for the demo network

The user asked for a persistent database instead of in-memory state, and a SQL file that can recreate the kickoff seed.

## What changed

- `docker-compose.yml` now has a `db` service, Postgres 17, volume `northpole-pg`, database `northpole`.
- The app service, when it exists, gets `DATABASE_URL=postgres://northpole:northpole@db:5432/northpole` and waits until `db` is healthy.
- `db/seed.sql` creates `devices`, `dependencies`, `observations`, and `incidents`, then replaces them with the 13-device demo. Running it again restores case A: every device `up`, 15 dependencies, no incidents.
- Compose mounts that file into the database's init directory, so a new volume loads it once. Re-run with `docker compose exec -T db psql -U northpole -d northpole -f /docker-entrypoint-initdb.d/01-seed.sql`.

## Result

`docker compose up -d db` is running. Counts are 13 devices, 15 dependencies, 13 `up` observations, 0 incidents. Setting `core-r1` to `down` and running the SQL file again put it back to `up`.

Effective state is not stored. The engine still computes it from these rows. `kickoff.md` still says the state is in memory.

## Still open

There is no server code reading `DATABASE_URL`. The Node image still cannot build. This database is local only. It is not on `fabric-merry`.
