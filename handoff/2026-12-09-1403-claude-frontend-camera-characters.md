# Frontend: kamera, postavy, sníh a úvodní stavba

Navazuje na `2026-12-09-1330-claude-frontend-city.md`. Uživatel chtěl víc „wow“: viditelný sníh, postavy z návrhu, otáčení a přibližování města.

## Co se změnilo

- `web/src/city.js`: kamera s úhlem, zoomem a posunem.
  - Otáčení kolem svislé osy dokola: tlačítka po 90° s plynulou animací (650 ms), nebo tažení se Shiftem či pravým tlačítkem. Klávesy Q a E.
  - Při otáčení se scéna znovu promítne. Kreslí se všechny stěny s ořezem podle normály a díly se řadí podle hloubky. Během animace se kreslí jen aktuální stav budovy, po dotočení plná sada variant pro kaskádu.
  - viewBox je pevný a město se do něj vejde pod jakýmkoli úhlem.
  - Zoom kolečkem ke kurzoru (0,7× až 4×), posun tažením, tlačítka a klávesy `+`, `−` a `0` (Celé město). Štítky drží velikost na obrazovce.
  - Návrh má okna jen na dvou viditelných stěnách, `withBackWindows()` je zrcadlí na protější stěny.
  - Úvodní stavba: budovy vyrůstají od brány podle úrovně závislosti, 420 ms na budovu. Kabely a štítky se ukážou s budovou, postavy až po stavbě.
  - Teplá záře kolem svítících budov a hvězdy věže (radiální gradienty v `index.html`).
- Postavy z geometrie v `buildings.spec.json`, kreslené stejným promítáním, takže se otáčí s městem:
  - Dva skřítci poskakují u Santovy dílny. Třetí chodí tam a zpět po kabelu k ní, 16 s. Chůze je Web Animations na `transform`. SMIL `animateMotion` stál 28 % hlavního vlákna.
  - Krampus stojí u pravděpodobného zdroje incidentu.
  - Opravit spustí opravu: tři skřítci se seběhnou k zařízení a tlačítko ukazuje „Skřítci opravují…“. Za 1,7 s jde `report(id, "up")`. Logika je v `repair()` v `web/src/main.js`.
  - Santa (`web/assets/santa-sleigh.svg`) letí přes oblohu, dokud není žádný incident.
- Sníh ve třech vrstvách (30, 21 a 14 s, zadní nejpomalejší), větší a výraznější vločky. Dvě vrstvy padají před městem.
- Ovládání pohledu je panel vpravo dole. Detail zařízení končí 88 px nad spodkem, aby ho nepřekrýval.
- `docs/DESIGN.md` popisuje kameru.

## Výsledek

V headless Chrome: úvodní stavba proběhne a pohledy 90°, 180° a 270° se vykreslí správně, s okny na všech stranách. Rotace tlačítkem běží kolem 58 snímků za sekundu. Zoom, Krampus u rozbité Radnice a oprava se skřítky fungují. Regresní scénář prošel: případ E dá 6 v provozu, 2 výpadky a 5 zasažených, oprava Skladu a Reset vrátí 13 v provozu. Hlavní vlákno v klidu bere 0,3 %, město má asi 4 200 SVG uzlů. V konzoli nebyly chyby.

## Co zbývá

- Na dotykovém displeji funguje posun prstem, ale ne zoom dvěma prsty.
- Názvy okrsků leží nad budovami, takže pod některými úhly kříží budovu nebo kabel.
- Při otočení o 180° a výchozím zoomu je přední věž na nízkém okně těsně u spodního okraje.
- Při `prefers-reduced-motion` se nic nehýbe: bez sněhu, Santy, chůze a úvodní stavby, rotace a zoom skočí hned.
- Necommitnuto.
