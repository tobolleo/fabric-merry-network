manuálně udržováno, AI nešahat


PREZENTACE



Máme městečko, které reprezentuje síťové zařízení. Ty mají mezi sebou závislosti.

Když spadne jedno zařízení, všechny na nich závsilé zařízení taky spadnou. 

Mapa tedy slouží jako status page jednotlivých zařízení. Když ale něco spadne, tak nemusíme vědět jaký je zdroj chyby.



Proto když něco spadne, můžeme pustit diagnostiku. Diagnostika je agent, který se připojí k jednotlivým zařízením, zjistí jejich vazby a nalezne tak příčinu chyby.

Diagnostika by se dala udělat i deterministicky pro toto demo, ale při reálném použití by agent procházel různé logy, které se stálě mění.

