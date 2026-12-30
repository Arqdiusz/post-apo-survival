# AGENTS.md — Zasady dla asystenta AI

## Obowiązkowa lektura

Przed rozpoczęciem pracy przeczytaj:

1. `PROJECT_BRIEF.md` — skrót projektu i aktualny milestone.
2. `WORLD_GENERATION.md` — kanon świata, rodziny, pogody i pętli rozgrywki.
3. `STYLE_GUIDE.md` — styl graficzny i zasady budowy mapy.
4. `CODING_STANDARDS.md` — standardy programistyczne, architektura modułów ES6, wersjonowanie i workflow Git.

## Zasady techniczne

- Zawsze zachowuj rozdzielczość logiczną `960×540` i ostre skalowanie `nearest-neighbor` (1:1).
- Nie zmieniaj kąta kamery (~80° z lotu ptaka) ani palety barw opisanej w `STYLE_GUIDE.md`.
- Budynki, drogi i elementy podwórza muszą być dopasowane kątowo do sieci dróg.
- Nie powiększaj sztucznie postaci — trzymaj smukłe proporcje pasujące do oddalonej mapy.
- Wprowadzaj zmiany małymi krokami i nie usuwaj działającego sterowania (WASD/Strzałki + joystick 360°).
- Rozwijaj `index.html` dla rozgrywki i interfejsu, a logikę świata w `js/world.js`. Nie przenoś kodu bez potrzeby.
- Nowe elementy świata muszą być deterministyczne: ten sam seed i współrzędne zawsze dają ten sam chunk.
- Generowanie świata nie może tworzyć widocznych szwów na granicach chunków.
- Nie dodawaj frakcji, zombie ani mutantów.
- Nie zmieniaj kanonu pogody, rodziny ani celu podróży bez wyraźnej decyzji użytkownika.
- Nie rozstrzygaj samodzielnie otwartych decyzji z `PROJECT_BRIEF.md`.

## Aktualny milestone

Najbliższy etap to wejście do głównego domu i system wnętrz: wyzwalacz przy drzwiach, płynne przejście, stan lokacji (`locationId`, `seed`, pozycja powrotu), wnętrze z 5 pokojami i późniejsze przeszukiwanie mebli.
