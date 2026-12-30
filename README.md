# Post-Apo Road Trip (roboczy tytuł: Greenland 2 Ranch)

Prosta, przeglądarkowa gra survivalowa w czystym HTML5 Canvas + JavaScript, utrzymana w wysokim ujęciu z lotu ptaka (~80°) i ostrym pixel arcie 1:1.

## Stan projektu
- **Wersja:** `v0.3` (świat zewnętrzny + sterowana 3-osobowa rodzina)
- **Rozdzielczość logiczna:** `960×540` (skalowanie CSS `image-rendering: pixelated` bez wygładzania)
- **Plik startowy:** `index.html`

## Sterowanie
- **Komputer:** `WASD` lub `Strzałki`
- **Telefon / mysz:** wirtualny joystick 360° w lewym dolnym rogu

## Kierunek projektu (Roadmapa)
1. [x] Ustalenie stylu graficznego i skali świata (`960×540`, ~80° z lotu ptaka)
2. [x] Dopasowanie zabudowy rancza do kąta dróg
3. [x] Smukłe, czytelne sylwetki 3-osobowej rodziny z animacją chodu
4. [ ] Wejście do głównego domu: przyciemnienie świata, płynne przejście, 5-pokojowe wnętrze (lata 90.)
5. [ ] Proceduralne generowanie wnętrz i zapamiętywanie stanu lokacji (ID / seed)
6. [ ] Przeszukiwanie mebli i prosty ekwipunek (konserw, wody, bandaży)
7. [ ] Kolejne lokacje wzdłuż nieskończonej drogi (road trip)

## Zasady pracy nad kodem
- Po każdej działającej zmianie rób mały commit.
- Zawsze sprawdzaj styl w `STYLE_GUIDE.md` przed modyfikacją rysowania świata lub postaci.
- Do podglądu na telefonie włącz **GitHub Pages** (*Settings → Pages → Deploy from branch → main / root*).
