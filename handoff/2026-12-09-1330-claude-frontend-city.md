# Frontend: město nad mock daty

Návrh „Polární noc“ z Claude Design (`inspo_frontend/`) převedený na frontend aplikace. Data zatím jdou z mocku. Mock má stejný tvar jako `GET /api/topology`, takže přepnutí na API je jen parametr v URL.

## Co se změnilo

- `web/` je frontend bez build kroku: čisté HTML, CSS a ES moduly. `server.js` ho servíruje na `/` místo dřívějšího seznamu zařízení. API pod `/api/` je beze změny.
- Město je izometrické SVG, stejná technika jako v prototypu. `web/src/city.js` promítá kvádry, hranoly a kužely z `web/buildings.spec.json` a budovy staví podle statické mapy `web/map.json`. Ta má okrsky, budovy s id `bld-<id zařízení>` (stejně jako `device_buildings` v seedu) a trasy kabelů. Zařízení se posadí na budovu podle `buildingId`. Zařízení bez budovy v mapě se nevykreslí.
- Pro three.js jsem se nerozhodl záměrně: prototyp je 2D kresba, takhle vypadá stejně a nepřibude build ani bundler.
- `web/src/engine.js` je `evaluate()` podle `docs/CONTRACT.md`: jeden průchod shora dolů, skupiny redundance, maskování, podezřelá skupina za neviditelným rodičem. Je to čistá funkce bez závislostí, takže ji půjde importovat i ze serveru. Ověřil jsem ji na případech A, B, C, C2, D, D2, E, M, S, H, H2 z kickoffu a na případu „zdroj mimo dohled“ z kontraktu. Testy v repu nejsou, ověření byl jednorázový skript.
- `web/src/data.js` je zdroj dat. Výchozí je mock (`web/mock/topology.json`, 13 zařízení a 15 závislostí ze seedu), Rozbít a Opravit mění jen stav v prohlížeči. `?data=api` čte `GET /api/topology` každé 2 s. Akce pak volají `POST /api/events` a `POST /api/simulator/reset`, které na serveru zatím nejsou, takže v režimu API skončí chybovou hláškou.
- `web/src/main.js` obsahuje panely: hlavičku s počty a incidenty, banner incidentu (Pozorováno a Odvozeno, co přežilo díky redundanci), detail zařízení s jednou akcí, legendu a nápovědu. Texty a styly jsou podle prototypu.
- Kaskáda zhasínání: při změně se nic nepřestavuje, CSS přepne průhlednost předkreslených variant budovy se zpožděním `depth × 150 ms`. Funguje i `prefers-reduced-motion`.
- `web/tokens.css`, `web/buildings.spec.json` a `web/assets/favicon.svg` jsou kopie z exportu. `web/src/theme.js` je JS podoba `theme.ts`.
- `docs/DESIGN.md` je z exportu s upravenými cestami. `CLAUDE.md` má sekci Design a odstavec o frontendu.
- `Dockerfile` kopíruje `web/`. `npm run dev` hlídá i `web/`, takže uložení frontendového souboru obnoví stránku.

## Výsledek

V headless Chrome na 1440×900 se načte 13 budov. Rozbití Nové radnice zhasne Kancelář, Dílna svítí dál přes Poštu a vznikne jeden incident se 4 zasaženými. Rozbití Skladu dárků přidá druhý incident. Reset vrátí 13 v provozu. Při `fw-01` unknown a výpadku obou routerů banner ukáže „Zdroj mimo dohled“ a obě podezřelá zařízení, bez jmenování Brány. V konzoli prohlížeče nebyly chyby.

## Co zbývá

- Na serveru chybí engine, `POST /api/events` a `POST /api/simulator/reset`. Až budou, frontend v režimu API funguje celý. Pokud server začne vracet efektivní stavy sám, `main.js` může přestat volat `evaluate()` v prohlížeči.
- Postavy (Santa, skřítci, Krampus), úvodní stavba města, nastavení (přidat a smazat zařízení) a otáčení kamery nejsou.
- Mock neumí nastavit `degraded` ani `unknown` z UI, jen Rozbít a Opravit.
- `inspo_frontend/` není v gitu. Rozhodněte, jestli ho commitnout jako referenci (4 MB, hlavně PNG).
- Není commitnuto a není nasazeno na `fabric-merry`.
