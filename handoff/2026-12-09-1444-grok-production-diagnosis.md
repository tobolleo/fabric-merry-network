# Production deploy of the diagnosis agent

`fabric-merry` was still the previous image, without `diagnosis.js`.

## What changed

- Copied commit `e4a6db6` to `/opt/northpole`, including `.grok/config.toml`, and ran `docker compose up -d --build`.
- No database change. `observations.effective` from the previous deploy is still there.

## Result

https://fabric-merry.onbetterstack.com/ is the NorthPole page. `/api/health` returns `{"ok":true}`. `GET /api/diagnosis` returns 200 with `id`, `status`, `links`, `suspects`, and `error`. The app container has `/app/diagnosis.js`. `app` and `db` are healthy.

## Still open

Nothing in this deploy is waiting on a schema change.
