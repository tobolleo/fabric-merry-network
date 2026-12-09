# Production matches the localhost tree

The public server was still `e4a6db6`. Localhost was already serving `cdac39e`.

## What changed

- Copied commit `cdac39e` to `/opt/northpole`, including `.grok/config.toml`, and ran `docker compose up -d --build`.
- No database change.

## Result

https://fabric-merry.onbetterstack.com/api/health returns `{"ok":true}`. The homepage hint is the same sentence as http://127.0.0.1:8000/: „Klikni na budovu. Výpadek a opravu vyvoláš v ladění.“ The HTML checksums differ because the local dev server injects the live-reload script and production does not. `app` and `db` are healthy.

## Still open

Nothing from this deploy is waiting on a schema change.
