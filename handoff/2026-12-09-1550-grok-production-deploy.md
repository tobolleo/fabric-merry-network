# Produkce: větší město, seed nespouštěn

Nasazený aktuální strom na `/opt/northpole`. `docker compose up -d --build` znovu vytvořil `northpole-app-1`. Health `{"ok":true}`, `GROK_KEY` je nastavený. Databáze se neresetovala.

Veřejně je nové město: `https://fabric-merry.onbetterstack.com/src/actors.js` obsahuje Vyhnat, `map.json` má `bld-predmesti-1` a `bld-sklady-1`. Origin dál vrací `Cache-Control: private, no-store, max-age=0`.

V Postgresu je pořád 13 zařízení. `db/seed.sql` už popisuje 23 zařízení a 27 závislostí. Aby je produkce měla, je potřeba seed spustit znovu. Ten smaže incidenty a pozorování.
