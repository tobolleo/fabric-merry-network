# Observation events

Rozbít and Opravit need one write path for the observed state. The engine is still later.

## What changed

- `POST /api/events` with `{ deviceId, observed, source?, message? }` updates that device's row in `observations`.
- `down` is Rozbít, `up` is Opravit. Allowed values are `up`, `degraded`, `down`, `unknown`.
- The response is the topology. Other devices stay as they were in the database. No effective state and no incidents yet.
- Documented in `openapi.json`, `docs/CONTRACT.md`, and `CLAUDE.md`.

## Result

Locally, breaking `core-r1` left only that device `down`. `sw-office` stayed `up`. Repairing set every device back to `up`. Unknown device is 404, unknown state is 400.

## Still open

Not committed and not on `fabric-merry`. Children do not change when a parent is broken. That waits for the engine.
