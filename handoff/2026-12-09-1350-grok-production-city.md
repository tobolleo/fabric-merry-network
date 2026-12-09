# Production deploy of the city frontend

The public server was still the device list. The city UI and the current API are now what `fabric-merry` serves.

## What changed

- Copied the working tree to `/opt/northpole` and ran `docker compose up -d --build`.
- The image includes `web/` (commit `2c00828`) and the uncommitted API in `api.js`, `openapi.json`, `CLAUDE.md`, and `docs/CONTRACT.md`.
- Did not reload `db/seed.sql`. The schema is unchanged, so the 13 devices and their building ids stayed.

## Result

https://fabric-merry.onbetterstack.com/ is the NorthPole page and `/app.css` returns 200. `/api/health` returns `{"ok":true}`. `/api/topology` returns 13 devices and 15 dependencies. `ap-office` has `buildingId` `bld-ap-office` and `effective` `up`. `app` and `db` are healthy.

## Still open

The API changes on the server are not committed. The engine result is the `effective` field; this response did not include `observed` on the device.
