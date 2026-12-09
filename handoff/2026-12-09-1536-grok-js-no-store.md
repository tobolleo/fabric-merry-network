# JS bez cache

Statické soubory z `server.js` teď vrací `Cache-Control: private, no-store, max-age=0`. Nasazeno na produkci, kontejner `northpole-app-1` je nový, health `{"ok":true}`, `GROK_KEY` je nastavený.

Přímo z originu (`http://195.63.225.33/src/main.js`) ta hlavička chodí. Přes `https://fabric-merry.onbetterstack.com/src/main.js` Cloudflare odpoví `cache-control: public, max-age=14400`, `cf-cache-status: BYPASS`. Prohlížeč na proxované adrese JS pořád ukládá na 4 hodiny. Zónu Better Stacku z aplikace nejde přepnout.
