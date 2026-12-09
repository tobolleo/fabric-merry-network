# Frontend: sloučeno s grok 1501 a 1508, kabely bez přestavby budov

Kolega pushnul popis současného chodu (`DOCS.md`, „Jak to teď chodí“) a opravu blikání: nová vazba z diagnostiky už nepřestavuje město (`0dce134`). Moje necommitnuté změny jsem na to napojil.

## Co se změnilo

- `main` jsem posunul na `origin/main` (`0dce134`, jen fast-forward) a vrátil svoje změny ze stashe. Jediný konflikt byl ve `web/src/city.js`, protože kolegova oprava sedí na staré struktuře souboru.
- Záměr opravy jsem převzal do své verze:
  - kabely obstarává `syncCables()`, každý kabel i jeho puls vytváří `makeCable()`,
  - při přestavbě scény (otočení, změna zařízení) se nakreslí všechny,
  - nová vazba z diagnostiky jen přidá svůj kabel a natáhne ho, zaniklé se odeberou, budovy zůstanou v DOM,
  - podpis pro přestavbu v `update()` je jen ze zařízení, ne z vazeb.
- Pravidla z `DOCS.md` jsem porovnal s designem a sedí:
  - detail budovy bez zdroje,
  - kabely a vykřičník jen z `GET /api/diagnosis`, barva budovy se u podezřelého nemění,
  - Ladění se řídí `observed` a do kresby budov se nemíchá,
  - nad API se nespouští `engine.js`,
  - `/api/admin/` se nevolá.

## Výsledek

Simulované API v headless Chrome (bez Dockeru):
- Během diagnostiky zůstala budova Sklad dárků stejným uzlem a žádná budova nebyla odebrána. Na konci je 15 kabelů i pulsů, vykřičník a Krampus u Nové radnice.
- Po otočení zůstává 15 kabelů, Reset je smaže.
- Celý živý scénář (šíření, diagnostika, oprava s partou a dárkem, Reset) a mock prošly bez chyb v konzoli.

## Co zbývá

- Vyzkoušet se skutečným backendem: Docker Desktop, pak `npm run dev`, případně znovu načíst `db/seed.sql`, a pro diagnostiku `GROK_KEY` v `.env`.
- `git stash list` má dvě zálohy z obou slučování. Po commitu se dají zahodit.
- Necommitnuto.
