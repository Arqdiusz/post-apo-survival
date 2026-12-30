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

## Aktualna architektura

- `index.html` — działająca gra, pętla renderowania, rodzina, sterowanie i interfejs.
- `js/world.js` — deterministyczne chunki, generator terenu, cache i kamera.
- `WORLD_GENERATION.md` — pełny kanon świata.
- `STYLE_GUIDE.md` — zasady grafiki i budowy mapy.
- `AGENTS.md` — techniczne ograniczenia pracy z kodem.

Chunk `(0,0)` zawiera ręcznie zbudowane ranczo. Kolejne obszary są generowane proceduralnie. Kamera centruje lidera rodziny, a świat nie ma twardej granicy ekranu.

## Aktualny etap

Najbliższy milestone to **wejście do głównego domu i system wnętrz**.

Kolejność prac:

1. Wyzwalacz przy drzwiach i płynne przejście z przyciemnieniem.
2. Stan lokacji: `locationId`, `seed`, pozycja powrotu.
3. Wnętrze z 5 pokojami w klimacie lat 90.
4. Proceduralny układ wnętrz i zapamiętywanie stanu.
5. Przeszukiwanie mebli i prosty ekwipunek.

Dopiero po tym warto rozbudowywać potrzeby rodziny, choroby, pogodę i lokalną eksplorację.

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
