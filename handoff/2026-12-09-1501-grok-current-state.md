# Current behavior for the frontend

The colleague needs one place that matches the running page. Older notes that paint `down` and `impacted` differently, or that put Rozbít on the building, are out of date.

## What changed

- `DOCS.md` section „Jak to teď chodí“ is the current behavior: map, Ladění, the one-hop worker, and diagnosis.
- `CLAUDE.md` no longer says the outage immediately marks a source and opens an incident.
- `docs/CONTRACT.md` no longer says diagnosis is still to be built. Suspects stay on the diagnosis run, not in `incidents`.

## Result

Follow that DOCS section. The map polls `GET /api/topology` and paints stored `impacted` as `down`. The building popup is only that state. Break and repair are `GET /api/debug/devices` plus `POST /api/events`. Cables and `!` come only from `GET /api/diagnosis`. Do not call `/api/admin/` from the page.

## Still open

Nothing in this writeup is waiting on a code change.
