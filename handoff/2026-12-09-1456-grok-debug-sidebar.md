# Map hides the source

The monitoring view was still showing which building caused the outage, because stored `down` and `impacted` were painted differently and Rozbít lived on the building.

## What changed

- Public reads (`GET /api/topology`, `GET /api/devices`, `GET /api/devices/:id`, the `POST /api/events` body) turn stored `impacted` into `down`. The page, the counts, and the building popup cannot tell a source from a consequence.
- Stored `effective` is unchanged. The worker and the diagnosis agent still read it from the database. Admin reads still return the real split.
- The building popup shows the building, that one state, and the district. No links, no source, no Rozbít.
- `GET /api/debug/devices` returns `id`, `nickname`, and `observed` only. The Ladění sidebar uses it to break and repair through `POST /api/events`.

## Result

With Nová radnice broken, the public summary was 8 up and 5 down, and no public device was `impacted`. Admin still had `core-r1` as `down` and the four office buildings as `impacted`. The debug list showed Opravit only on Nová radnice. On the page both Nová radnice and Rozvodna Kancelář said Výpadek, with only Zavřít. Repairing Nová radnice lit that building and left the office dark, still as výpadek. Reset returned 13 up.

## Still open

Not deployed to `fabric-merry`.
