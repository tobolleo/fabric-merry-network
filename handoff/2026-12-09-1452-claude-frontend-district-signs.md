Supersedes: 2026-12-09-1446-claude-frontend-layers-labels.md

# Frontend: 3D cedule okrsků

Uživatel chtěl názvy okrsků (Okraj, Jádro, Dílna, Kancelář) jako 3D cedulky na deskách, ne jako plochý nápis. Zbytek předchozího handoffu platí beze změny: pulsy pod budovami, štítky budov v HTML a Santa nad městem.

## Co se změnilo

- `web/map.json`: každý okrsek má `sign` (`x`, `y`, `axis`). Je to střed cedule a osa desky. Místa jsem spočítal skriptem jako bod u přední hrany s největší vůlí od budov a stromků. U Okraje a Jádra je vůle jen asi 0,15 dílku, protože jsou těsné.
- `web/src/city.js`: `drawSign()` kreslí ceduli stejným promítáním jako budovy:
  - dva sloupky, deska a sněhová čepice,
  - nápis velkými písmeny v rovině desky, vždy na straně ke kameře a čitelný zleva doprava,
  - lampička na sloupku v barvě nejhoršího stavu v okrsku (`applyDistricts()` nastaví `data-state`).
- Cedule se řadí do hloubky spolu s budovami, takže je budova vpředu zakryje. Při otočení o 180° tak Okraj stojí za Bránou.
- Odstraněné jsou HTML cedulky okrsků a výpočet „přední hrany“.
- `docs/DESIGN.md` popisuje cedule a pořadí vrstev.

## Výsledek

V headless Chrome jsou cedule vidět a čitelné v pohledu 0° i po otočení, lampičky ukazují stav (Jádro červeně, Kancelář jako zasažená). Regresní scénář prošel bez chyb v konzoli. Hlavní vlákno v klidu bere asi 13 %, stejně jako předtím.

## Co zbývá

- Pod úhlem, kdy je deska natočená hranou ke kameře (jen při volném otáčení myší), je nápis stažený.
- Necommitnuto, stejně jako předchozí handoffy od 14:03.
