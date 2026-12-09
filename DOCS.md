# NorthPole

Město je síť, kterou někdo sleduje. Smysl není v tom, že mapa už zná schéma. Smysl je v tom, že výpadek se šíří, a teprve oddělená diagnostika zjistí proč.

Pravidla implementace jsou v [docs/CONTRACT.md](docs/CONTRACT.md). Tady je důvod, proč jsou procesy dva. Přesný současný chod, podle kterého se kreslí stránka, je v [Jak to teď chodí](#jak-to-teď-chodí).

## Sledování

Sledování ukazuje stav jednotlivých budov. Nic víc.

Na mapě nejsou čáry, seznam vazeb ani věta, které zařízení je zdroj. Veřejné čtení ty vazby neposílá. Stránka kreslí jen stav budovy: svítí, nebo neodpovídá. Uložené `down` a `impacted` jdou na mapu stejně, jako `down`. Z vzhledu nepoznáš, kdo výpadek způsobil a kdo ho jen schytal.

Rozbít a opravit nejsou na budově. Jsou v liště Ladění. Ta čte jen vlastní hlášení a zapíše ho jednomu zařízení. Worker na serveru vazby zná, stránka ne. Po skocích upravuje `effective` sousedů. Dítě, kterému nezůstal živý rodič, zhasne stejně jako zdroj. Dítě, které má ještě jiného živého rodiče, zůstane. Vlastní hlášení sousedů se tím nepřepisuje.

Okno budovy říká jen ten stav, který má mapa. Žádný zdroj, žádné vazby, žádné rozbít.

Z mapy je vidět, že se něco šíří. Není z ní vidět, kudy, ani které zařízení to způsobilo.

## Diagnostika

Diagnostika je druhý proces. Sledování ji nespouští a její výsledek na mapě předem není.

Začíná bez vazeb na stránce. Připojuje se k zařízením, zjišťuje jejich vazby a ty vazby teprve vypisuje. Z toho, co takhle zjistí, vyplyne zdroj.

Zdroj je zařízení, které samo hlásí `down`. Rozbitý rodič ho nevyřadí. Dítě, které jen zhaslo a pořád hlásí `up`, je následek.

Jeden průchod shora dolů. Ne hledání, které vyráží od spadlého zařízení a tipuje cestu vzhůru.

## Proč jsou oddělené

Kdyby sledování vazby už mělo, zdroj se z nich přečte a diagnostika nemá co dělat. Proto je graf jen u workeru, který mění stavy, a u diagnostiky, která ho teprve skládá na stránku.

## Co z toho má být vidět

Spadne Nová radnice. Nejdřív zhasne jen ona, stejně jako každá jiná budova, která neodpovídá. Pak stejně zhasne kancelář pod ní. Dílna zůstane, protože ji drží Pošta. Pořád není na mapě čára a pořád tam není řečeno, co je zdroj. Kliknutí na budovu řekne jen, jestli odpovídá.

Až diagnostika projde zařízení a vazby vypíše, označí Novou radnici vykřičníkem. Kancelář je následek, dílna běží dál.

Tlačítko Diagnostika pošle `POST /api/diagnosis`. Agent na serveru, s klíčem `GROK_KEY`, si bere vazby po jednom zařízení. Stránka je mezitím čte z `GET /api/diagnosis` a dokresluje. Na konci jsou v `suspects` jen zdroje, na mapě s vykřičníkem.

## Jak to teď chodí

Tohle je stav, podle kterého se kreslí stránka. Starší popis, ve kterém mapa rozlišuje výpadek a zasažení, neplatí.

Jsou tři věci a nesmí se smíchat: mapa, ladění, diagnostika. Graf zná jen worker na serveru a diagnostika. Stránka ho na začátku nemá.

### Mapa

Sledování. Každých 500 ms `GET /api/topology`.

Zařízení nese `id`, `name`, `nickname`, `type`, `segment`, `buildingId` a `effective`. `effective` je stav budovy. Uložené `impacted` přijde jako `down`. V odpovědi není `observed`, nejsou vazby, `depth` ani incidenty.

Budovu posaď podle `buildingId`. `up` svítí. `down` je výpadek. Všechny `down` kresli stejně. Z vzhledu nepoznáš zdroj.

Hlavička počítá jen „up“ a „down“.

Kliknutí otevře okno: typ, přezdívka, id, jeden stav, okrsek. Nic dalšího. Ani po diagnostice tam není „probable source“, seznam vazeb ani Break.

`/api/admin/` nevolej. Je tam skutečné `effective` včetně `impacted` a jsou tam vazby. Mapa by z toho poznala zdroj.

`?data=mock` je starý režim s grafem v prohlížeči. Živá stránka ho nepoužívá. `web/src/engine.js` nad odpovědí API nepouštěj.

### Ladění

Lišta vlevo leží přes město. Otevření ho neposouvá. Jde schovat. Hledání filtruje přezdívku. Spolu s mapou, každých 500 ms, `GET /api/debug/devices`. Vrátí jen `id`, `nickname` a `observed`.

Break je `POST /api/events` s `{ deviceId, observed: "down" }`. Repair je `"up"`. Tlačítko se řídí `observed`, ne tím, jestli budova na mapě zhasla. Zhaslá budova, která pořád hlásí `up`, má Break.

Tahle lišta není stav mapy. Do kresby budov ji nemíchej.

Reset v hlavičce je `POST /api/simulator/reset`. Všem nastaví `up` a smaže diagnostiku i čáry.

### Proč budovy zhasínají postupně

Worker zná vazby. Stránka ne. Po Rozbít zapíše hned jen to jedno zařízení. Pak každou sekundu posune `effective` sousedů o jeden skok a dětem `observed` nepřepíše. Skupina drží, když je aspoň jeden rodič `effective = up`.

New Town Hall (`core-r1`) zhasne hned. Za sekundu stejně zhasne Office Substation. Za další sekundu Square Lamp, Support Cottage a Wish Archive. Post Office drží dílnu, ta zůstane svítit. Na mapě je to pořád jen výpadek.

### Diagnostika

Tlačítko pošle `POST /api/diagnosis` a nedočká se konce. Stránka dál každých 500 ms čte `GET /api/diagnosis`.

Odpověď je `id`, `status` (`idle`, `running`, `done`, `error`), `links`, `suspects` a případně `error`. Vazba v `links` je `id`, `childId`, `parentId`, `redundancyGroup`. Dokresluj je jako čáry. Nové načtení mapy čáry nesmí smazat.

`suspects` jsou id zařízení, která sama hlásí `down`. Rozbitý rodič je nevyřadí. Budova, která jen zhasla a pořád hlásí `up`, v nich není. Oprava (`observed = up`) zařízení ze `suspects` vyřadí. Když zůstane zhaslé kvůli rodiči, vykřičník ani Krampus se nevrátí. Na budovu dej vykřičník. Barva budovy se nemění. Okno budovy o tom pořád mlčí.

Agent běží na serveru. Klíč na stránku nepatří.

Kreslí to `web/src/data.js`, `web/src/main.js` a `web/src/city.js`.
