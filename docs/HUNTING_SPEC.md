# HUNTING_SPEC.md — łuk i polowanie w najmniejszym zakresie

**Projekt:** Post-Apo Road Trip  
**Typ:** specyfikacja projektowa  
**Zakres:** jedna mechanika łuku, bez nowych zasobów i bez rozwoju systemu  
**Zgodność:** `docs/GAME_RULES.md` ma pierwszeństwo przed tym raportem.

## 1. Zasada naczelna

Polowanie jest **dodatkiem do przeszukiwania domów**, nie alternatywą dla niego. Łuk pojawia się jako przedmiot fabularny w pierwszym aucie albo szopie po drodze, razem z lekcją polowania (decyzja Arka, `v0.5.59`; raport zakładał pierwszy przeszukany dom) i zostaje z rodziną do końca gry. Gracz widzi zwierzę, dotyka go i wybiera jedyną akcję: **„Poluj”**. Nie ma celownika, ekwipunku strzał ani osobnego ekranu.

Jedna próba to jedna decyzja: czy warto zatrzymać rodzinę, stracić czas i zmęczyć Ojca dla szansy na 2–3 porcje Jedzenia.

## 2. Czego uczą inne gry

| Gra | Konkretna lekcja | Co robimy inaczej |
|---|---|---|
| The Long Dark | Strzał zużywa stan broni, amunicję i czas; wraz z wprawą rośnie nie siła, lecz niezawodny zasięg [web:17]. | Każda próba kosztuje 30 min i zmęczenie Ojca. Wprawa poprawia celność, nie dodaje nowych rodzajów broni. |
| NEO Scavenger | Trapping daje niemal niekończone mięso z lasu za cenę sznurka, przez co wypiera inne źródła jedzenia [web:14]. | Zero sideł i wnyków. Maksymalnie jedno spotkanie dziennie i szansa 75%, że w ogóle się pojawi. |
| This War of Mine | Dwie pułapki i ogród potrafią wykarmić całą grupę, zdejmując presję z przeszukiwania [web:2]. | Polowanie nie może stać się stałym źródłem. Daje średnio 0,45–1,01 porcji na dobę. |
| Don't Starve | Polowanie na Koalefanta wymaga 6–12 śladów, a deszcz może urwać trop; to ceremonia, nie szybka akcja [web:18]. | Rezygnujemy z łańcucha tropów. Zwierzę po prostu jest na mapie i da się je zauważyć. |
| The Oregon Trail | Można zabić wiele zwierząt, ale do woza wraca najwyżej 100 funtów mięsa; nadmiar przepada, a polowanie zjada dzień [web:32][web:44]. | Twardy limit to jedno zwierzę i 2–3 porcje. Nie ma magazynowania mięsa ani polowania „na zapas”. |

Wspólny wniosek: polowanie ma być **krótkim, kosztownym zakładem**, a nie pętlą zysku.

## 3. Trafienie

Wybieramy trzy czynniki: **wprawę, odległość i pogodę**. Nie ma rzutu na „kryt”, nie ma obrażeń i nie ma trafień częściowych.

\[
P = clamp(0{,}10,\ 0{,}70,\ A + D + W)
\]

- \(A\) — bazowa celność z tabeli wprawy.
- \(D\) — odległość: blisko (≤160 px) \(+0{,}10\); średnio (161–320 px) \(0\); daleko (>320 px) \(-0{,}15\).
- \(W\) — pogoda: pogodnie/pochmurno \(0\); deszcz \(-0{,}08\); mgła lub śnieg \(-0{,}12\).
- Trafienie: `rng.next() < P`. Ten sam seed i te same warunki dają ten sam wynik.

Przykład: nowicjusz na średnim dystansie w pogodny dzień ma 30%. Wprawny, blisko, w pogodę ma 55%.

## 4. Wprawa

Wprawa rośnie o **1 punkt za każdą próbę**, także chybioną. Dzięki temu gracz nie jest karany podwójnie, a limit jednej próby dziennie i koszt zmęczenia wystarczają, by nie farmić.

| Liczba polowań | Słowo | Celność bazowa | Jedzenie z sarny |
|---:|---|---:|---:|
| 0–2 | Niewprawny | 30% | 2 |
| 3–5 | Uczy się | 35% | 2 |
| 6–10 | Pewna ręka | 40% | 3 |
| 11+ | Wprawny | 45% | 3 |

Podpis przy łuku pokazuje wyłącznie to słowo i liczbę prób, np. **„Pewna ręka · 7”**. Bez paska, procentów i drzewka.

## 5. Koszt i częstotliwość

### Koszt jednej próby

- Zauważenie i strzał: **30 minut gry**.
- Ojciec: **+6 zmęczenia**.
- Trafienie: dodatkowe **20 minut** i **+4 zmęczenia** Ojca na przygotowanie zdobyczy.
- Chybienie: zwierzę ucieka, nie ma dodatkowego czasu ani Jedzenia.

Razem: chybienie 30 min i +6 zmęczenia; trafienie 50 min i +10 zmęczenia. Matka i Dziecko czekają, ale nie dostają kary.

### Częstotliwość

