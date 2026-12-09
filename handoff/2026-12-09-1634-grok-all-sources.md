# Diagnostika najde každé rozbité zařízení

Rozbitý rodič přepsal dítěti `effective` na `impacted`. Diagnostika četla jen `effective = down`, takže z pěti rozbití označila jedno.

## Co se změnilo

- `diagnosis.js`: suspect je zařízení, které samo hlásí `observed = down`. Rozbitý rodič ho nevyřadí. Agent v seznamu i v `inspect_device` dostane `observed`.
- Worker a mapa jsou stejné. Budova, která jen zhasla a pořád hlásí `up`, zdroj není.
- `DOCS.md`, `docs/CONTRACT.md` a `CLAUDE.md` říkají tohle pravidlo.

## Výsledek

Rozbité `fw-01`, `core-r1`, `sw-office`, `sw-branch` a `ap-branch`. Čtyři z nich mají `effective = impacted`. Diagnostika vrátila právě těchto pět. `core-r2` a `pc-elf` hlásí `up` a označené nejsou. Na mapě je pět vykřičníků a pět Krampusů.

## Ještě otevřené

Není v gitu a není na `fabric-merry`.
