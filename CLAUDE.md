# NorthPole

Síť jako vánoční město. Po výpadku se označí pravděpodobný zdroj a vznikne jeden incident. Porota hodnotí spustitelnost, použitelnost a srozumitelnost.

Smysl celku je v [DOCS.md](DOCS.md): sledování ukazuje jen stav budov, diagnostika je oddělený proces a vazby zjišťuje až ona. Pravidla jsou v [docs/CONTRACT.md](docs/CONTRACT.md). Před sekcí 4 a rozmístěním v `kickoff.md` má přednost ve dvou bodech: zařízení, které hlásí `down` a jeho rodič je mimo dohled (`unknown`), není zdroj, ale je podezřelé; budovy jsou statická mapa s id, ne rozmístění přes dagre. Před změnou enginu, incidentů, mapy nebo vysvětlení si kontrakt přečti a drž se ho.

- Jeden průchod shora dolů. Žádný druhý algoritmus od spadlého zařízení.
- Vlastní stav je teď jen `up` nebo `down`. `degraded` a `unknown` nepřidávej.
- Frontend kreslí uložený `effective` (`up`, `down`, `impacted`). Vazby ani incidenty na mapu nepatří.
- Povinná závislost (`redundancy_group` null) musí běžet. Ve skupině stačí jeden rodič.
- Zdroj je uzel, který hlásí `down` a jeho skupiny drží.
- Víc `down` dětí za jedním neviditelným rodičem je jedna podezřelá skupina.
- Každé zařízení má právě jeden řádek v `device_buildings`. Jedna budova patří jednomu zařízení.
- `GET /api/devices` a `GET /api/topology` vrací `effective`, ne `observed` a ne závislosti. Oba stavy a vazby čte jen `/api/admin/`.
- `PATCH /api/devices/:id` nemění id ani pozorovaný stav. Dokumentace je na `/api/docs`.
- Pozorovaný stav mění jen `POST /api/events` a jen na `up` nebo `down`. Rozbít je `down`. Zapíše se jen řádek toho zařízení. Worker pak posouvá `effective` sousedů, jejich `observed` ne.
- Diagnostika je `POST /api/diagnosis`. Agent si bere vazby po jednom zařízení, `GET /api/diagnosis` je postupně vrací. Suspect je jen `down`, jehož rodiče drží. Na mapě má vykřičník.

Aplikace je `server.js` a Postgres (`db/seed.sql`). Frontend je `web/` a server ho servíruje na `/`. Město čte `GET /api/topology`: jen uložený `effective` a součet, bez vazeb. Rozbít volá `POST /api/events`, sousedy pak zhasíná worker v `server.js`. Reset je `POST /api/simulator/reset`. `?data=mock` nechá město na `web/mock/topology.json` a `web/src/engine.js`.

## Design

Pravidla jsou v [docs/DESIGN.md](docs/DESIGN.md). Nejdůležitější:

1. Barvy, písmo a rozměry ber jen z `web/tokens.css` a `web/src/theme.js`. Zelenou nepoužívej.
2. Stav nikdy neukazuj jen barvou: vždy symbol a tvar štítku.
3. Teplo ve scéně vychází jen z oken a světýlek. Budovy mají chladné barvy.
4. Piš „pravděpodobný zdroj“, nikdy „příčina potvrzena“.
5. Nepřidávej panely. Štítky nad budovami trvale jen u problémů a výběru.
