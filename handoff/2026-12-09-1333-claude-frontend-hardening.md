# Frontend: XSS, hlavičky a sníh bez překreslování

Kontrola bezpečnosti a výkonu frontendu z `2026-12-09-1330-claude-frontend-city.md` před nasazením.

## Co se změnilo

- `web/src/main.js`: poznámka u zasaženého zařízení vkládala přezdívku zdroje do HTML neescapovanou. API je veřejné a přezdívku jde nastavit přes `POST`/`PATCH /api/devices`, takže to byla uložená XSS. Teď jde přes `esc()` jako všechna ostatní data.
- `server.js`: statické soubory z `web/` posílají `x-content-type-options: nosniff` a `referrer-policy: no-referrer`. V produkci navíc CSP: skripty jen z vlastního originu, styly a písma z vlastního originu a Google Fonts, `frame-ancestors 'none'`. Ve vývoji CSP není, protože live reload je vložený skript. Odpovědi `/api/*` (včetně Swagger UI) se nemění.
- `web/app.css`: sníh se posouvá přes `transform` místo `background-position`. Dřív se každý snímek překreslovala celá plocha.

## Výsledek

Ověřeno s `NODE_ENV=production` v headless Chrome: scénář Rozbít, Opravit, dva incidenty a Reset prošel, v konzoli nebylo hlášení CSP ani jiné chyby. Hlavní vlákno v klidu kleslo z 3,7 % na 0,1 %. Město má asi 4 100 SVG uzlů a 188 CSS animací oken a světýlek. Statické soubory mají dohromady asi 120 kB. Produkci předchází Cloudflare a ten je komprimuje (`content-encoding: gzip`).

## Co zbývá

- API pro zápis je veřejné bez přihlášení. Kickoff s tím počítá a server vstupy validuje, ale kdokoli může zařízení přidat, upravit nebo smazat.
- Písmo Geist se načítá z Google Fonts. Návštěvník tím posílá IP adresu Googlu. Jde to nahradit balíčky `@fontsource-variable/*` servírovanými z `web/`.
- Statické soubory nemají ETag, prohlížeč je při každé návštěvě stáhne znovu. Při 120 kB to nevadí.
- Není commitnuto ani nasazeno.
