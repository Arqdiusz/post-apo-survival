# PROJECT_BRIEF — Post-Apo Road Trip

Ten plik jest skróconą instrukcją dla nowych czatów i asystentów AI. Przed rozpoczęciem pracy przeczytaj także `AGENTS.md`, `WORLD_GENERATION.md` i `STYLE_GUIDE.md`.

## Czym jest projekt

`Post-Apo Road Trip` to przeglądarkowa gra survivalowa w HTML5 Canvas i JavaScript. Gracz prowadzi trzyosobową rodzinę przez świat po „Sprawdzeniu” Matki Ziemi — globalnym resecie, po którym natura odzyskała przestrzeń, a ludzkość przestała być gatunkiem dominującym.

To nie horror, strzelanka ani gra o budowaniu bazy. To spokojna, melancholijna podróż o przetrwaniu, planowaniu i rodzinie.

## Kanon — nie zmieniaj bez decyzji użytkownika

- Brak frakcji, zombie i mutantów.
- Są tylko pojedynczy ludzie, zwierzęta, opuszczone miejsca i pogoda.
- Gramy Ojcem, Matką i Dzieckiem jako jedną grupą.
- Matka jest badaczką pogody. Jej wiedza daje uważność, nie pewną prognozę.
- Dziecko jest pomocnikiem i obciążeniem jednocześnie. Nie jest escort mission.
- Pogoda jest głównym antagonistą.
- Rytm świata: front — okno — front. Okno pogodowe trwa 6–12 godzin.
- Choroby i osłabienie wymuszają postoje trwające 1–5 dni.
- Postój odblokowuje lokalną eksplorację okolicy.
- Zasoby są ograniczone i nie respawnują się.
- Pojazdy i kryjówki są tymczasowe. Nie ma stałej bazy.
- Główny cel to przetrwanie. Legenda o odradzającej się cywilizacji jest opcjonalna.
- Kamera pozostaje wysoka (~80°). Przybliżenia tylko we wnętrzach i wydarzeniach.
- Gra ma chillować, bez grindu.

## Ton i styl

- Cisza, samotność, melancholia i spokój.
- Świat jest piękny, ale obojętny. Natura jest ogromna, rodzina mała.
- Paleta: wyblakłe zielenie, szarości, brązy, rdza i ciepłe światło w oknach.
- Pixel art 1:1, rozdzielczość `960×540`, skalowanie nearest-neighbor.
- Bez minimapy z ikonami. Jest mapa, kompas i pamięć.

## Aktualna architektura (`v0.5.29`)

- `index.html` (~100 linii) — minimalistyczny szkielet HTML/CSS + `<script type="module" src="./js/game.js">` (z dyskretnym, zwijanym Panelem Testowym Dev w Menu `☰`).
- `js/game.js`, `js/hud.js`, `js/interactions.js` — główna pętla `update`/`render` i inicjalizacja świata, kontroler DOM HUD/Menu/Pauzy/skrótów/Dev oraz kontroler interakcji (`[E]` i klikanie bezpośrednio na podświetlone obiekty, przeszukiwanie, mikro-eventy).
- `tests/smoke.mjs` — automatyczny test dymny (`node tests/smoke.mjs`, kilka sekund: składnia, importy, brak `Math.random()`, A*, świat/POI bez szwów, BFS wnętrz, udźwig, światło, zapis).
- `js/worldCondition.js` — odmiana świata po przeczekanej pogodzie (podtopienia, śnieg).
- `js/searchedLook.js` — wygląd obiektów po przeszukaniu (otwarte, puste) i znikające drewno.
- `js/engine.js` — kolizje (OBB, koła, odcinki), sortowanie głębi DAG oraz pathfinding A* + `snapTargetToWalkable`.
- `js/world.js` — jeden zunifikowany, deterministyczny generator terenu (`Bayer 4×4`, ukośne pola pod skosem rancza `0.27`, ciągła szosa i droga gruntowa C2, lasy-klastry, helper `blendPoiGround`) oraz generator proceduralnych POI w otwartym świecie (przydrożne domy-schronienia, wraki, kontenery, skrzynie, sterty opału).
- `js/buildings.js`, `js/ranchProps.js`, `js/trees.js` — zabudowa rancza i domów-schronień (~80°), rekwizyty, ogrodzenie z bramami, sterty opału i organiczne korony drzew/krzaków.
- `js/family.js` — 3-osobowa rodzina (Ojciec, Matka, Dziecko), podążanie po śladzie lidera (*breadcrumb trail*) i 3 warianty sylwetek.
- `js/interiors.js` — wnętrza w Stylu B (`-3.5°`, wysoka północna ściana 3D bez zasłaniania, niskie cokoły działowe, Aktywny Pokój z półmrokiem, układ z generatora `js/interiorPlan.js` + BFS, wielokondygnacyjność `floors`, działa dla każdego domu na mapie).
- `js/inventory.js`, `js/familyNeeds.js` — 6 ogólnych pul zasobów (`food`, `water`, `wood`, `meds`, `fuel`, `parts`), 3 progi miękkiego udźwigu (`57 kg`), realistyczny loot per pokój, mikro-eventy `[E] Przeszukaj`, ukryte potrzeby `0–100`, 4-etapowa choroba, wbudowana siekiera i latarka Ojca (`[F]`), pochodnia z opału i gotowanie Matki.
- `js/weather.js`, `js/wildlife.js` — rozregulowany klimat bez pór roku (9 typów, 2× dłuższy dzień, płynna rampa mgły → mleko, MEGA ulewa, noc, stożek latarki z rozproszeniem `backscatter` we mgle, krąg pochodni i znaczniki zmysłowe do POI) + ptaki i płochliwe jelenie.
- `js/dialogue.js`, `js/floatingText.js`, `js/input.js`, `js/ui.js`, `js/save.js` — dymki *Robin Hood* (stos LIFO `4/4..1/4`, `visibleRect` na mobile, Kronika), unoszący się tekst lootu, wymienne WASD + click-to-move + `Dotyk / Pad`, panel `Rodzina [Tab]` (4 zakładki z ikonami SVG i wyrzucaniem zasobów) i autozapis `localStorage`.
- `docs/` — pełne specyfikacje (`RESEARCH_BRIEF.md`, `WEATHER_SPEC.md`, `EVENTS_SPEC.md`, `FAMILY_MODEL_SPEC.md`, `WORLD_GEN_SPEC.md`, `RESOURCE_ECONOMY_SPEC.md`, `UI_CONTROLS_SPEC.md`, `ENCOUNTERS_TURN_SPEC.md`, `VISIBILITY_CARRY_SPEC.md`) oraz `INTERIORS_SPEC.md`.

