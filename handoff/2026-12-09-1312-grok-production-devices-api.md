# Production deploy of the device API

The public server was still the previous Node image, without `device_buildings`.

## What changed

- Copied commit `7803d0d` to `/opt/northpole` and ran `docker compose up -d --build`.
- Reloaded `db/seed.sql` through psql stdin before the rebuild, so the new `device_buildings` rows exist. That replaced the demo data with the seed again: 13 devices, all `up`.

## Result

https://fabric-merry.onbetterstack.com/api/health returns `{"ok":true}`. `/api/devices` returns 13 devices with building ids such as `bld-ap-office`. `/api/docs` returns 200. The homepage lists 13 devices. `app` and `db` are healthy.

## Still open

The engine still does not compute effective state. Building ids are the seed placeholders `bld-<device id>`.
