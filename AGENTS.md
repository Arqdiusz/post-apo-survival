# AGENTS.md — Zasady dla asystenta AI i Zespołu Agentów

## Obowiązkowa lektura

Przed rozpoczęciem pracy przeczytaj:

1. `ARCHITECTURE.md` — **punkt startowy**: mapa wszystkich modułów `js/`, kontrakty danych, niezmienniki i zasady oszczędnego „Biura AI”.
2. `PROJECT_BRIEF.md` — skrót projektu, kanon i aktualny milestone.
3. `WORLD_GENERATION.md` — kanon świata, rodziny, pogody i pętli rozgrywki.
4. `STYLE_GUIDE.md` — styl graficzny i zasady budowy mapy.
5. `CODING_STANDARDS.md` — standardy programistyczne, architektura modułów ES6, wersjonowanie i workflow Git.
6. `TASKS.md` — lista zadań, zależności i kolejka wdrożeń.

## Organizacja pracy: Oszczędne „Biuro AI”

Projekt jest rozwijany w trybie modułowym z wyraźnym podziałem odpowiedzialności (szczegóły w `ARCHITECTURE.md` §4):

- **Główny Koordynator / Lead Architect (Czat Główny):**
  Zarządza architekturą, rozpisuje zadania w `TASKS.md`, weryfikuje testy i podejmuje decyzje projektowe. **Małe i średnie zmiany (1–3 pliki) wykonuje bezpośrednio**, bez powoływania osobnych subagentów.
- **Stała 3-osobowa ekipa (wyłącznie do dużych, niezależnych prac — reużywana, bez spawnowania jednorazowych wątków):**
  - **Agent 1: Inżynier Silnika i Fizyki (Engine & Physics):** `js/engine.js`, `js/weather.js`, `js/input.js`, matematyka kolizji, A*, Y-sorting i oświetlenie.
  - **Agent 2: Architekt Świata i Urbanistyki (World Builder):** `js/world.js`, `js/buildings.js`, `js/trees.js`, `js/ranchProps.js`, `js/wildlife.js`, ciągłość dróg i proceduralne POI.
  - **Agent 3: Projektant Rozgrywki i Wnętrz (Gameplay & Interiors):** `js/interiors.js`, `js/inventory.js`, `js/familyNeeds.js`, `js/ui.js`, `js/dialogue.js`, `js/save.js`.

## Zasady techniczne

- Zawsze zachowuj rozdzielczość logiczną `960×540` i ostre skalowanie `nearest-neighbor` (1:1).
- Nie zmieniaj kąta kamery (~80° z lotu ptaka) ani palety barw opisanej w `STYLE_GUIDE.md`.
- Budynki, drogi i elementy podwórza muszą być dopasowane kątowo do sieci dróg (zachowujemy ukośny charakter świata).
- Nie powiększaj sztucznie postaci — trzymaj mikro-skalę A1 (~8 px) pasującą do oddalonej mapy i drzwi wejściowych.
- Wprowadzaj zmiany małymi krokami i nie usuwaj działającego sterowania (WASD/Strzałki + click-to-move + tryb `Dotyk / Pad`).
- Przestrzegaj separacji modułów w katalogu `js/`. Nie twórz monolitu w `index.html`.
- Nowe elementy świata muszą być deterministyczne: ten sam seed i współrzędne zawsze dają ten sam chunk (zero `Math.random()`).
- Generowanie świata nie może tworzyć widocznych szwów na granicach chunków.
- Nie dodawaj frakcji, zombie ani mutantów.
- Nie zmieniaj kanonu pogody, rodziny ani celu podróży bez wyraźnej decyzji użytkownika.
- Nie rozstrzygaj samodzielnie otwartych decyzji z `PROJECT_BRIEF.md`.

## Obowiązek finalizacji zadania (Workflow Git)

Każdy agent po ukończeniu powierzonego zadania ma bezwzględny obowiązek:
1. Zaktualizować stałą `GAME_VERSION` w kodzie (przy zmianach w grze; wyświetlaną w lewym dolnym rogu ekranu).
2. Zweryfikować kod (`node --check js/*.js` oraz `node tests/smoke.mjs` po jego dodaniu).
3. Zacommitować zmiany z czytelnym komunikatem i wypchnąć na `origin main`.
4. Pozostawić krótki, zrozumiały raport końcowy według szablonu z `TASKS.md`.

## Aktualny milestone

Aktualna wersja gry to **`v0.5.7`** (`tests/smoke.mjs`: `18 OK, 0 FAIL`). Ukończone: porządkowanie fundamentów (Etapy 1–4) oraz World V2 etapy **`W2.0`–`W2.3b`** i domknięcie pętli przetrwania (**`S2`**: „Zły sen”, nowa mapa w każdej grze, wczytywanie terenu w tle, lokalny CSS). **Następne zadanie w kolejce:** **`W2.4`** z `docs/WORLD_V2_ROADMAP.md` (*Dwa stany wizualne obiektów: Przed / Po przeszukaniu*), a następnie `W2.5`, `W2.6`, pomysły z §4.1 roadmapu oraz Milestone 5 (`v0.6.0`: spotkania turowe `docs/ENCOUNTERS_TURN_SPEC.md`).
