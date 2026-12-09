# Frontend: design podle sledování a diagnostiky (navazuje na grok 1424–1456)

Kolega změnil princip: mapa ukazuje jen stav budov (`up` nebo `down`), zdroj ani vazby nezná. Výpadek šíří worker po skocích. Rozbít a Opravit jsou v liště Ladění. Vazby a podezřelý zdroj dává až diagnostika. Moje necommitnuté věci (kamera, postavy, štítky, cedule) jsem na to přizpůsobil. Funkčně se držím kolegova kódu.

## Sloučení

- Moje změny jsem dal do stashe, `main` jsem posunul na `origin/main` (`cdac39e`, jen fast-forward) a stash vrátil.
- Konflikty ve `web/index.html`, `web/app.css`, `web/src/city.js` a `web/src/main.js` jsem vyřešil ručně. Z kolegovy strany zůstává:
  - lišta Ladění,
  - tlačítko Diagnostika,
  - detail jen se stavem a okrskem,
  - API jako výchozí zdroj dat,
  - polling 500 ms,
  - jen dva stavy v hlavičce a legendě.
- `server.js` se sloučil sám (kolegův worker a `.env` plus moje CSP jen pro HTML a hlídání `web/`).
- Záloha je pořád ve `git stash list` jako `claude: frontend camera, characters, layers, signs`. Až bude vše commitnuté, dá se zahodit.

## Co se změnilo v designu

- Vazby a kabely jsou jen z `GET /api/diagnosis`. Během diagnostiky se každá nová vazba natáhne od prověřeného zařízení k rodiči (`.cable.enter`).
- Skřítek s lucernou dojde k zařízení, které agent právě prověřil. API to přímo neříká, odvozuji to z `childId` nově přibylé vazby.
- Krampus a řetěz jsou jen u `suspects` z diagnostiky a jen dokud je zařízení dole. Výsledek diagnostiky platí do dalšího běhu, takže opravený podezřelý už označený není. Řetěz vede po zjištěných vazbách k zhasnutým budovám. V mocku zůstávají zdroje z `web/src/engine.js`.
- Vykřičník podezřelého zdroje je ve štítku (`.tag.suspect .bang`), ne jako text v SVG.
- Šíření výpadku: každá budova, která zhasne, blikne červeným kruhem, rozsvícená teplým.
- Hlídka chodí jen po zjištěných vazbách. Bez vazeb nevyrazí a během diagnostiky je stažená.
- Opravit v Ladění přivolá partu skřítků (2,4 s) a pak se pošle `POST /api/events` s `up`. Po rozsvícení dopadne dárek.
- Santa létá, jen když svítí všechny budovy (`summary.down === 0`).
- Průvodce říká „Tuhle budovu rozbiješ v Ladění vlevo.“ a stojí u prvního routeru. Neukáže se, když už uživatel něco udělal.
- Když je lišta Ladění vidět, město se kreslí až vedle ní.
- `docs/DESIGN.md`: sekce Postavy odpovídá novému toku.

## Ověřeno

Docker lokálně neběžel, takže bez Postgresu. Kolegovo API jsem nasimuloval v headless Chrome přes CDP podle kontraktu (`cdac39e`):
- veřejný stav `up`/`down`,
- worker o jeden skok za sekundu,
- diagnostika přidává vazby po zařízeních a končí se `suspects`.

Výsledky:
- Rozbití Nové radnice: 8 v provozu a 5 výpadek postupně. Bez kabelů a bez Krampuse.
- Diagnostika: kabely přibývají až na 15, skřítek chodí k prověřovaným budovám. Na konci má Nová radnice vykřičník, Krampuse a řetěz ke 4 budovám.
- Oprava: parta, dárek, Krampus zmizí, hlídka chodí po zjištěných vazbách.
- Reset: kabely zmizí.
- Mock (`?data=mock`) funguje jako dřív.

Bez chyb v konzoli. Hlavní vlákno asi 10 % v klidu i po diagnostice. Se skutečným serverem, databází a Grokem to spuštěné nebylo.

## Co zbývá

- Vyzkoušet se skutečným backendem (`npm run dev` s Dockerem, případně znovu načíst `db/seed.sql`).
- Necommitnuto, stejně jako handoffy od 14:03.
