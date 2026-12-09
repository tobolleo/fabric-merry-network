# Production deploy of the current city

The public server was still `cdac39e`. Localhost had the camera, characters, and the uncommitted page edits.

## What changed

- Copied the working tree to `/opt/northpole`, then copied `.grok/config.toml` and `.env`, and ran `docker compose up -d --build`.
- No database change. `GROK_KEY` stays in the app container.

## Result

https://fabric-merry.onbetterstack.com/api/health returns `{"ok":true}`. The homepage element ids match http://127.0.0.1:8000/, including the camera controls and the debug search. `app` and `db` are healthy.

## Still open

The deployed page edits in the working tree are not all committed.