## Aktualny etap

Ukończono: **Milestone 1 (Dom i wnętrza T1–T5 + Styl B)**, **Milestone 2 (Zunifikowany świat, pogoda, natura, dymki, autozapis)**, **Milestone 3 (A*, MEGA ulewa/mgła, Opał + siekiera, potrzeby i gotowanie, `[Tab]` + pauza/Menu)** oraz **Milestone 4 (Otwarty świat pełen POI, 2× dłuższy dzień, płynna rampa mgły, 3 progi udźwigu, latarka Ojca `[F]` z fizyką mgły i pochodnia)**.

Domknięto też pętlę przetrwania (`v0.5.7`, zadanie S2 w `TASKS.md`).

Najbliższe kroki (po `W2.6`, Milestone 5 / `v0.6.0`):
1. Turowy tryb groźnych spotkań (zwierzę / człowiek) wg `docs/ENCOUNTERS_TURN_SPEC.md`.
2. Dalsze rozbudowywanie świata drogi (specjalne lokacje i zdarzenia fabularne).

## Decyzje podjęte

- **Śmierć nie jest permanentna** (Arek, 2026-12-31): zerowe zdrowie uruchamia „Zły sen” i powrót do ostatniego noclegu. Świat poznany przed odpoczynkiem zostaje, odkryty dopiero we śnie powstaje na nowo.
- **Zapis tylko przy odpoczynku pod dachem** (Arek, 2026-12-31): bez autozapisu i zapisu ręcznego. Szopa i stodoła liczą się jako dach, postój w drodze nie. Szopy nie mają wnętrz, tylko zbliżenie i menu.
- **Dziecko w szczelinie** (Arek, 2026-12-31): zwykle kończy się na zadrapaniach leczonych Lekami; śmierć jest rzadka i możliwa tylko po przestrodze Matki i drugim potwierdzeniu. Łom rodzina ma od początku.

## Otwarte decyzje

Nie rozstrzygaj ich samodzielnie. Zapytaj użytkownika, jeśli zadanie zależy od odpowiedzi.

- Czy choroba dziecka rozwija się przez 1–2 dni, czy jest widoczna od razu?
- Czy rodzinę można rozdzielić na krótko?
- Czy istnieje stały cel podróży, czy to czysty sandbox?
- Czy legenda o odradzającej się cywilizacji pojawi się w kampanii, czy pozostanie plotką?

## Zasady pracy

- Najpierw ustal, czy zadanie dotyczy świata, renderowania, postaci, interfejsu czy zawartości lokacji.
- Zmieniaj najmniejszy potrzebny fragment kodu.
- Nie przepisuj `index.html` bez potrzeby.
- Logikę świata rozwijaj w `js/world.js`.
- Nie usuwaj sterowania WASD, strzałkami ani joystickiem.
- Nie zmieniaj palety, kamery ani proporcji postaci bez polecenia.
- Po każdej działającej zmianie rób mały commit.
- Przy większym zadaniu najpierw przedstaw krótki plan, potem wdrażaj zmiany.
