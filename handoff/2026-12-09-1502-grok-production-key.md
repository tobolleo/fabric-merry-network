# GROK_KEY on production

The diagnosis agent reads `GROK_KEY`. The production container did not have it.

## What changed

- `docker-compose.yml` loads `.env` into the app service via `env_file`.
- Copied the local `.env` to `/opt/northpole/.env` with mode `600` and recreated the app container.
- `DEPLOYMENT.md` now copies `.env` in the deploy steps. `.env` stays gitignored and out of the image.

## Result

The app container has a non-empty `GROK_KEY`. https://fabric-merry.onbetterstack.com/api/health returns `{"ok":true}`. The value was not printed.

## Still open

The key is only on that server and in the local `.env`.
