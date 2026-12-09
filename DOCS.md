# NorthPole

Město je síť, kterou někdo sleduje. Smysl není v tom, že mapa už zná schéma. Smysl je v tom, že výpadek se šíří, a teprve oddělená diagnostika zjistí proč.

Pravidla implementace jsou v [docs/CONTRACT.md](docs/CONTRACT.md). Tady je důvod, proč jsou procesy dva.

## Sledování

Sledování ukazuje stav jednotlivých budov. Nic víc.

Na mapě nejsou čáry, seznam vazeb ani věta, které zařízení je zdroj. Veřejné čtení ty vazby neposílá. Stránka kreslí jen stav budovy: svítí, nebo neodpovídá. Uložené `down` a `impacted` jdou na mapu stejně, jako `down`. Z vzhledu nepoznáš, kdo výpadek způsobil a kdo ho jen schytal.

Rozbít a opravit nejsou na budově. Jsou v liště Ladění. Ta čte jen vlastní hlášení a zapíše ho jednomu zařízení. Worker na serveru vazby zná, stránka ne. Po skocích upravuje `effective` sousedů. Dítě, kterému nezůstal živý rodič, zhasne stejně jako zdroj. Dítě, které má ještě jiného živého rodiče, zůstane. Vlastní hlášení sousedů se tím nepřepisuje.

Okno budovy říká jen ten stav, který má mapa. Žádný zdroj, žádné vazby, žádné rozbít.

Z mapy je vidět, že se něco šíří. Není z ní vidět, kudy, ani které zařízení to způsobilo.

## Diagnostika

Diagnostika je druhý proces. Sledování ji nespouští a její výsledek na mapě předem není.

Začíná bez vazeb na stránce. Připojuje se k zařízením, zjišťuje jejich vazby a ty vazby teprve vypisuje. Z toho, co takhle zjistí, vyplyne zdroj.

Zdroj je zařízení, které je dole a jeho rodiče ještě drží. Dítě za rodičem, který už nedrží, je následek, ne druhý zdroj. Když se diagnostika k rodiči nedostane, zdroj nepojmenuje. Dole je jen podezřelá skupina.

Jeden průchod shora dolů. Ne hledání, které vyráží od spadlého zařízení a tipuje cestu vzhůru.

## Proč jsou oddělené

Kdyby sledování vazby už mělo, zdroj se z nich přečte a diagnostika nemá co dělat. Proto je graf jen u workeru, který mění stavy, a u diagnostiky, která ho teprve skládá na stránku.

## Co z toho má být vidět

Spadne Nová radnice. Nejdřív zhasne jen ona, stejně jako každá jiná budova, která neodpovídá. Pak stejně zhasne kancelář pod ní. Dílna zůstane, protože ji drží Pošta. Pořád není na mapě čára a pořád tam není řečeno, co je zdroj. Kliknutí na budovu řekne jen, jestli odpovídá.

Až diagnostika projde zařízení a vazby vypíše, označí Novou radnici vykřičníkem. Kancelář je následek, dílna běží dál.

Tlačítko Diagnostika pošle `POST /api/diagnosis`. Agent na serveru, s klíčem `GROK_KEY`, si bere vazby po jednom zařízení. Stránka je mezitím čte z `GET /api/diagnosis` a dokresluje. Na konci jsou v `suspects` jen zdroje, na mapě s vykřičníkem.
