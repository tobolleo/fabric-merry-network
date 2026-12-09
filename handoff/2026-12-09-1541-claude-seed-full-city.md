# Seed zaplní celé město: 23 zařízení

Uživatel chtěl, aby seed obsadil všechny parcely ve městě. Navazuje na `2026-12-09-1534-claude-bigger-city-expel.md`.

## Co se změnilo

- `db/seed.sql`: přibylo 10 zařízení a 12 závislostí, celkem 23 zařízení a 27 závislostí. Kontrola počtů na konci seedu je upravená. Prvních 13 zařízení sedí na budovách `bld-<id>` jako dřív, nová mají v `device_buildings` explicitně id parcel:

  | id | přezdívka | typ | okrsek | budova | závisí na |
  |---|---|---|---|---|---|
  | `sw-branch` | Rozvodna Předměstí | switch | predmesti | `bld-predmesti-1` | `sw-office` |
  | `srv-print` | Tiskárna přání | server | predmesti | `bld-predmesti-2` | `sw-branch` |
  | `svc-letters` | Dopisová služba | service | predmesti | `bld-predmesti-3` | `srv-print` a `db-01` |
  | `ap-branch` | Lampa u rybníka | ap | predmesti | `bld-predmesti-4` | `sw-branch` |
  | `pc-elf` | Chaloupka skřítků | endpoint | predmesti | `bld-predmesti-5` | `ap-branch` |
  | `pc-baker` | Perníková chaloupka | endpoint | predmesti | `bld-predmesti-6` | `ap-branch` |
  | `db-stock` | Sklad hraček | database | sklady | `bld-sklady-1` | `sw-store` |
  | `svc-delivery` | Rozvoz dárků | service | sklady | `bld-sklady-2` | `db-stock` a `srv-sleigh` |
  | `sw-store` | Rozvodna Sklady | switch | sklady | `bld-sklady-3` | `sw-web` |
  | `srv-sleigh` | Garáž saní | server | sklady | `bld-sklady-4` | `sw-store` |

  Všechny nové závislosti jsou povinné. Původní scénář platí, jen je větší: pád Nové radnice zhasne Kancelář a celé Předměstí, celkem 11 budov. Dílna i Sklady drží přes Poštu.
- `web/mock/topology.json`: stejných 23 zařízení a 27 závislostí pro `?data=mock`.
- `web/map.json`: čtyři ručně vedené trasy kabelů (`sw-office` → Předměstí, `db-01` → Dopisová služba, Lampa u rybníka → Perníková chaloupka, `sw-web` → Sklady), aby nevedly přes budovy a cedule.
- Tlačítko Vyhnat je vpravo vedle hlavy Krampuse. Nad ní ho zakrýval štítek budovy.

## Výsledek

Postgres jsem nespouštěl, protože Docker neběžel. Skript ověřil, že seed sedí s mapou:
- 23 zařízení a 27 závislostí,
- každý rodič existuje,
- každá budova je v `web/map.json` a žádná se neopakuje,
- každý okrsek existuje,
- žádná parcela nezůstala volná.

Se simulovaným API v headless Chrome:
- Postaví se 23 budov a parcela nezůstane žádná.
- Rozbití Nové radnice dá 12 v provozu a 11 výpadek.
- Diagnostika najde 27 vazeb, Krampus je velký (L) a má 10 řetězů.
- Vyhnat opraví zdroj a budovy se postupně rozsvítí.

## Co zbývá

- Lokální i produkční databáze mají pořád 13 zařízení. Seed se sám načte jen do nového volume, jinak je potřeba `docker compose exec -T db psql -U northpole -d northpole -f - < db/seed.sql`.
- Diagnostika prochází zařízení po jednom přes Grok, takže s 23 zařízeními trvá déle a stojí víc tokenů.
- Necommitnuto.
