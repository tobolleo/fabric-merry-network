# City reads the live API

The map should paint the server's effective state, and Rozbít should write one observation.

## What changed

- `web/src/data.js` loads `GET /api/topology` by default. `?data=mock` keeps `web/mock/topology.json`.
- Rozbít and Opravit call `POST /api/events`. Reset calls `POST /api/simulator/reset`. The city polls every 2 s.
- `web/src/main.js` uses the payload when it already has `summary`. It does not run `web/src/engine.js` on the public response, because that response has no `observed`.
- The public topology adds `depth`, `isRootCause`, `blamedRoots`, `masked`, `summary`, and `incidents`. Those are computed on read. `docs/CONTRACT.md` and `CLAUDE.md` say so.

## Result

On `http://127.0.0.1:8000/` the header says Živě and 13 buildings are up. The detail of Nová radnice has no observed row. Rozbít sets it to down: 8 up, 1 výpadek, 4 zasažená, banner „Pravděpodobný zdroj Nová radnice“. Reset returns 13 up. `core-r1` is `observed: up` again.

## Still open

Not committed and not on `fabric-merry`. Mock mode was not clicked through.
