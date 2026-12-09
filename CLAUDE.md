# NorthPole

Síť jako vánoční město. Po výpadku se označí pravděpodobný zdroj a vznikne jeden incident. Porota hodnotí spustitelnost, použitelnost a srozumitelnost.

Diagnostiku určuje [docs/CONTRACT.md](docs/CONTRACT.md). Ten soubor má v jednom bodě přednost před sekcí 4 v `kickoff.md`: zařízení, které hlásí `down` a jeho rodič je mimo dohled (`unknown`), není zdroj. Je podezřelé. Před změnou enginu, incidentů nebo vysvětlení si kontrakt přečti a drž se ho.

- Jeden průchod shora dolů. Žádný druhý algoritmus od spadlého zařízení.
- Mimo dosah znamená `observed = unknown`. Samostatný seznam přístupu nepřidávej.
- `unknown` se nešíří jako výpadek. Děti, které hlásí `up`, podezření nedělají.
- Povinná závislost (`redundancy_group` null) musí běžet. Ve skupině stačí jeden rodič.
- Zdroj je uzel, který hlásí `down` a jeho skupiny drží.
- Víc `down` dětí za jedním neviditelným rodičem je jedna podezřelá skupina.

Aplikace je `server.js` a Postgres (`db/seed.sql`). Engine diagnostiku zatím nepočítá.
