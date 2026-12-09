# Ladění leží přes město

Otevření lišty posouvalo kresbu. `#city` a `.ground` dostaly `left: 296px` a banner `left: 312px`, takže mapa skočila.

## Co se změnilo

- `web/app.css`: ty dva posuny jsou pryč. `.debug-dock` má `z-index: 3` a kreslí se přes město i banner.
- `docs/DESIGN.md` a `DOCS.md` říkají, že otevření město neodsouvá.

V `handoff/2026-12-09-1510-claude-frontend-monitoring-diagnosis.md` ještě stojí, že se město kreslí vedle lišty. Platí tenhle soubor.

## Výsledek

Na `http://127.0.0.1:8000/` v okně 1400×900 zůstalo `#city` na `left: 0` a šířce 1400 px před otevřením, po otevření i po zavření. Lišta narostla přes mapu, klik doprostřed panelu trefil `#debug`.

## Ještě otevřené

Není na `fabric-merry`.
