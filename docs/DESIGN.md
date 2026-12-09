# NorthPole – design: Polární noc

Moderní monitorovací nástroj, který je shodou okolností vánoční. Vánoce nese světlo, sníh a teplo oken v tmavé noci.
Zdrojem pravdy jsou `web/tokens.css` (rozhraní) a `web/src/theme.js` (město). Originál je export návrhu z Claude Design, který v repu není.

## Principy

1. Město je plátno, panely nad ním jsou malé a poloprůhledné. Nové panely nepřidávej. Výjimka je lišta Ladění vlevo: vyvolává výpadek a opravu, stav budov z ní nejde.
2. Barva vždy něco znamená. Rozhraní je téměř jednobarevné, teplá jantarová znamená „svítí, tedy funguje“.
3. Stav se nikdy nepozná jen podle barvy: každý má symbol, tvar štítku a vlastní podobu budovy.
4. Texty jsou věcné a anglicky. Hravé jsou jen přezdívky budov a postavy. Vždy „probable source“, nikdy „cause confirmed“.

## Barvy

| Token | Hodnota | Použití |
|---|---|---|
| night-0 | #0A0F1C | pozadí, noční obloha |
| night-1 | #0F1626 | panely (na 78 % s rozmazáním 14 px) |
| night-2 | #162035 | vyvýšené plochy, zem scény |
| night-3 | #222E48 | jemné okraje, desky okrsků |
| night-4 | #5A6B90 | okraje ovládacích prvků, 3,05 : 1 na night-2 |
| night-5 | #8A97B4 | tlumený text a ikony, 5,6 : 1 na night-2 |
| night-6 | #B9C3D8 | sekundární text |
| night-7 | #E9EEF7 | text |
| snow | #F2F6FF | střechy, vločky |
| amber | #FFB648 | značka, v provozu, hlavní tlačítko |
| orange | #F47B2A | zhoršený |
| red | #F2555C | výpadek, chyba, nebezpečná akce; 4,8 : 1 na night-2 |
| impacted | #7C9CCB | zasaženo |
| unknown | #9096A0 | neznámý |

Jiné barvy nepřidávej. Zelená se nepoužívá. Text má kontrast nejméně 4,5 : 1, ovládací prvky a ikony 3 : 1.

## Písmo, rozestupy, tvar

- Geist (`@fontsource-variable/geist`) pro rozhraní, Geist Mono (`@fontsource-variable/geist-mono`) jen pro ID zařízení a hodnoty. Soubory písma jsou ve `web/fonts/` (latinka a rozšířená latinka, OFL) a servírují se z aplikace, ne z Google Fonts.
- Velikosti / řádkování: 12/16, 13/20, 14/20, 16/24, 20/28, 28/36. Základ panelů je 13 až 14. Váhy 400, 500, 600.
- Rozestupy v násobcích 4: 4, 8, 12, 16, 24, 32, 48.
- Zaoblení 8 (prvky), 10, 12 (panely). Okraj 1 px, žádné stíny. Výška ovládacích prvků 32 px.
- Focus: dvojitý prstenec, 2 px night-0 a 2 px amber.

## Stavy ve 2D a 3D

| effective | Název | Symbol | Štítek | Budova | Světla a kabel |
|---|---|---|---|---|---|
| up | Up | ✓ | jantarový tónovaný, plný okraj | běžné barvy | okna a světýlka svítí teple, jemně pulzují; kabel svítí |
| degraded | Degraded | ! | oranžový tónovaný, plný okraj | běžné barvy | oranžová, každé druhé okno ztlumené, pomalé pohasínání |
| down | Down | ✖ | plná červená, tmavý text | tmavá, červený maják | zhasnuto, kabely k dětem tmavé |
| impacted | Affected | ⚡ | čárkovaný okraj | ztlumená, chladnější | zhasnuto |
| unknown | Unknown | ? | tečkovaný okraj, bez výplně | jen čárkovaný obrys | bez světel |

Symboly kresli jako ikony, ne jako emoji.

## Rozhraní nad scénou

