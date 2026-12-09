Supersedes: 2026-12-09-1612-claude-smooth-loader-fonts.md

# Načítání s velkým Krampusem, který mrkne

Uživatel chtěl místo Santy a sobů velkého Krampuse, který na nás mrkne, a pak se otevře opona. Opona, draperie, girlanda, vlastní písmo Geist a CSP bez Googlu zůstávají z předchozího handoffu.

## Co se změnilo

- Santa, bublina, sobi s lanem a sáně v načítání skončily. `web/characters/santa.svg` a `reindeer.svg` jsou smazané, nikde jinde se nepoužívaly. Z předběžně načítaných postav v `main.js` zmizel `reindeer`.
- Během načítání:
  - je v mezeře opony vidět jen pár červených očí; rozhlížejí se a občas mrknou,
  - drápy bubnují na okraj levé opony,
  - opona se podle postupu pootevírá,
  - pod girlandou se střídají krátké hlášky („Krampus si leští rohy…“).
- Velký Krampus je inline SVG přímo v `web/index.html` (třída `.kr`).
  - Vznikl z `northpole-characters-export/svg/krampus-no-chain.svg`.
  - Je bez `<style>` a bez atributů `style`, takže projde přes CSP.
  - Gradient přejmenovaný na `kr-glow-F2555C`.
  - Pravé oko je ve vlastní skupině `.kr-eye-right` a k němu patří zavřené oko `.kr-wink` a jiskra `.kr-spark`.
  - Oči v mezeře (`.peek`) mají stejný viewBox i rámeček jako velký Krampus, takže leží přesně na jeho očích a ve finále do něj plynule přejdou.
- Finále trvá 3 s. Všechny animace `.loader.done` v `web/app.css` sdílejí jednu časovou osu (1 % = 30 ms):
  - 0,0 s: reflektor blikne a rozsvítí se,
  - do 0,8 s: opona se rozevře na šíři Krampuse,
  - 0,85 s: nakloní hlavu, zamává tlapou, plácne jazykem,
  - 1,15 s: mrkne pravým okem a u oka blýskne jantarová jiskra,
  - 1,75 s: přikrčí se, vyskočí a do 2,4 s se propadne pod jeviště,
  - od 2,0 s: opona se rozjede, draperie zvedne a město se začne stavět (`REVEAL_MS`),
  - 3,0 s: loader zmizí (`FINALE_MS`).
- Esc během finále ho přeskočí celé: loader zmizí hned a město se staví. Klik nebo první Esc dál jen zkrátí čekání.
- `docs/DESIGN.md`: odstavec o načítání.

## Výsledek

Ověřeno v headless Chrome se simulovaným API. Snímky finále se pořizovaly po zastavení animací a nastavení času (`s-kr.mjs` ve scratchpadu):
- oči v mezeře opony,
- Krampus v reflektoru,
- mrknutí s jiskrou,
- propadnutí,
- opona otevřená nad stavějícím se městem.

Prošly tyto kontroly, bez chyb v konzoli:
- regrese: Ladění, hledání, rozbití 12/11, diagnostika s 27 kabely, Vyhnat zpět na 23,
- přeskočení klikem: finále za 0,7 s, konec za 3,8 s,
- dvojí Esc: loader pryč za 1,2 s,
- omezený pohyb: žádný loader, 23 budov,
- mock: Krampus s 10 řetězy.

## Co zbývá

- Nic z toho není commitnuté. Ani `9c0ddbf` ještě není pushnutý.
