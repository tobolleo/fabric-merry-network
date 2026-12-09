# Map shows building state, worker spreads effective

The city must not see the graph. A break changes one device, and neighbors change later.

## What changed

- Public `GET /api/devices`, `GET /api/devices/:id`, `GET /api/topology`, and the `POST /api/events` response return `effective` and `summary` only. No dependencies, no incidents, no `observed`.
- `observations.effective` is stored (`up`, `down`, `impacted`). `POST /api/events` updates that one row and its own `effective` immediately.
- `server.js` runs a worker every second. One tick moves `effective` a single hop, using the parent values already stored. It does not change `observed`. A redundancy group stays up when any parent is still `up`.
- `POST /api/simulator/reset` sets both `observed` and `effective` to `up`.
- The city draws no cables and does not name a source. Admin reads still include dependencies and `observed`.

## Result

Breaking Nová radnice on `http://127.0.0.1:8000/` goes 1 výpadek, then Rozvodna Kancelář zasažena, then the three office buildings. Dílna stays up. The header never says pravděpodobný zdroj. Reset returns 13 v provozu. `sw-office` stays `observed: up` while its `effective` is `impacted`.

## Still open

Diagnosis that attaches to devices and draws the links. Not committed and not on `fabric-merry`.
