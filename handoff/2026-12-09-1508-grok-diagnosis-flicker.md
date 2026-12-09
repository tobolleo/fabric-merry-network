# Diagnosis no longer rebuilds the city

Each new cable from diagnosis rebuilt the whole SVG, so every building faded back in.

## What changed

- `web/src/city.js` keeps the buildings in place. A new or removed diagnosis link only adds or removes that cable.

## Result

A pinned building stayed in the DOM, at full opacity, while one cable appeared, a second cable and the suspect mark appeared, and then the cables were cleared. The building count stayed 13.

## Still open

Not deployed to `fabric-merry`.
