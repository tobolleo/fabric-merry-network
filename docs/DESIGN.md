# NorthPole – design: Polární noc

Moderní monitorovací nástroj, který je shodou okolností vánoční. Vánoce nese světlo, sníh a teplo oken v tmavé noci.
Zdrojem pravdy jsou `web/tokens.css` (rozhraní) a `web/src/theme.js` (město). Originál je export návrhu z Claude Design, který v repu není.

## Principy

1. Město je plátno, panely nad ním jsou malé a poloprůhledné. Nové panely nepřidávej. Výjimka je lišta Ladění vlevo: vyvolává výpadek a opravu, stav budov z ní nejde.
2. Barva vždy něco znamená. Rozhraní je téměř jednobarevné, teplá jantarová znamená „svítí, tedy funguje“.
3. Stav se nikdy nepozná jen podle barvy: každý má symbol, tvar štítku a vlastní podobu budovy.
4. Texty jsou věcné. Hravé jsou jen přezdívky budov a postavy. Vždy „pravděpodobný zdroj“, nikdy „příčina potvrzena“.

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

- Geist (`@fontsource-variable/geist`) pro rozhraní, Geist Mono (`@fontsource-variable/geist-mono`) jen pro ID zařízení a hodnoty.
- Velikosti / řádkování: 12/16, 13/20, 14/20, 16/24, 20/28, 28/36. Základ panelů je 13 až 14. Váhy 400, 500, 600.
- Rozestupy v násobcích 4: 4, 8, 12, 16, 24, 32, 48.
- Zaoblení 8 (prvky), 10, 12 (panely). Okraj 1 px, žádné stíny. Výška ovládacích prvků 32 px.
- Focus: dvojitý prstenec, 2 px night-0 a 2 px amber.

## Stavy ve 2D a 3D

| effective | Název | Symbol | Štítek | Budova | Světla a kabel |
|---|---|---|---|---|---|
| up | V provozu | ✓ | jantarový tónovaný, plný okraj | běžné barvy | okna a světýlka svítí teple, jemně pulzují; kabel svítí |
| degraded | Zhoršený | ! | oranžový tónovaný, plný okraj | běžné barvy | oranžová, každé druhé okno ztlumené, pomalé pohasínání |
| down | Výpadek | ✖ | plná červená, tmavý text | tmavá, červený maják | zhasnuto, kabely k dětem tmavé |
| impacted | Zasaženo | ⚡ | čárkovaný okraj | ztlumená, chladnější | zhasnuto |
| unknown | Neznámý | ? | tečkovaný okraj, bez výplně | jen čárkovaný obrys | bez světel |

Symboly kresli jako ikony, ne jako emoji.

## Rozhraní nad scénou

- Hlavička: logo, počty podle stavů, počet incidentů, Živě, Reset, Nastavení.
- Štítek nad budovou je trvale vidět jen u stavů down, degraded, unknown a u vybraného zařízení. Zasažené štítky se ukazují,
  dokud jich je nejvýše 4. Ostatní po najetí myší (`labelAlwaysVisible` v `theme.js`).
- Banner incidentu: pravděpodobný zdroj, seznamy Pozorováno a Odvozeno. Při otevřeném detailu se sbalí na jeden řádek.
- Panel detailu: typ, přezdívka, ID, stav budovy, okrsek. Bez vazeb, bez zdroje a bez Rozbít.
- Lišta Ladění: přezdívka a Rozbít nebo Opravit podle vlastního hlášení. Na mapě ten rozdíl není.
- Legenda je sbalená do tlačítka vlevo dole.
- Tlačítka: hlavní (amber, tmavý text), nebezpečné (červený obrys, po najetí plné), nenápadné (bez okraje).

## Logo

- Polárka, jejíž úhlopříčné paprsky jsou spoje k uzlům. Jedna barva, žádné detaily.
- `logo.svg` (značka s nápisem), `logo-mark.svg`, `favicon.svg`, jednobarevné `*-mono.svg` berou `currentColor`.
- Nápis je živý text v Geist 600, název se může změnit. Od 16 px níže použij zesílenou kresbu z `favicon.svg`.

## 3D město

Město se zatím kreslí jako izometrické SVG stejně jako prototyp (`web/src/city.js`): geometrie z `web/buildings.spec.json`, pozice ze statické mapy `web/map.json`. Kamera se neotáčí. Body níže platí pro případný přechod na three.js.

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

- Santa letí se spřežením nad městem, dokud není žádný incident. Je jantarový, protože červená znamená výpadek.
- Skřítci čekají u velké dílny a nosí světlo podél kabelu. Při opravě se seběhnou k opravovanému zařízení.
- Krampus stojí u pravděpodobného zdroje incidentu a po opravě zmizí.

## Dělej / nedělej

- Dělej: ber barvy jen z tokenů, drž panely malé, piš stručně, ukazuj štítky jen tam, kde nesou informaci.
- Nedělej: zelenou pro „v pořádku“, červenou na ozdobu, další panely, ozdobná písma, stíny, emoji místo ikon, „příčina potvrzena“.