- Maksymalnie **jedna próba na dobę gry**. *(Nieaktualne od `v0.5.91`: Arek wybrał limit ze zmęczenia, liczby w `GAME_RULES.md`.)*
- Po wejściu w las lub na łąkę jest **75% szansy** na pojawienie się sarny; bez sarny nie ma próby.
- Po chybieniu sarna znika na co najmniej 24 godziny gry.
- Łuk nie działa na wilka i nie uruchamia spotkania turowego.

### Rachunek dobowy

Dobra dzienna potrzeba z `GAME_RULES.md` to 3,7 Jedzenia, więc jedna trzecia wynosi **1,23 porcji**. Dla 3,3 porcji limit to 1,1 — poniższe wartości mieszczą się w obu widełkach.

| Poziom | Szansa na spotkanie | Celność | Jedzenie | Oczekiwane Jedzenie/dobę |
|---|---:|---:|---:|---:|
| Niewprawny | 75% | 30% | 2 | 0,45 |
| Wprawny | 75% | 45% | 3 | 1,01 |
| Wprawny, blisko, pogodnie | 75% | 55% | 3 | 1,24 |

Nawet najlepszy przypadek daje około jednej trzeciej doby. Przeszukiwanie domów pozostaje głównym źródłem Jedzenia.

## 6. Widoczność zwierzęcia

Jedno rozwiązanie: **żywy kontrast**, bez ikon i obrysów.

Sarna ma sylwetkę o około 15–20% ciemniejszą od trawy, krótki cień 6 px i co 4–6 sekund podnosi głowę na 0,4 sekundy. Dodatkowo co kilka sekund drga ucho albo ogon o 2 px. Gracz musi skanować obraz, ale ruch regularnie zdradza zwierzę. Żadnych znaczników, strzałek, podświetleń ani nowych elementów HUD.

## 7. Kto strzela i reakcje rodziny

Strzela **Ojciec**. Ma siłę do naciągnięcia łuku, a Matka pozostaje obserwatorką pogody. Dziecko pomaga nieść zdobycz i zadaje pytania.

### Trafienie

- Ojciec: „Stoi. Nie ruszaj się.”
- Matka: „Dobry strzał. Sarna padła.”
- Dziecko: „Widziałem! Trafiłeś!”
- Ojciec: „Weź nóż. Szybko.”
- Matka: „Będzie z tego wieczerza.”

### Chybienie

- Ojciec: „Cholera. Poszła w las.”
- Matka: „Nie szkodzi. Spróbujemy jutro.”
- Dziecko: „Uciekła? Tak szybko?”
- Ojciec: „Za daleko. Moja wina.”
- Matka: „Chodźcie. Nie stójmy tu.”

Wszystkie kwestie mają poniżej 60 znaków. Bez krwi, trofeów i triumfalnego tonu.

## 8. Czego świadomie nie dodajemy

- **Strzał jako zasobu** — tworzy drugą gospodarkę i karę za każde chybienie.
- **Skór, kości i rodzajów mięsa** — łamie limit sześciu zasobów; mięso to zawsze Jedzenie.
- **Drzewka umiejętności i rzemiosła** — jedna liczba wprawy wystarcza.
- **Minigry celowania i celownika** — na telefonie oznacza precyzję, której gra nie potrzebuje.
- **Sideł, wnyków i wabienia** — pasywne jedzenie zabija rzadkość.
- **Osobnego ekranu polowania** — wystarczy jedno „Poluj” przy zwierzęciu.
- **Rozstrzygania wilka łukiem** — wilk należy do spotkań turowych i nie jest celem.

## 9. Najmniejszy pierwszy krok wdrożenia

1. Dodać do stanu gry `bowOwned`, `huntingXp` i `lastHuntDay`; łuk trafia do ekwipunku przy pierwszym przeszukanym domu.
2. Dodać sarnie hitbox i jedną akcję „Poluj”; bez nowego ekranu i bez strzał.
3. Napisać czystą funkcję `resolveHunt({ xp, distance, weather, rng })` zwracającą `{ hit, food, fatigue, minutes }`.
4. Po trafieniu dodać 2–3 Jedzenia i pokazać jedną krótką linię; po chybieniu usunąć sarnę i pokazać reakcję.
5. Zapisywać wprawę i łuk razem z resztą stanu; nie dodawać nowych zasobów ani slotów.

## 10. Testy

1. Łuk pojawia się tylko w pierwszym przeszukanym domu i przetrwa zapis oraz wczytanie.
2. Gracz widzi dokładnie jedną akcję „Poluj”; nie istnieje licznik strzał.
3. Ten sam seed, dystans, pogoda i wprawa dają identyczny wynik.
4. Chybienie usuwa sarnę, nie dodaje Jedzenia i zużywa 30 min oraz 6 zmęczenia Ojca.
5. Trafienie dodaje 2 lub 3 Jedzenia zależnie od wprawy i zużywa 50 min oraz 10 zmęczenia.
6. Wilk nie ma opcji „Poluj”; jego spotkanie działa bez zmian.

## 11. Decyzje dla autora

1. **Kto strzela?** Rekomendacja: Ojciec. Pasuje do siły i nie odbiera Matce roli czytania pogody.
2. **Czy wprawa rośnie po chybieniu?** Rekomendacja: tak, +1 za próbę. Limit dobowy wystarcza, a gracz nie jest karany dwa razy.
3. **Czy łuk może odstraszyć wilka?** Rekomendacja: nie. Wilk pozostaje sprawdzianem spokoju i wycofania, nie celem.
