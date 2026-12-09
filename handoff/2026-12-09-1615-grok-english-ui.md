# The app is in English

The page, the names on the map, and the errors the page can show were Czech.

## What changed

- Controls in `web/index.html`, `web/src/main.js`, `web/src/theme.js`, `web/src/actors.js`: Diagnose, Debug, Break, Repair, Expel, Live, Legend, District.
- Building names in `db/seed.sql` and `web/mock/topology.json`. District signs in `web/map.json`. Building types in `web/buildings.spec.json`.
- Errors in `api.js`, `diagnosis.js`, and `web/src/data.js`.
- The wording rule in `CLAUDE.md` and `docs/DESIGN.md` now says the interface is English, and “probable source”, never “cause confirmed”.

## Result

On `http://127.0.0.1:8000/` the header is “23 up”, “Live”, “Diagnose”. Search for `square` shows Square Lamp and Break. The North Star popup says Star Tower, Up, District Edge. The signs read EDGE, CORE, WORKSHOP, OFFICE, SQUARE, SUBURB, DEPOT. No Czech letters in that text.

The local database was reseeded, so observations and incidents there are gone and every device is up. Production still has the Czech names until it is reseeded.

## Still open

Not on `fabric-merry`. Production names stay Czech until that database is reseeded.
