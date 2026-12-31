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

## Aktualna architektura (`v0.4.1`)

- `index.html` — punkt wejścia, pętla gry, HUD, Menu/Pauza, responsywny layout desktop/mobile (`65%/35%` w pionie) i prolog.
- `js/engine.js` — kolizje (OBB, koła, odcinki), sortowanie głębi DAG oraz pathfinding A* + `snapTargetToWalkable`.
- `js/world.js` — jeden zunifikowany, deterministyczny generator terenu (`Bayer 4×4`, ukośne pola pod skosem rancza `0.27`, ciągła szosa i droga gruntowa C2, lasy-klastry, helper `blendPoiGround`).
- `js/buildings.js`, `js/ranchProps.js`, `js/trees.js` — zabudowa rancza (~80°), rekwizyty, ogrodzenie z bramami, sterty opału i organiczne korony drzew/krzaków.
- `js/family.js` — 3-osobowa rodzina (Ojciec, Matka, Dziecko), podążanie po śladzie lidera (*breadcrumb trail*) i 3 warianty sylwetek.
- `js/interiors.js` — wnętrza w Stylu B (`-3.5°`, wysoka północna ściana 3D bez zasłaniania, niskie cokoły działowe, Aktywny Pokój z półmrokiem, 6 deterministycznych wariantów + BFS, wielokondygnacyjność `floors`).
- `js/inventory.js`, `js/familyNeeds.js` — 6 ogólnych pul zasobów (`food`, `water`, `wood`, `meds`, `fuel`, `parts`), realistyczny loot per pokój, mikro-eventy `[E] Przeszukaj`, miękki udźwig, ukryte potrzeby `0–100`, 4-etapowa choroba, wbudowana siekiera Ojca i gotowanie Matki.
- `js/weather.js`, `js/wildlife.js` — rozregulowany klimat bez pór roku (9 typów, lekki deszczyk, MEGA ulewa i gęsta mgła z kręgiem widoczności, zegar gry) + ptaki i płochliwe jelenie.
- `js/dialogue.js`, `js/floatingText.js`, `js/input.js`, `js/ui.js`, `js/save.js` — dymki *Robin Hood* (stos LIFO `4/4..1/4`, `visibleRect` na mobile, Kronika), unoszący się tekst lootu, wymienne WASD + click-to-move + `Dotyk / Pad`, panel `Plecak [Tab]` (4 zakładki) i autozapis `localStorage`.
- `docs/` — pełne specyfikacje (`RESEARCH_BRIEF.md`, `WEATHER_SPEC.md`, `EVENTS_SPEC.md`, `FAMILY_MODEL_SPEC.md`, `WORLD_GEN_SPEC.md`, `RESOURCE_ECONOMY_SPEC.md`, `UI_CONTROLS_SPEC.md`) oraz `INTERIORS_SPEC.md`.

## Aktualny etap

Ukończono: **Milestone 1 (Dom i wnętrza T1–T5 + Styl B)**, **Milestone 2 (Zunifikowany świat, pogoda, natura, dymki, autozapis)** oraz **Milestone 3 (A* click-to-move, MEGA ulewa i mgła, Opał + siekiera Ojca, potrzeby i gotowanie Matki, panel `[Tab]` z Kroniką, pauza i Menu)**.

Najbliższe kroki (Fala 4B / `v0.5.0`):
1. Mechanika „Złego snu” Ojca/Matki (powrót do ostatniego bezpiecznego odpoczynku zamiast permanentnej śmierci).
2. Turowy tryb groźnych spotkań (zwierzę / człowiek) wg przyszłego `docs/ENCOUNTERS_TURN_SPEC.md`.
3. Proceduralne lokacje (POI klas A/B/C) wzdłuż dróg poza ranczem `(0,0)`.

## Otwarte decyzje

Nie rozstrzygaj ich samodzielnie. Zapytaj użytkownika, jeśli zadanie zależy od odpowiedzi.

- Czy choroba dziecka rozwija się przez 1–2 dni, czy jest widoczna od razu?
- Czy rodzinę można rozdzielić na krótko?
- Czy istnieje stały cel podróży, czy to czysty sandbox?
- Czy śmierć jest permanentna?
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
