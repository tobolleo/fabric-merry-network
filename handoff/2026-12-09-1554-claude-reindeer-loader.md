# Načítací obrazovka se soby

Uživatel chtěl vtipnou animaci při načtení se Santou a vybral variantu „načítací lišta se soby“.

## Co se změnilo

- `web/src/loader.js` (nový): opona přes celou stránku s logem.
  - Dva cválající sobi (`web/characters/reindeer.svg` z exportu postav) běží po liště a táhnou ji za opratě. Pod ní se po 0,95 s střídají hlášky („Zapřaháme soby…“, „Santa hledá brýle…“, „Krampus je zamčený ve sklepě…“).
  - Lišta ukazuje skutečný postup a nikdy necouvne: 10 % start, 35 % mapa a geometrie, 70 % první data z API, 90 % kresby postav načtené dopředu (strop 2,5 s), 100 % písmo (strop 1,5 s).
  - Poprvé za sezení (`sessionStorage`, klíč `northpole-loaded`) trvá aspoň 2,6 s, aby nepřeblikla. Při dalším načtení aspoň 0,7 s.
  - Odhalení: sobi odcválají, Santa se saněmi (`santa-flight.svg`) vyletí zespodu a opona se sněhovým okrajem se zvedne. Po 0,35 s volá `onReveal`.
  - Klik nebo Esc zkrátí čekání. Při omezeném pohybu se opona nezobrazí.
- `web/src/main.js` hlásí kroky načítání a předem načte kresby postav.
- `web/src/city.js`:
  - `holdIntro` a `start()`: město se postaví, až se opona zvedne.
  - Úvodní stavba trvá dohromady nejvýš asi 3,8 s. Krok je `min(420 ms, 3800 / počet budov)`, s 23 budovami by jinak trvala skoro 10 s.
- `web/index.html`: značky loaderu. `web/app.css`: styly a animace opony a Santy (jen `transform`).
- `docs/DESIGN.md`: odstavec o načítání.

## Výsledek

Headless Chrome se simulovaným API, snímky v čase:
- v 0,7 s lišta na 17 %,
- v 1,7 s na 52 %, sobi stojí na liště s opratěmi,
- ve 3,4 s hotovo, Santa proletí a opona se zvedá,
- v 5,5 s je postaveno 11 budov, v 9 s všech 23.

Regresní scénář (sbalená lišta Ladění, hledání, rozbití, diagnostika, Vyhnat), mock a omezený pohyb (bez opony, 23 budov hned) prošly bez chyb v konzoli.

## Co zbývá

- Necommitnuto. `9c0ddbf` (větší město, seed, Vyhnat) taky ještě není pushnutý.
