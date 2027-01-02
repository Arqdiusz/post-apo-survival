# AGENTS.md — Zasady dla asystenta AI i Zespołu Agentów

## Obowiązkowa lektura

Przed rozpoczęciem pracy przeczytaj:

1. `ARCHITECTURE.md` — **punkt startowy**: mapa wszystkich modułów `js/`, kontrakty danych, niezmienniki i zasady oszczędnego „Biura AI”.
2. `PROJECT_BRIEF.md` — skrót projektu, kanon i aktualny milestone.
3. `docs/GAME_RULES.md` — **obowiązujące zasady gry**, decyzje Arka i historia wersji. Zmieniasz zasadę, zmień też ten plik.
4. `WORLD_GENERATION.md` — kanon świata, rodziny, pogody i pętli rozgrywki.
5. `STYLE_GUIDE.md` — styl graficzny i zasady budowy mapy.
6. `CODING_STANDARDS.md` — standardy programistyczne, architektura modułów ES6, wersjonowanie i workflow Git.
7. `TASKS.md` — lista zadań, zależności i kolejka wdrożeń.

## Organizacja pracy: Oszczędne „Biuro AI”

Projekt jest rozwijany w trybie modułowym z wyraźnym podziałem odpowiedzialności (szczegóły w `ARCHITECTURE.md` §4):

- **Główny Koordynator / Lead Architect (Czat Główny):**
  Zarządza architekturą, rozpisuje zadania w `TASKS.md`, weryfikuje testy i podejmuje decyzje projektowe. **Małe i średnie zmiany (1–3 pliki) wykonuje bezpośrednio**, bez powoływania osobnych subagentów.
- **Stała 3-osobowa ekipa (wyłącznie do dużych, niezależnych prac — reużywana, bez spawnowania jednorazowych wątków):**
  - **Agent 1: Inżynier Silnika i Fizyki (Engine & Physics):** `js/engine.js`, `js/weather.js`, `js/input.js`, matematyka kolizji, A*, Y-sorting i oświetlenie.
  - **Agent 2: Architekt Świata i Urbanistyki (World Builder):** `js/world.js`, `js/buildings.js`, `js/trees.js`, `js/ranchProps.js`, `js/wildlife.js`, ciągłość dróg i proceduralne POI.
  - **Agent 3: Projektant Rozgrywki i Wnętrz (Gameplay & Interiors):** `js/interiors.js`, `js/inventory.js`, `js/familyNeeds.js`, `js/ui.js`, `js/dialogue.js`, `js/save.js`.

## Zasady techniczne

- Podstawą kadru jest rozdzielczość logiczna `960×540`; na komputerze kadr poszerza się albo podwyższa do okna (Arek, `v0.5.130`), więc licz go z `W/H` albo `WORLD_CONFIG.viewW/viewH`, nigdy na sztywno. Zachowuj ostre skalowanie `nearest-neighbor` (1:1).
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

## Jakość przed tempem

Polecenie Arka z 2027-01-01: **nie spieszymy się, robimy powoli i dokładnie.** Poziom jak w studiu AAA, w wydaniu indie.

- Lepiej oddać jedną dopracowaną rzecz niż trzy szybkie. Gdy wynik jest słaby, popraw go przed pokazaniem.
- Zmianę wyglądu obejrzyj na zrzucie z gry, w rozmiarze telefonu Arka, zanim ją scalisz.
- Dłuższa praca nie znaczy więcej testów ani agentów. Zasady oszczędzania poniżej nadal obowiązują.
- Mów wprost, co jest niedokończone albo niesprawdzone na prawdziwym telefonie.

## Dokumentacja zawsze na bieżąco (obowiązkowe)

Polecenie Arka z 2027-01-01: **wszyscy muszą wszystko wiedzieć**, niezależnie od tego, kto pracuje. Zmiana bez wpisu w dokumentach jest nieskończona i nie wolno jej scalić. Dotyczy to także drobnych poprawek.

W tym samym pull requeście co kod:

