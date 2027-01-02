# Spis raportów

Stan na `v0.5.133`. **Zanim zaproponujesz nowe zapytanie do Perplexity, przeszukaj ten katalog i `WORLD_GENERATION.md`.** Pytamy tylko o to, czego tu nie ma.

Co obowiązuje w grze: [GAME_RULES.md](GAME_RULES.md). Kolejność prac: [WORLD_V2_ROADMAP.md](WORLD_V2_ROADMAP.md) §4.3. Raport jest propozycją, nie zleceniem.

## Czeka na wdrożenie, w grze prawie nic

| Raport | O czym | W grze | Zostało |
|---|---|---|---|
| [ANIMAL_ENCOUNTER_SPEC.md](ANIMAL_ENCOUNTER_SPEC.md) | Pierwszy wilk: ślady, wrony, oczy w świetle, obejście, rany. Wątek lisa | Lis przy plecaku na postoju (`v0.5.26`) | Lis; wilk jest od `v0.5.113`. Do poprawienia: Dziecko ma w grze zdrowie, a żółta smuga obejścia kłóci się z minimalistycznym ekranem |
| [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md) | Oprawa na wzór Replaced: światło, mokre powierzchnie, kurz, kadr, momenty na zwiastun. Na końcu porównanie z grą i kolejność | Mokry świat (`v0.5.115`), światło w domu (`v0.5.116`), burza nad polem (`v0.5.117`); cienie kontaktowe, światło z okien, latarka i pochodnie były wcześniej | Momenty na zwiastun |
| [WOLF_FIGHT_SPEC.md](WOLF_FIGHT_SPEC.md) | Walka z wilkiem: pogoda, zły stan rodziny, rany, częstotliwość, nauka bez samouczka. Na końcu fakty o odstraszaniu i różnice wobec słów Arka | Spotkanie ze wspólnym planem rodziny, rany, trzy wilki na świat (`v0.5.113`) | Wilk przy domu i na samotnej wyprawie, broń palna |
| [STORM_DODGE_SPEC.md](STORM_DODGE_SPEC.md) | Zręczne unikanie dużego gradu, pioruna i lecącej blachy: ostrzeżenia, rozmiary pól, spokojna droga, ślady. Na końcu poprawki liczb względem gry | Duży grad (`v0.5.119`) | Lecąca blacha i piorun, po zgodzie Arka |
| [TUTORIAL_SPEC.md](TUTORIAL_SPEC.md) | Podpowiedzi dla nowych graczy: kolejność lekcji, panel rodziny, jak zwrócić uwagę bez migania, powrót do podpowiedzi | Cały samouczek (`v0.5.132`) | Próba na pięciu osobach |
| [ENCOUNTERS_TURN_SPEC.md](ENCOUNTERS_TURN_SPEC.md) | Przebieg spotkania: dystans, napięcie, cztery reakcje rodziny | „Zły sen”, wilk w turach (`v0.5.113`) | Dzik, pies; spotkania z ludźmi kłócą się z decyzją Arka o braku ludzi |
| [AUDIO_SPEC.md](AUDIO_SPEC.md) | 15 dźwięków po kolei, kierunek, telefon, muzyka | Wiatr z kodu, głośność i wyciszenie w menu (`v0.5.72`), kroki na dworze (`v0.5.75`), drzwi i deszcz (`v0.5.76`), muzyka (`v0.5.77`), kroki w domu (`v0.5.78`), szuflady (`v0.5.79`) | reszta listy, napisy dźwiękowe |
| [VEHICLES_SPEC.md](VEHICLES_SPEC.md) | Stary diesel na jeden etap drogi | Nic, wraki tylko się przeszukuje | Całość. Do przeliczenia: rodzina idzie 28 px/s, a Paliwa jest mało |

## Częściowo w grze

