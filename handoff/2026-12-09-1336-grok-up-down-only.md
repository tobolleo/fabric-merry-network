# Only up and down for now

Degraded and unknown are not in the current demo. The map will draw the computed state.

## What changed

- `POST /api/events` accepts only `up` and `down`. `degraded` and `unknown` return 400.
- `docs/CONTRACT.md` and `CLAUDE.md` say the frontend draws `effective`: `up`, `down` for the source, `impacted` for a child. The device's own state is not what the map paints.
- Until the engine exists, the API still returns `observed`, because `effective` is not computed yet.

## Result

`degraded` on `core-r1` returned 400. `down` returned 200 and `sw-office` stayed `up`. `core-r1` was set back to `up`.

## Still open

Not committed and not on `fabric-merry`. The response field is still `observed`.