| Plik | Co wpisać | Kiedy |
|---|---|---|
| `docs/GAME_RULES.md` | wiersz wersji w §4; zmienione zasady, decyzje Arka i liczby w §1–§2; nowy albo usunięty brak w §5 | zawsze |
| `docs/WORLD_V2_ROADMAP.md` | §4.3: co gotowe, co zostało, co czeka na ocenę Arka | zawsze |
| `docs/README.md` | spis raportów: co jest w grze, co zostało | zmiana pochodzi z raportu albo doszedł raport |
| `TASKS.md` | krótki wpis: o co prosił Arek, co zrobiono, co zostało | zawsze |
| `ARCHITECTURE.md` | wiersz w tabeli modułów | nowy plik w `js/` |
| `README.md`, `PROJECT_BRIEF.md`, ten plik | numer wersji | zawsze |

Decyzję albo życzenie Arka zapisujemy od razu, nawet gdy kod powstanie później. `node tests/smoke.mjs` sprawdza, czy bieżąca wersja jest we wszystkich tych plikach, czy żadna wersja nie została pominięta i czy każdy moduł ma opis. Treści wpisów test nie oceni, za nią odpowiada autor zmiany.

## Obowiązek finalizacji zadania (Workflow Git)

Każdy agent po ukończeniu powierzonego zadania ma bezwzględny obowiązek:
1. Zaktualizować stałą `GAME_VERSION` w kodzie (przy zmianach w grze; wyświetlaną w lewym dolnym rogu ekranu).
2. Zaktualizować dokumenty według tabeli powyżej.
3. Zweryfikować kod według zasad testowania poniżej.
4. Zacommitować zmiany z czytelnym komunikatem. Wątki projektu pracują na własnej gałęzi i scalają przez pull request (patrz „Scalanie zmian”).
5. Pozostawić krótki, zrozumiały raport końcowy według szablonu z `TASKS.md`.

## Testy: tyle, ile trzeba

Ustalone z Arkiem 2026-12-31. Testy nie mogą zjadać zasobów bez powodu.

1. **Każda zmiana:** `node tests/smoke.mjs` raz, na końcu pracy (kilka sekund, bez przeglądarki).
2. **Zmiana wyglądu lub sterowania:** dodatkowo jeden pasujący scenariusz, np. `node tests/playthrough.mjs home`. Dostępne: `desktop` (WSAD i klik), `home` (dom, mebel, nocleg, F5), `axe` (siekiera w ręku i rąbanie), `evening` (pierwszy wieczór, pogoda w panelu), `night` (noc na dworze, senne Dziecko), `floors` (poddasze i piwnica), `risk` (łom, szczelina, śmierć Dziecka i „Zły sen”), `stop` (postój w drodze, menu szopy, pogoda wokół domu), `searched` (obiekty po przeszukaniu), `dream` („Zły sen” i nowa gra), `lesson`, `lessonkeys`, `lessonpad` (pierwsza lekcja polowania: dotyk, klawiatura, joystick), `crawl` (Dziecko w aucie i zawalonej szopie, odgruzowanie), `hints` (podpowiedzi sterowania), `notes` (teksty z krzyżykiem), `known` („znam już drogę”, podwórze), `guitar` (gitara w salonie i granie w Postoju), `demo` (wersja demo i plansza końcowa), `window` (okno komputera inne niż 16:9), `clothes` (małe misje: kurtka, buty, dach), `searchcards` (karty wyboru przy aucie, ciężarówce, skrzyniach i kontenerze), `halfshed` (szopa leżąca w połowie, wygięty łom), `nights` (ciepła noc i załamanie pogody we śnie), `music` (muzyka co jakiś czas), `sound` (wiatr, kroki, drzwi, deszcz, głośność i wyciszenie), `phone` (dotyk i joystick na emulowanym telefonie). Pełna lista: `tests/playthrough.mjs`.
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

Aktualna wersja gry to **`v0.5.131`** (`tests/smoke.mjs`: `100 OK, 0 FAIL`). Co weszło w której wersji: `docs/GAME_RULES.md` §4. Następne zadania i decyzje do podjęcia: `docs/WORLD_V2_ROADMAP.md` §4.3.

Zgłoszenie „test 1234” odtworzysz adresem `index.html?test=1234` (kasuje bieżącą grę; `js/testScenario.js`).

Przed większym krokiem **najpierw przeszukaj `docs/README.md` i raporty, które Arek już dostarczył**. Jeśli czegoś w nich brakuje, przygotuj krótkie zapytanie do Perplexity tylko o to, a wklejony raport zapisz w `docs/` (zasady: `docs/WORLD_V2_ROADMAP.md` §4.4).
