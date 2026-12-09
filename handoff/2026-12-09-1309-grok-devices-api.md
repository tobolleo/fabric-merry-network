# Device REST API

The frontend needs devices, the building each one sits on, and the dependencies between them.

## What changed

- Added `device_buildings` (`device_id`, `building_id`). One device, one building, and the building id is unique. Seed rows use `bld-<device id>` until the static map exists.
- `GET /api/devices`, `GET /api/devices/:id`, `POST /api/devices`, `PATCH /api/devices/:id`, `DELETE /api/devices/:id`.
- `GET /api/topology` returns the same devices plus the flat dependency list.
- Swagger UI is at `/api/docs`. The spec is `openapi.json`.
- `docs/CONTRACT.md` now matches this. `PATCH` is the kickoff exception: editing an existing device was out of scope, and it is here so the building binding and labels can change. `PATCH` does not change id or observed state.
- Dockerfile copies `api.js` and `openapi.json`. `swagger-ui-dist` is a production dependency.

## Result

Against local Postgres the list returns 13 devices, each with a building id and observed `up`. Create, duplicate id, duplicate building, bad type, patch, and delete were checked. `/api/docs` serves Swagger UI. The temporary `pc-elf` row was removed. This is not committed and not on `fabric-merry`.

## Still open

The mounted `db/seed.sql` inside the running `db` container stays on the old inode. Reload with `docker compose exec -T db psql -U northpole -d northpole -f - < db/seed.sql`. The engine still does not compute effective state. There is no static map yet, and no API to add or delete dependencies.
