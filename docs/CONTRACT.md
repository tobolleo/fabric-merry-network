# Kontrakt diagnostiky

Dohodnuto 2026-12-09. Engine tohle ještě nepočítá: `server.js` jen vypisuje zařízení a jejich pozorovaný stav. Tohle je pravidlo, kterého se má držet implementace.

Kde se to liší od `kickoff.md` sekce 4: kickoff u `observed = down` a požadavku `unknown` pořád nastaví `isRootCause` a štítek „nejisté“. Tady takové zařízení zdroj není.

## Průchod

Při každé události se celý graf přepočte jednou, shora dolů. Rodič dřív než dítě. Diagnostika je verdikt toho průchodu.

Žádný druhý algoritmus, který by vyrážel od spadlého zařízení. Před průchodem není jasné, který `down` je zdroj a který je jen následek.

Přístup k zařízením není samostatný seznam. Zařízení mimo dosah má `observed = unknown`.

## Závislosti

Každé zařízení je jeden uzel. Závislost vede od dítěte k rodiči.

- `redundancy_group` je `null`: závislost je povinná, rodič musí být dostupný.
- Stejné jméno skupiny u jednoho dítěte: stačí jeden dostupný rodič. V seedu jsou skupiny `core` (`sw-web` na `core-r1` a `core-r2`) a `web` (`eshop` na `web-01` a `web-02`).

Skupina se vyhodnotí z efektivního stavu rodičů:

- `ok`, když je aspoň jeden rodič `up` nebo `degraded`
- `fail`, když jsou všichni rodiče `down` nebo `impacted`
- `unknown` jinak, včetně rodiče, který je sám `unknown`

`unknown` není `down` a dál se jako výpadek nešíří.

## Verdikt

- Nějaká skupina je `fail`. Uzel je `impacted`, ne zdroj. Když sám hlásí `down` nebo `unknown`, je `masked` a druhý incident se neotevře. Vina zůstane na rodiči, který je skutečný zdroj.
- Všechny skupiny jsou `ok` a uzel hlásí `down`. To je pravděpodobný zdroj.
- Nějaká skupina je `unknown`, žádná není `fail` a uzel hlásí `down`. To není zdroj. Je to podezřelé zařízení: první uzel, který je vidět a který je dole, zatímco rodič je mimo dohled.
- Víc takových `down` dětí za stejným neviditelným rodičem tvoří jednu podezřelou skupinu. Ne incident na každé z nich.
- Uzel hlásí `unknown`. Efektivní stav je `unknown`. Samo o sobě to incident nedělá.
- Děti pořád hlásí `up`. Podezření se nedělá. Nevidět rodiče a mít děti nahoře není výpadek.

Text zdroje je „pravděpodobný zdroj“. Věta „příčina potvrzena“ se nepoužívá. U podezřelé skupiny se zdroj nepojmenuje zařízením, které není vidět. Řekne se, že zdroj je mimo dohled, a vyjmenují se podezřelá zařízení.

## Co z toho musí vyjít

- `core-r1` je `down` a `fw-01` je `up`. Zdroj je `core-r1`. Kancelář pod `sw-office` je `impacted`. Dílna zůstane, protože skupina `core` drží přes `core-r2`. Incident je jeden.
- `fw-01` je `unknown`, `core-r1` i `core-r2` jsou `down`. Zdroj je mimo dohled. Jedna podezřelá skupina, oba routery. Ne dva jisté zdroje.
- `fw-01` je `unknown` a ostatní jsou `up`. `fw-01` zůstane `unknown`, oba core routery `up`, nic není `impacted` a žádné podezření nevznikne.

## Uložení

Tabulka `incidents` má `root_cause` jako povinné existující zařízení. Verdikt „zdroj mimo dohled“ do ní dnes zapsat nejde. Až se diagnostika bude implementovat, podezřelá skupina nesmí dostat vymyšlené zařízení jako `root_cause`.
