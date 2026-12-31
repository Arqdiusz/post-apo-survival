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
2. Zweryfikować kod według zasad testowania poniżej.
3. Zacommitować zmiany z czytelnym komunikatem. Wątki projektu pracują na własnej gałęzi i scalają przez pull request (patrz „Scalanie zmian”).
4. Pozostawić krótki, zrozumiały raport końcowy według szablonu z `TASKS.md`.

## Testy: tyle, ile trzeba

Ustalone z Arkiem 2026-12-31. Testy nie mogą zjadać zasobów bez powodu.

1. **Każda zmiana:** `node tests/smoke.mjs` raz, na końcu pracy (kilka sekund, bez przeglądarki).
2. **Zmiana wyglądu lub sterowania:** dodatkowo jeden pasujący scenariusz, np. `node tests/playthrough.mjs home`. Dostępne: `desktop` (WSAD i klik), `home` (dom, mebel, nocleg, F5), `floors` (poddasze i piwnica), `risk` (łom, szczelina, śmierć Dziecka i „Zły sen”), `stop` (postój w drodze, menu szopy, pogoda wokół domu), `searched` (obiekty po przeszukaniu), `dream` („Zły sen” i nowa gra), `phone` (dotyk i joystick na emulowanym telefonie).
3. **Przed większą wersją (np. `v0.6.0`):** całe `node tests/playthrough.mjs` (około minuty), a potem kilka minut gry na prawdziwym telefonie. Emulacja nie zastąpi oceny palcem ani płynności na prawdziwym sprzęcie.

Po nieudanym teście powtarzaj tylko to, co nie przeszło.

## Scalanie zmian

Ustalone z Arkiem 2026-12-31.

1. Scalamy bez pytania, gdy szybkie testy przechodzą i gra uruchamia się bez błędów. Bez długiego przeglądu i bez dodatkowych testów ponad zasady powyżej.
2. Drobne uwagi trafiają na listę w `TASKS.md` i robimy je paczkami po 3–6.
3. Na zgodę Arka czekają tylko zmiany zasad gry. Stare zapisy można porzucić, gdy przeszkadzają w rozwoju (Arek może zaczynać od nowa), ale nie psujemy ich bez powodu.

## Dobór modelu: oszczędzamy zasoby

- **Opus 5.6** tylko tam, gdzie naprawdę potrzeba mocy: architektura, wydajność, generatory, projekt nowych systemów (np. spotkania turowe), trudne błędy.
- **Lżejszy model (Sonnet)** do prostszych zmian: teksty, drobny wygląd, liczby balansu, dokumentacja.
- Bez subagentów przy zmianach w 1–3 plikach. Szczegóły w `ARCHITECTURE.md` §4.

## Aktualny milestone

Aktualna wersja gry to **`v0.5.25`** (`tests/smoke.mjs`: `33 OK, 0 FAIL`). Ukończone: porządkowanie fundamentów (Etapy 1–4) oraz World V2 etapy **`W2.0`–`W2.3b`** i domknięcie pętli przetrwania (**`S2`**: „Zły sen”, nowa mapa w każdej grze, wczytywanie terenu w tle, lokalny CSS) oraz **`W2.4`** (wygląd obiektów po przeszukaniu) i **`W2.4b`** (generator pomieszczeń i budynków) oraz **`W2.4c`** (odmiany mebli, piętra, poddasza, piwnice), a także naprawa chodzenia po kliknięciu (`v0.5.11`). Ukończone jest też **`W2.4d`** (łom, szczeliny dla Dziecka, zapis tylko przy odpoczynku, świat po „Złym śnie”). Ukończone jest też **`W2.5`** (ciemne noce, światło tylko ze źródeł, agregaty na Paliwo). **Następne zadanie w kolejce:** patrz `docs/WORLD_V2_ROADMAP.md` §4.3 (zdarzenia na postoju, `W2.6`, mapa podróży), potem Milestone 5 (`v0.6.0`: spotkania turowe `docs/ENCOUNTERS_TURN_SPEC.md`).

Przed większym krokiem przygotuj Arkowi zapytanie do Perplexity, a wklejony raport zapisz w `docs/` (zasady: `docs/WORLD_V2_ROADMAP.md` §4.4).
