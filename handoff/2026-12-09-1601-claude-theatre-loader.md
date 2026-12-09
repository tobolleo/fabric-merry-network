Supersedes: 2026-12-09-1554-claude-reindeer-loader.md

# Načítání jako vánoční divadlo

První verze (sobi táhnou lištu) se uživateli nelíbila:
- sobi jeli moc rychle,
- Santa tam nebyl,
- nebylo to vtipné,
- chyběla opona.

Načítání je proto předělané na divadelní představení.

## Co se změnilo

- `web/index.html`, `web/app.css`, `web/src/loader.js`: přes celou stránku je zavřená sametová opona.
  - Opona má dvě poloviny se záhyby a jantarovým lemem se třásněmi, nahoře draperie s obloučky a střapci.
  - Před oponou stojí Santa (`web/characters/santa.svg`) v kuželu reflektoru, mává a v komiksové bublině mění hlášky po 1,4 s:
    - „Moment, sobi ještě nesnídali…“
    - „Kde jsem nechal brýle?“
    - „Rudolfe, netahej ještě!“
    - „Skřítci, rozsviťte okna!“
    - „Krampusi, vylez ze sklepa!“
    - „Ještě zkontroluju seznam…“
  - Dva sobi vlevo tahají lano opony. Posouvají se jen pomalu a opona se podle skutečného postupu pootevře o malou škvírku.
  - Postup ukazuje girlanda se 14 žárovkami pod jevištěm.
- Finále (`.loader.done`, celkem 3,2 s):
  - Santa se ukloní a řekne „Tadá! Vítejte v NorthPole!“.
  - Sobi trhnou lanem a odcválají.
  - Opona se rozjede do stran s pružným dojezdem a draperie odjede nahoru.
  - Santa vyskočí ze scény nahoru doleva a přeletí na saních.
  - Město se začne stavět 0,7 s po startu finále.
- Poprvé za sezení trvá představení aspoň 3,6 s, potom aspoň 0,9 s. Klik nebo Esc zkrátí čekání: finále začne, jakmile jsou data načtená.
- První pravidelný přelet Santy nad městem je až za 25 s, aby nebyly vidět dvoje sáně.
- Opravená chyba: vnitřní kontejner loaderu se jmenoval `.stage` jako hlavní plocha aplikace. Jeho styl posunul hlavní plochu pod hlavičku a schoval tlačítko Ladění. Teď je to `.loader-stage`.
- `docs/DESIGN.md`: popis načítání.

## Výsledek

Headless Chrome se simulovaným API:
- ve 3,5 s mluví Santa a girlanda svítí do dvou třetin,
- v 5,9 s je opona rozjetá a Santa pryč,
- v 6,7 s letí sáně a město se staví,
- v 9,5 s je hotovo a lišta Ladění je na svém místě.

Esc v 0,8 s: finále v 1,1 s, opona pryč ve 4,3 s. Regrese (Ladění, hledání, rozbití, diagnostika, Vyhnat), mock a omezený pohyb prošly bez chyb v konzoli.

## Co zbývá

- Necommitnuto. `9c0ddbf` taky ještě není pushnutý.