| Raport | O czym | W grze | Zostało |
|---|---|---|---|
| [FAMILY_MODEL_SPEC.md](FAMILY_MODEL_SPEC.md) | Potrzeby, morale, choroby, rola Dziecka | Potrzeby, morale, choroba z inkubacją, ciasne przejścia | Przymusowy postój 1–5 dni przy ciężkiej chorobie, opieka nad chorym |
| [FOREST_HAZARDS_SPEC.md](FOREST_HAZARDS_SPEC.md) | Zagrożenia w lesie i urazy | Sześć zagrożeń, urazy, leczenie odpoczynkiem (`v0.5.34`) | Nagrody lasu (§6). Ranny nie wykonuje ciężkich prac, a przy rannym Ojcu prowadzi Matka (§4) |
| [FORESTS_SPEC.md](FORESTS_SPEC.md) | Wygląd i rozkład lasów | Typy, brzegi, polany, ścieżki (`v0.5.33`) | Osłona od wiatru i deszczu, tempo na ścieżce i w podmokłym, wiatrołomy |
| [TERRAIN_BARRIERS_SPEC.md](TERRAIN_BARRIERS_SPEC.md) | Wzniesienia, skarpy, wyrwy, wąwozy | Szybsze drogi, wzniesienia, skarpy (`v0.5.28`–`v0.5.32`) | Wyrwy w drogach (`T3`), wąwozy i przepaście (`T4`) |
| [WORLD_CONDITION_SPEC.md](WORLD_CONDITION_SPEC.md) | Podtopienia, śnieg, spalona ziemia | Podtopienia (`v0.5.27`) i śnieg (`v0.5.29`). Różnice: wylew zależy od pogody, a rozlana woda nie blokuje drogi | Skrytka po wodzie, głębokie rozlewiska, tropy na śniegu, spalona ziemia |
| [EVENTS_SPEC.md](EVENTS_SPEC.md) | Zdarzenia w drodze, na postoju i w rodzinie | Zdarzenia przy przeszukiwaniu i pięć na postoju (`v0.5.26`) | Reżyser zdarzeń, więcej kart. Karty z ludźmi odpadają (kanon Arka) |
| [HOUSE_LAYOUT_SPEC.md](HOUSE_LAYOUT_SPEC.md) | Układ domów i mebli | Proporcje pokoi, drzwi, korytarz (`v0.5.62`). Różnice: bez domu typu shotgun, chatka ma sypialnię, szersze udziały pokoi | Ślady domowników (§8), okna z boków i komin zgodne z pokojami (§6), więcej typów bryły (§4) |
| [CHILD_QUESTIONS_SPEC.md](CHILD_QUESTIONS_SPEC.md) | Pytania Dziecka i tajemnica świata | Rozmowy i dziesięć odsłon tajemnicy (`v0.5.50`) | +1 morale za rozmowę (decyzja Arka), więcej zdań do scen postoju (§7) |
| [UI_CONTROLS_SPEC.md](UI_CONTROLS_SPEC.md) | Sterowanie i ekran | WASD, kliknięcie, Dotyk i Pad, pełny ekran | Szkic mapy podróży |
| [VISIBILITY_CARRY_SPEC.md](VISIBILITY_CARRY_SPEC.md) | Udźwig, latarka, mrok | Udźwig, latarka, pochodnia, mgła | Dźwięki w mroku (§8) |
| [MANAGEMENT_PANEL_SPEC.md](MANAGEMENT_PANEL_SPEC.md) | Panel rodziny | Panel, zasoby, ogólny stan z przyczyną | Stos zostawionych rzeczy |
| [GAME_RULES_SPEC.md](GAME_RULES_SPEC.md) | Zbiór zasad i balans | Koszty odpoczynku, zapis pod dachem, „Zły sen”, minimum jedzenia, woda z rzek | Trudniejsza pogoda daleko od rancza |
| [WORLD_GEN_SPEC.md](WORLD_GEN_SPEC.md) | Drogi, pola, farmy, wioski | Drogi, pola, lasy, woda, farmy i wioski | Spalona ziemia |
| [WEATHER_SPEC.md](WEATHER_SPEC.md) | Fronty i prognoza Matki | Fronty, okna pogodowe, prognoza, znaki w terenie | Spalona ziemia |
| [SERIOUS_INJURY_SPEC.md](SERIOUS_INJURY_SPEC.md) | Pierwszy poważniejszy uraz, 2–3 dni w domu, wyprawa jednej osoby | Skręcona noga rodzica, 2–3 dni w domu, okład, samotna wyprawa z wyborem (`v0.5.111`) | Uraz Dziecka, więcej zdarzeń na wyprawie. **Arek: złamane żebro to za dużo** |
| [RESOURCE_ECONOMY_SPEC.md](RESOURCE_ECONOMY_SPEC.md) | Zasoby i gotowanie | Sześć zasobów, gotowanie, role przy przeszukiwaniu | Paliwo do pojazdu |

