# AGENTS.md — Zasady dla asystenta AI i Zespołu Agentów

## Obowiązkowa lektura

Przed rozpoczęciem pracy przeczytaj:

1. `PROJECT_BRIEF.md` — skrót projektu i aktualny milestone.
2. `WORLD_GENERATION.md` — kanon świata, rodziny, pogody i pętli rozgrywki.
3. `STYLE_GUIDE.md` — styl graficzny i zasady budowy mapy.
4. `CODING_STANDARDS.md` — standardy programistyczne, architektura modułów ES6, wersjonowanie i workflow Git.
5. `TASKS.md` — lista zadań, zależności i kolejka wdrożeń.

## Organizacja pracy: Zespół Wielu Agentów

Projekt jest rozwijany w trybie wieloagentowym. Każdy wątek AI przyjmuje jedną z poniższych ról i nie wychodzi poza swoje kompetencje:

- **Główny Koordynator / Lead Architect (Czat Główny):**
  Zarządza architekturą, rozpisuje zadania w `TASKS.md`, weryfikuje raporty i podejmuje decyzje projektowe.
- **Agent 1: Inżynier Silnika i Fizyki (Engine & Physics):**
  Odpowiada za `js/engine.js`, matematykę kolizji (OBB, odcinki, koła), jednolity Y-sorting bytów, płynne ślizganie się postaci po przeszkodach oraz bufor stóp przy ścianach.
- **Agent 2: Architekt Świata i Urbanistyki (World Builder):**
  Odpowiada za `js/world.js`, `js/buildings.js`, `js/trees.js`, ciągłość dróg między chunkami, logiczny układ działek, bramy, furtki oraz kategoryzację roślinności.
- **Agent 3: Projektant Rozgrywki i Wnętrz (Gameplay & Interiors):**
  Odpowiada za `js/interiors.js`, `js/inventory.js`, obsługę akcji `[E] Wejdź`, stany lokacji, przeszukiwanie mebli i pętlę przetrwania rodziny.

## Zasady techniczne

- Zawsze zachowuj rozdzielczość logiczną `960×540` i ostre skalowanie `nearest-neighbor` (1:1).
- Nie zmieniaj kąta kamery (~80° z lotu ptaka) ani palety barw opisanej w `STYLE_GUIDE.md`.
- Budynki, drogi i elementy podwórza muszą być dopasowane kątowo do sieci dróg (zachowujemy ukośny charakter świata).
- Nie powiększaj sztucznie postaci — trzymaj mikro-skalę A1 (~8 px) pasującą do oddalonej mapy i drzwi wejściowych.
- Wprowadzaj zmiany małymi krokami i nie usuwaj działającego sterowania (WASD/Strzałki + joystick 360°).
- Przestrzegaj separacji modułów w katalogu `js/`. Nie twórz monolitu w `index.html`.
- Nowe elementy świata muszą być deterministyczne: ten sam seed i współrzędne zawsze dają ten sam chunk.
- Generowanie świata nie może tworzyć widocznych szwów na granicach chunków.
- Nie dodawaj frakcji, zombie ani mutantów.
- Nie zmieniaj kanonu pogody, rodziny ani celu podróży bez wyraźnej decyzji użytkownika.
- Nie rozstrzygaj samodzielnie otwartych decyzji z `PROJECT_BRIEF.md`.

## Obowiązek finalizacji zadania (Workflow Git)

Każdy agent po ukończeniu powierzonego zadania ma bezwzględny obowiązek:
1. Zaktualizować stałą `GAME_VERSION` w kodzie (wyświetlaną w lewym dolnym rogu ekranu).
2. Zacommitować zmiany z czytelnym komunikatem.
3. Scalić zmiany do gałęzi `main` i wypchnąć na zdalne repozytorium (`git push origin main`).
4. Pozostawić krótki raport końcowy według szablonu z `TASKS.md`.

## Aktualny milestone

Najbliższy etap to wejście do głównego domu i system wnętrz: wyzwalacz przy drzwiach, płynne przejście, stan lokacji (`locationId`, `seed`, pozycja powrotu), wnętrze z 5 pokojami i późniejsze przeszukiwanie mebli.
