# NorthPole

Síť jako vánoční město. Sledování ukáže jen stav budov. Zdroj označí až diagnostika. Porota hodnotí spustitelnost, použitelnost a srozumitelnost.

Smysl celku je v [DOCS.md](DOCS.md): sledování ukazuje jen stav budov, diagnostika je oddělený proces a vazby zjišťuje až ona. Pravidla jsou v [docs/CONTRACT.md](docs/CONTRACT.md). Před sekcí 4 a rozmístěním v `kickoff.md` má přednost ve dvou bodech: zařízení, které hlásí `down` a jeho rodič je mimo dohled (`unknown`), není zdroj, ale je podezřelé; budovy jsou statická mapa s id, ne rozmístění přes dagre. Před změnou enginu, incidentů, mapy nebo vysvětlení si kontrakt přečti a drž se ho.

- Jeden průchod shora dolů. Žádný druhý algoritmus od spadlého zařízení.
- Vlastní stav je teď jen `up` nebo `down`. `degraded` a `unknown` nepřidávej.
- Frontend kreslí stav budovy. Uložené `down` a `impacted` jdou na mapu stejně, jako `down`. Vazby ani incidenty na mapu nepatří. Okno budovy zdroj neříká.
- Povinná závislost (`redundancy_group` null) musí běžet. Ve skupině stačí jeden rodič.
- Zdroj je uzel, který hlásí `down` a jeho skupiny drží.
- Víc `down` dětí za jedním neviditelným rodičem je jedna podezřelá skupina.
- Každé zařízení má právě jeden řádek v `device_buildings`. Jedna budova patří jednomu zařízení.
- `GET /api/devices` a `GET /api/topology` vrací stav budovy, ne `observed` a ne závislosti. `impacted` je v nich `down`. Skutečné `effective` a vazby čte jen `/api/admin/` a diagnostika z databáze.
- `PATCH /api/devices/:id` nemění id ani pozorovaný stav. Dokumentace je na `/api/docs`.
- Pozorovaný stav mění jen `POST /api/events` a jen na `up` nebo `down`. Rozbít a opravit jsou v liště Ladění (`GET /api/debug/devices`: jen `id`, přezdívka, `observed`). Zapíše se jen řádek toho zařízení. Worker pak posouvá `effective` sousedů, jejich `observed` ne.
- Diagnostika je `POST /api/diagnosis`. Agent si bere vazby po jednom zařízení, `GET /api/diagnosis` je postupně vrací. Suspect je zařízení, které samo hlásí `down`. Rozbitý rodič ho nevyřadí. Na mapě má vykřičník.

Aplikace je `server.js` a Postgres (`db/seed.sql`). Frontend je `web/` a server ho servíruje na `/`. Město čte `GET /api/topology`: stav budovy a součet, bez vazeb a bez rozdílu zdroje a následku. Rozbít je v liště Ladění a volá `POST /api/events`, sousedy pak zhasíná worker v `server.js`. Reset je `POST /api/simulator/reset`. `?data=mock` nechá město na `web/mock/topology.json` a `web/src/engine.js`.

## Design

Pravidla jsou v [docs/DESIGN.md](docs/DESIGN.md). Nejdůležitější:

1. Barvy, písmo a rozměry ber jen z `web/tokens.css` a `web/src/theme.js`. Zelenou nepoužívej.
2. Stav nikdy neukazuj jen barvou: vždy symbol a tvar štítku.
3. Teplo ve scéně vychází jen z oken a světýlek. Budovy mají chladné barvy.
4. Rozhraní je anglicky. Piš „probable source“, nikdy „cause confirmed“.
5. Nepřidávej panely. Výjimka je lišta Ladění: ta jen vyvolává výpadek a opravu a mapa z ní stav budov nečte. Štítky nad budovami trvale jen u problémů a výběru.
