# Větší město, volné parcely a Vyhnat nad Krampusem

Uživatel chtěl město větší s wow efektem a pulzující tlačítko „Vyhnat“ nad Krampusem. Větší znamená obojí: víc města kolem (kulisa) a místo pro víc zařízení, protože budovu zařízení určuje id v databázi.

## Co se změnilo

- `web/map.json`:
  - nové okrsky Náměstí (jen kulisa), Předměstí a Sklady, každý s 3D cedulí,
  - 10 volných parcel s `kind: null`: `bld-predmesti-1` až `bld-predmesti-6` a `bld-sklady-1` až `bld-sklady-4`,
  - `decor` (velký strom, kluziště, lampy, 10 domků), `ground` (krajina s okrajem 3,6) a `forest` (64 stromů ze seedu 7).
- `web/src/city.js`:
  - Krajina pod deskami.
  - Kulisa (`sceneryOf`, `drawScenery`) se řadí do hloubky spolu s budovami.
  - Velký strom má ozdoby, hvězdu a dýchající záři.
  - Prázdná parcela má čárkovaný obrys. Obsazená parcela kreslí budovu podle `device.type`, to už `city.js` uměl.
  - viewBox počítá s celou krajinou a výchozí zoom se přiblíží na síť.
  - Při načtení kamera za 3,2 s najede z celé krajiny.
  - Během otáčení se les kreslí jen jako siluety.
- `web/src/actors.js`, `web/src/main.js`: pulzující tlačítko Vyhnat nad Krampusem. Klik volá `repair(id)`, tedy stejnou cestu jako Opravit v Ladění: parta, pak `POST /api/events` s `up`. Během opravy je tlačítko skryté. Velikost drží na obrazovce bez ohledu na zoom (`--inv`).
- `docs/DESIGN.md`: Vyhnat a nová sekce Kulisa a parcely.

## Pro backend

Nová zařízení se na mapě ukážou, když jim `device_buildings` dá id volné parcely ze seznamu výše. Zařízení s id budovy, které v `web/map.json` není, se nevykreslí. `segment` nového zařízení by měl odpovídat okrsku parcely (`predmesti` nebo `sklady`), protože podle něj svítí lampička na ceduli. Server mapu nezná, takže neexistující id budovy neodmítne.

## Výsledek

Simulované API v headless Chrome, dvě zařízení navíc na `bld-predmesti-2` (server) a `bld-sklady-1` (databáze):
- Postavilo se 15 budov a 8 parcel zůstalo volných.
- Po diagnostice je Vyhnat nad Krampusem. Klik opravil Novou radnici, Krampus zmizel a bylo 15 v provozu.
- Regresní scénář se 13 zařízeními a mock prošly bez chyb v konzoli.

Výkon:
- otáčení asi 50 snímků za sekundu (bez zjednodušení lesa jen 34),
- hlavní vlákno v klidu asi 12 %,
- asi 3 500 SVG prvků.

## Co zbývá

- Server by měl odmítat `buildingId`, které v mapě není, ideálně z `web/map.json`.
- Necommitnuto.