- Hlavička: logo, počty podle stavů, počet incidentů, Live, Diagnose, Reset.
- Štítek nad budovou je trvale vidět jen u stavů down, degraded, unknown a u vybraného zařízení. Zasažené štítky se ukazují,
  dokud jich je nejvýše 4. Ostatní po najetí myší (`labelAlwaysVisible` v `theme.js`).
- Štítky budov jsou HTML nad postavami v pixelech obrazovky, s nožičkou k budově.
- Okrsek má 3D ceduli na sloupcích se sněhovou čepicí. Místo a osu určuje `sign` v `web/map.json`, nápis leží v rovině
  desky a čte se zleva doprava, lampička na sloupku svítí barvou nejhoršího stavu v okrsku.
- Banner incidentu: probable source, seznamy Observed a Inferred. Při otevřeném detailu se sbalí na jeden řádek.
- Panel detailu: typ, přezdívka, ID, stav budovy, district. Bez vazeb, bez zdroje a bez Break.
- Lišta Debug: jde schovat. Search filtruje přezdívku. Řádek má Break nebo Repair podle vlastního hlášení. Na mapě ten rozdíl není. Tlačítko nad Krampusem je Expel.
- Legenda je sbalená do tlačítka vlevo dole.
- Tlačítka: hlavní (amber, tmavý text), nebezpečné (červený obrys, po najetí plné), nenápadné (bez okraje).

## Logo

- Polárka, jejíž úhlopříčné paprsky jsou spoje k uzlům. Jedna barva, žádné detaily.
- `logo.svg` (značka s nápisem), `logo-mark.svg`, `favicon.svg`, jednobarevné `*-mono.svg` berou `currentColor`.
- Nápis je živý text v Geist 600, název se může změnit. Od 16 px níže použij zesílenou kresbu z `favicon.svg`.

## 3D město

Město se kreslí jako izometrické SVG stejně jako prototyp (`web/src/city.js`): geometrie z `web/buildings.spec.json`, pozice ze statické mapy `web/map.json`. Kamera se otáčí kolem svislé osy dokola (tlačítka po 90°, Shift nebo pravé tlačítko a tažení), kolečko přibližuje ke kurzoru, tažení posouvá. Při otáčení se scéna znovu promítne a okna se zrcadlí i na zadní stěny. Body níže, které mluví o three.js, platí pro případný přechod na něj.

- Ortografická kamera, izometrický úhel, otáčení jen kolem svislé osy v omezeném rozsahu, po načtení záběr na celé město.
- Budovy jsou z kvádrů, válců a kuželů přímo v kódu, ploché stínování. Geometrie devíti typů je v `buildings.spec.json`.
- Budovy mají jen chladné barvy z neutrální škály. Teplo vychází pouze z oken a světýlek (emissive).
- Každá budova má 2 až 3 stromky se světýlky a sněhové čepice. Vybraná budova má svítící prstenec na zemi.
- Okrsek je vyvýšená deska s popiskem. Závislost je svítící kabel po zemi, redundantní skupina má dvojitou linku.
- Bloom je ve výchozím stavu vypnutý, záři dělají svítivé sprity. Skutečný bloom jen jako přepínač v Nastavení.
- Při změně stavu se nic nepřipojuje ani neodpojuje, mění se jen hodnoty materiálů. Světýlka a sníh kresli instancovaně.

## Rozvržení města

1. Jeden okrsek na segment, řazené od brány dovnitř sítě.
2. Čím dál je zařízení od brány, tím níž stojí. Sourozenci stojí vedle sebe na mřížce s krokem 2,9.
3. Budovu určí typ zařízení, přezdívku typ a pořadí (Dílna 1, Dílna 2).
4. Kabely vedou po mřížce v pravých úhlech. Stejná data dají vždy stejné město.

## Pohyb

- Kaskáda: zhasíná se od zdroje dolů, 150 ms na úroveň, samotné zhasnutí 380 ms. Rozsvěcení stejně.
- První stavba: budovy vyrůstají od brány, 420 ms na budovu.
- Sníh padá ve třech vrstvách (30, 21 a 14 s na výšku obrazovky). Světýlka poblikávají po 3 až 4,7 s, záře oken dýchá 5,5 s.
- Nic nebliká rychleji než třikrát za sekundu. Při `prefers-reduced-motion` se stavy mění okamžitě a nesněží.