## W grze, nic pilnego nie zostało

| Raport | O czym | Uwagi |
|---|---|---|
| [MEALS_SPEC.md](MEALS_SPEC.md) | Nocleg i wspólne posiłki (`v0.5.40`) | Różnice: posiłki też poją, leczą dania z garnka, nie kolacja (Arek, `v0.5.88`), Obiad zamiast Popasu i za 1 Opał (Arek), nagroda za rytm to morale, nie ma okna przed snem; od `v0.5.81` posiłki mają własny widok „Posiłki”, a pod dachem jest „Ciepły posiłek” z garnka; od `v0.5.123` dania mają osobne cele i skromne wersje, a mniejsze posiłki wzmacniają ich premię |
| [LIVING_LIGHT_SPEC.md](LIVING_LIGHT_SPEC.md) | Cienie, barwy dnia, znaki natury (`v0.5.53`–`v0.5.54`) | Bez kręgów na kałużach. Czeka na ocenę na telefonie |
| [HUNTING_SPEC.md](HUNTING_SPEC.md) | Łuk i polowanie (`v0.5.51`, `v0.5.59`) | Płoszenie przez hałas i wiatr tylko, jeśli Arek zechce |
| [WEATHER_DIFFICULTY_SPEC.md](WEATHER_DIFFICULTY_SPEC.md) | Pogoda jako główna trudność, trzy poziomy, zimne domy, zagrożenia w domach, 40 misji | Trzy poziomy trudności i upał (`v0.5.105`) | Reszta; kolejność w roadmapie (§4.3, kierunek od 2027-01-02) |
| [VISUAL_EFFECTS_SPEC.md](VISUAL_EFFECTS_SPEC.md) | Darmowe narzędzia do światła i efektów pogody, licencje | Deszcz, śnieg, mgła i błyskawice były wcześniej, własnym kodem | Grad, drganie powietrza w upale, falowanie traw. Raport radzi nie dołączać bibliotek. Licencji nie sprawdzaliśmy, bo niczego nie kopiujemy |
| [QUESTS_SPEC.md](QUESTS_SPEC.md) | Małe misje rodziny, ubrania na zimę | Dwanaście misji z kosztem i naprawą prowizoryczną (`v0.5.96`) | Warianty tekstu od pogody i miejsca, znaleziska na dworze |
| [VERTICAL_ACCESS_SPEC.md](VERTICAL_ACCESS_SPEC.md) | Piętra, poddasza, piwnice, łom | — |
| [INTERIORS_SPEC.md](../INTERIORS_SPEC.md) | Wnętrza domów | Stałe układy zastąpił generator |

## Pomysły, które mają już kilka raportów

- **Ciężka kontuzja i 2–3 dni w domu (Arek, 2027-01-01).** Jest: postój 1–5 dni i jego przebieg dzień po dniu ([WORLD_GENERATION.md](../WORLD_GENERATION.md) §8–§9), opieka nad chorym (FAMILY_MODEL §4), rany od wilka (ANIMAL_ENCOUNTER §5), Matka prowadzi przy rannym Ojcu (FOREST_HAZARDS §4). W grze od `v0.5.111`, razem z samotną wyprawą.
- **Dźwięk.** Wystarczy AUDIO_SPEC. Skąd wziąć nagrania i na jakiej licencji: roadmapa, krok 7.

## Nowy raport

1. Przeszukaj ten katalog. Zapytanie ma wymieniać, co już wiemy, i pytać tylko o resztę.
2. Zapisz odpowiedź jako `docs/<TEMAT>_SPEC.md` i dopisz wiersz tutaj. Pilnuje tego `tests/smoke.mjs`.
3. Zaktualizuj też kopię dla Arka w Claude Docs („Spis raportów”).

Poza raportami: [DEMO_I_ZAJAWKA.md](DEMO_I_ZAJAWKA.md) mówi, jak złożyć i wydać demo oraz jak nagrać zajawkę.
