Supersedes: 2026-12-09-1601-claude-theatre-loader.md

# Plynulejší divadelní načítání a vlastní písmo

Uživatel chtěl představení plynulejší, aby nepůsobilo lacině. Platí vše z předchozího handoffu (opona, Santa v reflektoru, sobi, girlanda, finále), s těmito změnami.

## Co se změnilo

- Sobi už jen nestojí s cválajícíma nohama. Rytmicky zabírají za lano (`.team`, `np-heave`, 1,15 s: zaberou, couvnou, povolí) a s postupem se pomalu sunou dozadu. Lano je delší a jeho konec je za Santou.
- Santa se v klidu pohupuje z kotníků (`np-santa-idle`).
- Bublina má pevnou šířku 340 px, takže se při změně textu nehýbe. Text se prolíná (starý odpluje nahoru, nový připluje zespodu) a bublina se jemně nadechne. Je to `say()` v `web/src/loader.js` na Web Animations.
- Žárovky girlandy se rozsvěcují s měkce nabíhající září a pružným zvětšením.
- Finále je jedna choreografie, celkem 2,9 s:
  - 0,0 s: úklona a „Tadá!“,
  - 0,2 s: sobi zaberou a odcválají,
  - 0,4 s: opona se rozjede, 1,25 s s plynulou křivkou,
  - 0,55 s: nízko přes jeviště přiletí sáně,
  - kolem 1,2 s: sáně zakryjí Santu ve chvíli, kdy vyskočí, takže do nich „naskočí“,
  - pak sáně odletí vpravo nahoru nad město.
- Opravená chyba: Esc přestal fungovat, jakmile se dokončilo načítání dat, ale představení ještě běželo. Teď funguje až do finále (finále po Esc za 0,7 s).
- Písmo Geist a Geist Mono je ve `web/fonts/` (latinka a rozšířená latinka, verze 5.3.1 z `@fontsource-variable`, licence OFL-1.1 v `web/fonts/LICENSE-Geist.txt`). Definice jsou ve `web/fonts.css`.
  - Stylopis z Google Fonts blokoval vykreslení až 1,9 s, takže stránka byla chvíli prázdná a pak naskočila.
  - `server.js` posílá `.woff2` jako `font/woff2`.
  - CSP už nepovoluje Google (`style-src 'self'`, `font-src 'self'`). Návštěvník tak neposílá IP adresu Googlu.
- `docs/DESIGN.md`: poznámka o písmu.

## Výsledek

Headless Chrome se simulovaným API, snímky finále po 0,5 až 2,3 s:
- opona se rozjíždí,
- sáně přeletí přes vyskakujícího Santu,
- pak odlétají nad stavějícím se městem.

Písmo se načte z vlastního originu (`document.fonts.check` je pravda), žádný zdroj nenačítá déle než 300 ms. Regrese (Ladění, rozbití, diagnostika, Vyhnat) a omezený pohyb prošly bez chyb v konzoli.

## Co zbývá

- Necommitnuto. `9c0ddbf` taky ještě není pushnutý.
