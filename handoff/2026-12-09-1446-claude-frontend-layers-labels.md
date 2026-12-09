# Frontend: pulsy pod budovami, štítky v HTML, cedulky okrsků, Santa nad městem

Navazuje na `2026-12-09-1434-claude-frontend-characters-export.md`. Uživatel chtěl:
- aby pulsy v kabelech nebyly vidět přes budovy,
- lepší štítky,
- jiné zobrazení názvů okrsků,
- aby Santa letěl nad městem, ne pod ním.

## Co se změnilo

- `web/src/city.js` má dvě statická SVG se stejnou kamerou:
  - zem (`svg.ground`: desky, kabely, řetěz, záblesky),
  - budovy (`#city`).
- Vrstvy odspodu:
  1. zem,
  2. HTML vrstva se září budov, pulsy v kabelech a cedulkami okrsků,
  3. budovy,
  4. HTML vrstva s postavami a štítky budov,
  5. Santa,
  6. sníh.
- Pulsy tak budovy zakryjí. `syncOverlay()` posílá matici kamery do obou HTML vrstev a štítky přepočítá do pixelů obrazovky.
- Štítky budov jsou HTML (`.tag`), nad postavami, ostré a při zoomu stejně velké, s nožičkou k budově. Odpadlo měření textu v SVG (`remeasure`).
- Názvy okrsků už nejsou zkosený text na zemi, ale cedulka (`.district`) s tečkou nejhoršího stavu v okrsku.
  - Visí pod přední hranou desky, tedy pod hranou nejvíc natočenou ke kameře.
  - Ze dvou takových hran vybere tu, kde ji na obrazovce nepřekryje budova sousedního okrsku.
  - Ověřeno ve všech čtyřech pohledech.
- Santa je v DOM za městem i štítky, takže letí nad ním. Dráha je ve vrchní třetině obrazovky.
- `map.json` je beze změny. Zkoušel jsem v něm určit místa cedulek, ale výpočet z hrany funguje pod každým úhlem.

## Výsledek

Headless Chrome s GPU, produkční režim, bez chyb v konzoli.
- Regresní scénář prošel: hlídka se zastaví u zhasnuté Rozvodny Kancelář, případ E dá 2 incidenty a 5 zasažených, Reset odstraní Krampusy.
- Hlavní vlákno: v klidu asi 13 %, při incidentu asi 10 %. To je stejně jako před touto úpravou, druhé SVG nic nestojí.

## Co zbývá

- Při rychlém otáčení se pulsy a záře schovají a ukážou se po dotočení.
- Necommitnuto, stejně jako předchozí dva handoffy. `northpole-characters-export/` a `inspo_frontend/` nejsou v gitu.
