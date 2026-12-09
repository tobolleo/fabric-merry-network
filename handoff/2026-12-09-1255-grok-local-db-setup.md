# Local database setup in the dev notes

The local section said `npm run dev` and did not say how Postgres is created.

## What changed

- `AGENTS.md` and the Local section of `DEPLOYMENT.md` now say that `npm run dev` runs `docker compose up -d --wait db`.
- They name the database `northpole` on `127.0.0.1:5432`, user and password `northpole`, and that a new volume loads `db/seed.sql` once.
- They include the command that loads the seed again, and that Docker must be running with port 5432 free.

## Result

The notes match `package.json`. Production deploy is unchanged.

## Still open

This is not committed.
