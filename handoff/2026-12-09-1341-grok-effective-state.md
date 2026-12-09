# Public effective state, admin sees both

The map must not paint a child as up just because its own report is still up.

## What changed

- `GET /api/devices`, `GET /api/devices/:id`, `GET /api/topology`, and the `POST /api/events` response return `effective` and omit `observed`.
- `effective` is computed on read. `down` is a device that reports down while its parents still hold. `impacted` is a child with no live parent left. The value is not stored in `observations`.
- Admin reads return both: `GET /api/admin/devices`, `GET /api/admin/devices/:id`, `GET /api/admin/topology`. No login. The map does not use them.
- `docs/CONTRACT.md`, `CLAUDE.md`, and `openapi.json` match this.

## Result

Breaking `core-r1` makes its public `effective` `down`. The office (`sw-office`, `ap-office`, `pc-support`, `nas-backup`) is `impacted`. The workshop stays `up` through `core-r2`. Admin shows `sw-office` as `observed: up` and `effective: impacted`. `core-r1` was set back to `up`.

## Still open

Not committed and not on `fabric-merry`. Incidents are still not stored.
