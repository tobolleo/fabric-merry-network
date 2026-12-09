# Kontrakt

Dohodnuto 2026-12-09. Mapa ukazuje jen stav budov. `effective` je uložený v `observations` a worker ho posouvá po jednom skoku. Vazby a diagnóza na mapu nejdou. Těchto pravidel se má držet implementace.

Vlastní stav je teď jen `up` nebo `down`. `degraded` a `unknown` se nepoužívají a `POST /api/events` je odmítne. `impacted` zůstává: to je stav dítěte, ne vlastní hlášení.

Frontend kreslí stav budovy. Veřejné čtení (`GET /api/devices`, `GET /api/devices/:id`, `GET /api/topology`, odpověď `POST /api/events`) neobsahuje `observed`, závislosti ani rozdíl mezi `down` a `impacted`. Uložené `impacted` odchází jako `down`. Skutečné `effective` zůstává v `observations` a v admin čtení. Diagnostika ho čte z databáze, ne z mapy.

Admin čtení, které mapa nepoužívá, vrací oba stavy: `GET /api/admin/devices`, `GET /api/admin/devices/:id`, `GET /api/admin/topology`. Přihlášení na něm není.

Kde se to liší od `kickoff.md` sekce 4: kickoff u `observed = down` a požadavku `unknown` pořád nastaví `isRootCause` a štítek „nejisté“. Tady takové zařízení zdroj není.

## Průchod

Diagnostika je oddělený proces. Sledování jí graf nedává. Až se připojí k zařízením a vazby zjistí, přepočte je jednou, shora dolů. Rodič dřív než dítě. Verdikt je výsledek toho průchodu. Smysl rozdělení je v [DOCS.md](../DOCS.md).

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

Tabulka `incidents` má `root_cause` jako povinné existující zařízení. Verdikt „zdroj mimo dohled“ do ní zapsat nejde. Diagnostika ho nepojmenuje zařízením, které není vidět, a vymyšlené `root_cause` se nezapisuje. Suspecti žijí v běhu diagnostiky, ne v té tabulce.

## Mapa

Mapa je staticky vygenerovaná. Každá budova v ní má vlastní identifikátor.

Každé zařízení má právě jednu vazbu na id budovy. Jedna budova patří jednomu zařízení. Vazba je tabulka `device_buildings` (`device_id`, `building_id`), ne sloupec na `devices`. V JSON odpovědi je pole `buildingId`. Než existuje statická mapa, seed dává budově id `bld-<id zařízení>`.

Závislosti zůstávají v tabulce `dependencies`, mezi zařízeními. Sledování je nekreslí. Čára mezi budovami se objeví, až když diagnostika vazbu zjistí a vypíše ji.

`GET /api/devices` vrátí seznam. Každé zařízení nese `buildingId` a stav budovy. `GET /api/devices/:id` vrátí jedno. `GET /api/topology` vrátí zařízení a součet stavů. Vazby v těchto odpovědích nejsou. Frontend podle `buildingId` zařízení posadí na budovu a podle stavu ho vykreslí. `down` a `impacted` kreslí stejně.

Okno budovy ukazuje jen ten stav, okrsek a jméno. Žádné vazby a žádné rozbít.

`GET /api/debug/devices` vrací `id`, `nickname` a `observed`. Bez `effective` a bez vazeb. Lišta Ladění podle `observed` volá `POST /api/events`. Mapa ten endpoint jako kresbu budov nepoužívá.

`POST /api/devices` zařízení přidá, založí vazbu na volnou budovu a nastaví pozorovaný stav `up`. `DELETE /api/devices/:id` smaže zařízení včetně vazby, závislostí a pozorování. `PATCH /api/devices/:id` mění `name`, `nickname`, `type`, `segment` nebo `buildingId`. Id a pozorovaný stav se tudy nemění.

`POST /api/events` s `{ deviceId, observed }` je jediný zápis vlastního stavu. `observed` je jen `up` nebo `down`. Rozbít pošle `down`, opravit `up`. Zapíše se jen řádek toho zařízení a hned jeho `effective`. Ostatní `observed` se nemění. Worker, který zná vazby, pak každou sekundu posune `effective` sousedů o jeden skok podle uloženého stavu rodičů. Skupina drží, když je aspoň jeden rodič `effective = up`. `POST /api/simulator/reset` nastaví všem `observed` i `effective` na `up`.

Veřejná odpověď má `summary` součtů. Nemá vazby, `depth`, `isRootCause` ani incidenty. Admin čtení vazby dál vrací.

`POST /api/diagnosis` spustí diagnostiku. Agent si po jednom zařízení bere rodiče a každý nález je hned v `GET /api/diagnosis`. Až skončí, `suspects` jsou zařízení, která sama hlásí `observed = down`. Rozbitý rodič je nevyřadí, i když worker jejich `effective` přepsal na `impacted`. Zařízení, které jen zhaslo a pořád hlásí `up`, tam nepatří. `observed = up` ho ze `suspects` vyřadí, i když kvůli rodiči zůstane `impacted`. Mapa je označí vykřičníkem.

Nové zařízení se na mapě objeví jen tehdy, když zbývá volná budova. Obsazené id zařízení nebo obsazená budova vrací `409`. Nejvýše 200 zařízení. Dokumentace API je na `GET /api/docs`.

Kde se to liší od `kickoff.md`: kickoff rozmísťuje budovy za běhu přes dagre. Tady jsou pozice dané vygenerovanou mapou a tabulkou `device_buildings`. Kickoff taky nepočítá s editací existujícího zařízení. `PATCH` tady je, protože bez něj nejde změnit vazbu na budovu ani popisek.
