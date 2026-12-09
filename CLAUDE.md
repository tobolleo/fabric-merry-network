# NorthPole

Síť jako vánoční město. Po výpadku se označí pravděpodobný zdroj a vznikne jeden incident. Porota hodnotí spustitelnost, použitelnost a srozumitelnost.

Diagnostiku a mapu určuje [docs/CONTRACT.md](docs/CONTRACT.md). Před sekcí 4 a rozmístěním v `kickoff.md` má přednost ve dvou bodech: zařízení, které hlásí `down` a jeho rodič je mimo dohled (`unknown`), není zdroj, ale je podezřelé; budovy jsou statická mapa s id, ne rozmístění přes dagre. Před změnou enginu, incidentů, mapy nebo vysvětlení si kontrakt přečti a drž se ho.

- Jeden průchod shora dolů. Žádný druhý algoritmus od spadlého zařízení.
- Mimo dosah znamená `observed = unknown`. Samostatný seznam přístupu nepřidávej.
- `unknown` se nešíří jako výpadek. Děti, které hlásí `up`, podezření nedělají.
- Povinná závislost (`redundancy_group` null) musí běžet. Ve skupině stačí jeden rodič.
- Zdroj je uzel, který hlásí `down` a jeho skupiny drží.
- Víc `down` dětí za jedním neviditelným rodičem je jedna podezřelá skupina.
- Každé zařízení má právě jeden řádek v `device_buildings`. Jedna budova patří jednomu zařízení.
- `GET /api/devices` a `GET /api/topology` vrací zařízení, `buildingId`, stav i závislosti. Frontend je na statickou mapu jen promítne.
- `PATCH /api/devices/:id` nemění id ani pozorovaný stav. Dokumentace je na `/api/docs`.

Aplikace je `server.js` a Postgres (`db/seed.sql`). Engine diagnostiku na serveru zatím nepočítá. Frontend je `web/` bez build kroku a server ho servíruje na `/`. Výchozí jsou mock data (`web/mock/topology.json`), `?data=api` čte `GET /api/topology`. Efektivní stavy a incidenty zatím počítá `web/src/engine.js` v prohlížeči.

## Design

Pravidla jsou v [docs/DESIGN.md](docs/DESIGN.md). Nejdůležitější:

1. Barvy, písmo a rozměry ber jen z `web/tokens.css` a `web/src/theme.js`. Zelenou nepoužívej.
2. Stav nikdy neukazuj jen barvou: vždy symbol a tvar štítku.
3. Teplo ve scéně vychází jen z oken a světýlek. Budovy mají chladné barvy.
4. Piš „pravděpodobný zdroj“, nikdy „příčina potvrzena“.
5. Nepřidávej panely. Štítky nad budovami trvale jen u problémů a výběru.