## Postavy

Kresby a role jsou z exportu postav z Claude Design: animované SVG ve `web/characters/`, chování ve `web/src/actors.js`. Každá postava má jednu práci a na scéně je, jen když něco říká. Postavy znají jen to, co zná mapa: stav budov, a po diagnostice zjištěné vazby a podezřelé zdroje (viz `DOCS.md`).

- Santa přeletí oblohu jednou za čas, jen když všechny budovy svítí. Je jantarový, protože červená znamená výpadek.
- Šíření výpadku: každá budova, která zhasne, blikne červeným kruhem, rozsvícená teplým. Je vidět, že se něco šíří, ne odkud.
- Diagnostika: skřítek s lucernou dojde k zařízení, které agent právě prověřil, a nově zjištěná vazba se od něj natáhne jako kabel.
- Krampus dopadne k podezřelému zdroji, až ho diagnostika najde (a jen dokud je dole). Velikost S, M, L podle počtu budov,
  které za ním po zjištěných vazbách zhasly. Řetěz vede po těchto vazbách, kolem zhasnuté budovy je okov.
  Štítek podezřelého zdroje má jantarový vykřičník. Vedle hlavy Krampuse pulzuje tlačítko Expel: opraví zdroj stejně jako
  Repair v Debug (přiběhne parta, `POST /api/events` s `up`).
- Hlídka: po diagnostice chodí skřítek od brány po zjištěných svítících kabelech a zastaví se před prvním zhasnutým zařízením.
- Parta: Repair v Debug přivolá tři skřítky, buší kladivem, po rozsvícení jednou vyskočí a odejdou. Pak dopadne dárek.
- Průvodce: při prvním spuštění skřítek u budovy ukáže, že výpadek se vyvolává v Debug.

Lišta Ladění leží vlevo přes město. Otevření ji neodsouvá.

## Kulisa a parcely

- Město stojí v zasněžené krajině (`ground` v `web/map.json`) s lesem (`forest`, generovaný ze seedu), vesnickými domky,
  náměstím s velkým vánočním stromem, kluzištěm a lampami (`decor`). Kulisa nejsou zařízení: svítí pořád, nedá se na ni
  kliknout a nemá štítek.
- Budova s `kind: null` je volná parcela (čárkovaný obrys). Když backend posadí zařízení na její id, postaví se na ní budova
  podle typu zařízení. Volné parcely jsou v okrscích Předměstí a Sklady.
- Načítání je divadlo: sametová opona s jantarovým lemem a draperií. V mezeře opony svítí Krampusovy oči, rozhlížejí se
  a mrkají, drápy bubnují na okraj opony. Opona se podle skutečného načítání pootevírá, postup ukazuje girlanda.
  Finále (3 s): rozsvítí se reflektor, opona se rozevře a za ní stojí velký Krampus (78 % výšky okna), nakloní hlavu,
  mrkne na nás s jiskrou u oka, přikrčí se a propadne pod jeviště, opona se rozjede a pod ní se staví město.
  Klik nebo Esc čekání zkrátí, další Esc přeskočí finále, při omezeném pohybu se nepřehraje (`web/src/loader.js`).
- Při načtení kamera najede z celé krajiny na síť. Během otáčení se les kreslí zjednodušeně a po dotočení plně.
Vrstvy odspodu: zem (SVG), záře a pulsy v kabelech (HTML), budovy a cedule okrsků (SVG), postavy, štítky (HTML), Santa, sníh.
Co se hýbe pořád, je v HTML: trvalá animace uvnitř SVG by každý snímek překreslila celé město.

## Dělej / nedělej

- Dělej: ber barvy jen z tokenů, drž panely malé, piš stručně, ukazuj štítky jen tam, kde nesou informaci.
- Nedělej: zelenou pro „v pořádku“, červenou na ozdobu, další panely, ozdobná písma, stíny, emoji místo ikon, „příčina potvrzena“.
