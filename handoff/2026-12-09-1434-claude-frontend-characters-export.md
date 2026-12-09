Supersedes: 2026-12-09-1403-claude-frontend-camera-characters.md

# Frontend: postavy z exportu postav a optimalizace animací

Kamera, sníh a úvodní stavba platí tak, jak je popisuje předchozí handoff. Mění se postavy, světla a rozdělení vrstev.

## Rozhodnutí

- Zůstáváme u SVG. Postavy z `northpole-characters-export/` jsou ploché animované SVG kreslené čelem ke kameře. Ve three.js by se musely vykreslovat v HTML vrstvě nad plátnem, takže by přechod nic nezískal.
- Postavy reagují na stav, neběží ve smyčce. Santův seznam vynechán, protože chybí historie výpadků. Průvodce ano.

## Co se změnilo

- `web/characters/` obsahuje osm SVG z exportu (skřítek: stání, chůze, kladivo, oslava; Krampus s řetězem a bez; dárek; Santa se spřežením). Vkládají se jako `<img>`, vnitřní animace i vypnutí pro `prefers-reduced-motion` mají v sobě.
- `web/src/actors.js`: chování postav.
  - Krampus u každého pravděpodobného zdroje. Velikost S, M nebo L podle počtu zasažených (1–2, 3–6, 7+). Při vzniku incidentu jednou dopadne.
  - Hlídka jde od brány po svítících kabelech a zastaví se v půli kabelu k prvnímu zhasnutému zařízení. Když zařízení na cestě zhasne, zastaví se dřív. Pohyb je předem spočítaná WAAPI animace, po otočení kamery se přepočítá.
  - Parta přiběhne od Santovy dílny (0,9 s), buší kladivem, po rozsvícení oslaví (1,5 s) a odejde. Oprava v `main.js` trvá 2,4 s.
  - Dárek padne k zařízení, které přešlo z výpadku do provozu, a leží tam 5 minut.
  - Průvodce při prvním spuštění: skřítek s bublinou u zařízení s největším dopadem (v seedu Nová radnice). Zmizí po prvním kliknutí na budovu. Klíč v localStorage je `northpole-guide-seen`.
- `web/src/city.js`:
  - Řetěz Krampuse po zhasnutých kabelech a okov kolem zasažených budov. Články se třikrát posunou a zastaví.
  - Záblesk při výpadku zdroje (červený) a při rozsvícení (teplý, ve vlně kaskády).
  - Puls světla v kabelech od brány dolů.
  - Teplá dýchající záře budov.
  - Odstraněné staré postavy z geometrie a idle skřítci.
- Vrstvy: v SVG je jen statické město, řetěz, záblesky a štítky. Pulsy, záře a postavy jsou v HTML vrstvě `.overlay` se stejnou maticí jako kamera (`syncOverlay()`).
- Okna a světýlka v SVG už nebliká. Maják pulzuje jen u budovy ve výpadku.
- Santa letí 16 s a pak je 20 s schovaný.
- `server.js`: CSP se posílá jen u HTML. SVG postav mají vlastní `<style>` a načítají se jako obrázky.
- `docs/DESIGN.md` má novou sekci Postavy.

## Výkon

Měřeno v headless Chrome s GPU (Apple M3 Pro), podíl hlavního vlákna:
- Před úpravou: v klidu 31–33 %, při incidentu 42 %.
- Po úpravě: v klidu asi 13 %, při incidentu asi 14 %, s omezeným pohybem 0,1 %. Statické SVG samo stojí 2,5 %, stejně jako prázdná stránka.

Hlavní poznatek: každá trvalá animace uvnitř SVG (blikající okna, pulz majáku u všech budov, posun řetězu, chůze přes rAF) nutí prohlížeč každý snímek překreslit celé město (asi 4 200 prvků). Animace `transform` a `opacity` na HTML prvcích skládá mimo hlavní vlákno.

Zbytek do 13 % tvoří hlavně vnitřní animace kreseb postav (skřítek na hlídce, Santa během letu). SVG v `<img>` animuje na hlavním vlákně.

## Ověřeno

Headless Chrome, produkční režim s CSP, bez chyb v konzoli:
- průvodce,
- hlídka zastavená před zhasnutou Rozvodnou Kancelář,
- Krampus M a S u dvou zdrojů s řetězy,
- parta s kladivem, oslava a dárek po opravě,
- otáčení s postavami,
- případ E: 6 v provozu, 2 výpadky, 5 zasažených, 2 incidenty,
- Reset odstraní Krampusy,
- režim omezeného pohybu bez chyb.

## Co zbývá

- Štítky jsou v SVG pod HTML vrstvou, takže je postava může překrýt.
- Při otáčení se schovají pulsy a záře a ukážou se po dotočení.
- Pulsy jsou nad budovami. Na koncích kabelů se zkracují, ale kabel vedoucí kolem cizí budovy může puls ukázat přes ni.
- `northpole-characters-export/` a `inspo_frontend/` nejsou v gitu.
- Necommitnuto.
