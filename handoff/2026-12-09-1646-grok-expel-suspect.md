# Oprava sundá Krampuse, i když budova zůstane zhaslá

Po Expelu u zařízení, které spadlo kvůli rodiči, se Krampus vracel. Veřejná mapa skládá `impacted` do `down`, takže stránka pořád viděla tmavou budovu a staré id v `suspects`.

## Co se změnilo

- `POST /api/events` s `observed = up` zavolá `releaseSuspect` v `diagnosis.js` a to id ze `suspects` zmizí.
- Nové rozbití ho tam samo nepřidá. Další běh diagnostiky ho vezme znovu, jen když zařízení samo hlásí `down`.
- `DOCS.md` a `docs/CONTRACT.md` to říkají. Pravidlo, že suspect je každé zařízení s `observed = down`, je v `2026-12-09-1634-grok-all-sources.md`.

## Výsledek

Opravené zařízení v řetězu už není suspect. Když ho rodič drží zhaslé, vykřičník ani Krampus se nemají vrátit. Ostatní, která sama hlásí `down`, zůstanou.

## Ještě otevřené

Není na `fabric-merry`. Klik na Expel v prohlížeči po téhle úpravě jsem znovu neprošel.
