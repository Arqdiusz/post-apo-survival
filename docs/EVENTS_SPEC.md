# Raport projektowo-techniczny — Event Director

**Projekt:** Post-Apo Road Trip  
**Typ dokumentu:** raport koncepcyjny, nie zmiana kodu  
**Kontekst:** spokojna, melancholijna gra survival road-trip 2D w HTML5 Canvas + JavaScript  
**Założenia:** brak grindu, brak respawnujących się zasobów, tymczasowe kryjówki i pojazdy

> Najbliższy milestone w repozytorium to nadal wnętrza domu. Event Director jest osobnym, późniejszym modułem — nie powinien być wplątany w `index.html` ani blokować prac nad pokojami i przejściem przez drzwi.

## Wnioski z gier bez grindu

| Gra | Co buduje napięcie | Co przenieść do naszej gry |
|---|---|---|
| 80 Days | Czas, pieniądze i zdrowie jako trzy zasoby, które nieustannie się rozjeżdżają; trasa jest wyborem, a nie grindem | Każdy postój i objazd powinien kosztować jedno z trzech: czas, ciepło/paliwo albo zdrowie. Nie ma „właściwej” trasy — są tylko różne rachunki. |
| Oregon Trail | Wyczerpywanie zapasów i presja drogi; losowe zdarzenia działają najlepiej, gdy gracz widzi ich przyczynę | Zamiast „straciłeś koło, bo RNG” — najpierw sygnał: luźna szprycha, dziwny dźwięk, zmęczenie Ojca. Dopiero potem decyzja. |
| FTL | Presja ciągłego ruchu i wybory o podwyższonym ryzyku; losowość bywa jednak odczuwana jako kara, jeśli nie ma ostrzeżenia | Front pogodowy pełni rolę „floty rebeliantów”: nie stoi w miejscu, więc zwlekanie ma koszt. Ale gracz zawsze dostaje 1–2 sygnały przed załamaniem pogody. |
| The Long Dark | Czas i kalorie jako waluta; każda czynność kosztuje, a gra nie podaje gotowych odpowiedzi | Nie robimy pasków do wszystkiego. Eventy mają kosztować ciepło, zmęczenie albo morale, a nie tylko „zużywać jedzenie”. |
| Overland | Paliwo, ograniczony bagaż i auto jako chwilowe życie wyprawy; ryzyko jest proporcjonalne do ostrzeżenia | Pojazd ma być zasobem na rozdział, nie bazą. Eventy drogowe powinny zmuszać do wyboru: naprawiać, oszczędzać paliwo czy porzucić część ładunku. |

Wspólny wniosek: napięcie nie pochodzi z liczby przeciwników, tylko z **ograniczonego budżetu decyzji**. Gracz nie farmi, bo zasoby są skończone, miejsca mają konkretną zawartość, a każde odejście od trasy coś zabiera. Eventy nie mogą być „skrzynką nagród” — mają raczej otwierać informację, dostęp, krótką ulgę albo nowy problem.

## Zasady projektowe

- **Każdy event musi mieć decyzję albo świadomą ciszę.** Karta bez wyboru może być tylko krótkim obrazem, nigdy przebranym „losowym lootem”.
- **Nagroda to najczęściej informacja, nie przedmiot.** Wskazówka o brodzie, ostrzeżenie o froncie, zapamiętana twarz, skrót na mapie.
- **Kara jest proporcjonalna i telegrafowana.** Gracz widzi zmęczenie, kaszel, ciemne chmury albo ślady przed konsekwencją.
- **Brak powtórek w sesji.** Ten sam event nie wraca, a podobne kategorie mają cooldown.
- **Eventy mają pamięć.** Wybór może ustawić flagę, która zmieni późniejszą kartę, ale nie tworzymy wielkich drzew fabularnych.
- **Postój jest treścią, nie pauzą.** W czasie 1–5 dni choroby lub pogody eventy postojowe odkrywają najbliższą okolicę.
- **Dziecko nie jest karą.** Jego opcje dają spostrzegawczość, morale i dostęp do ciasnych miejsc, ale mogą zwiększać strach lub potrzebę bliskości.
- **Nie rozstrzygamy otwartych decyzji projektu.** Event Director nie może zakładać permanentnej śmierci, stałego celu podróży ani rozdzielania rodziny, dopóki użytkownik tego nie zatwierdzi.

## Architektura Event Directora

Lekki director powinien być „selektorem treści”, a nie drugim silnikiem gry. Dostaje kontekst, zwraca event i nie zna szczegółów renderowania.

### Przepływ

1. Świat aktualizuje `context`: pogoda, pora dnia, zdrowie, typ lokacji, dni postoju, flagi.
2. Director odrzuca eventy niespełniające warunków.
3. Odrzuca eventy na cooldownie i użyte w tej sesji.
4. Liczy wagę końcową: bazowa waga × modyfikatory kontekstu × kara za niedawną kategorię.
5. Losuje event z seeda sesji.
6. UI pokazuje kartę 2–3 zdań i 2–3 opcje.
7. Konsekwencje trafiają do stanu rodziny, zapasów, czasu i flag.

### Szkielet JavaScript

```js
class EventDirector {
  constructor(events, rng) {
    this.events = events;
    this.rng = rng;
    this.usedThisSession = new Set();
    this.cooldowns = new Map();
    this.lastCategory = null;
    this.lastEventAt = 0;
  }

  eligible(event, ctx) {
    if (event.oncePerSession && this.usedThisSession.has(event.id)) return false;
    if ((this.cooldowns.get(event.id) ?? 0) > ctx.day) return false;
    if (!this.matches(event.conditions, ctx)) return false;
    if (event.conditions.notFlags?.some(f => ctx.flags.has(f))) return false;
    return true;
  }

  weightFor(event, ctx) {
    let w = event.weight ?? 10;
    if (event.category === this.lastCategory) w *= 0.35;
    if (ctx.isStopover && event.tags.includes('stopover')) w *= 1.6;
    if (ctx.health.child !== 'good' && event.tags.includes('child')) w *= 1.2;
    if (ctx.weather.severity === 'extreme' && event.tags.includes('weather')) w *= 1.5;
    return Math.max(0, w);
  }

  pick(ctx) {
    const pool = this.events.filter(e => this.eligible(e, ctx));
    if (!pool.length) return null;

    const total = pool.reduce((sum, e) => sum + this.weightFor(e, ctx), 0);
    let roll = this.rng.next() * total;

    for (const event of pool) {
      roll -= this.weightFor(event, ctx);
      if (roll <= 0) return event;
    }
    return pool[pool.length - 1];
  }

  markPlayed(event, ctx) {
    this.usedThisSession.add(event.id);
    this.lastCategory = event.category;
    this.lastEventAt = ctx.timeHours;
    if (event.cooldownDays) {
      this.cooldowns.set(event.id, ctx.day + event.cooldownDays);
    }
  }
}
```

### Kontekst wejściowy

```js
const context = {
  day: 12,
  timeHours: 19.5,
  phase: 'dusk', // dawn | day | dusk | night
  weather: { type: 'rain', severity: 'medium', frontInHours: 8 },
  location: { type: 'farmhouse', id: 'farm_03', isStopover: true, daysStopped: 2 },
  health: { father: 'tired', mother: 'good', child: 'cold' },
  vehicle: { present: true, fuel: 0.3, brokenPart: 'belt' },
  flags: new Set(['found_photo', 'heard_radio']),
  isStopover: true
};
```

### Ograniczenia techniczne

- `js/events.js` — logika wyboru, cooldowny, wagi.
- `data/events.json` — treść eventów, łatwa do rozbudowy bez ruszania kodu.
- `js/eventContext.js` lub adapter w `world.js` — tłumaczy stan świata na tagi.
- UI karty eventu powinien być osobnym komponentem, nie częścią pętli renderowania świata.
- Seed eventu powinien być deterministyczny dla danej sesji, ale „brak powtórek” dotyczy sesji, nie całego save’a.
- Gdy pula jest pusta, director zwraca `null` i gra pokazuje ciszę — to lepsze niż losowy filler.

## Kategorie eventów

| Kategoria | Rola | Typowe napięcie |
|---|---|---|
| Drogowe | Utrzymują ruch i zmuszają do wyboru trasy | Czas kontra paliwo kontra bezpieczeństwo |
| Postojowe | Zamieniają przymusowy postój w lokalną eksplorację | Ograniczony czas, pogarszająca się pogoda, ciekawość |
| Pogodowe | Egzekwują rytm front — okno — front | Rezygnacja z postępu albo ryzyko wychłodzenia |
| Spotkania | Przypominają, że świat nie jest pusty, ale nie tworzą frakcji | Zaufanie, koszt pomocy, ciekawość |
| Małe chwile rodzinne | Budują więź i sens drogi | Morale, pamięć, odpoczynek, nieunikniona strata |

## Karty eventów

### Drogowe

**1. Autobus na poboczu**  
Na poboczu stoi przechylony autobus. W środku nie ma nikogo, tylko zapach wilgoci i sterta rozbitych foteli. Obok leży silnik, częściowo ukryty w trawie.  
- Ojciec próbuje wyjąć alternator: wymaga Ojca i narzędzi; szansa na część zamienną, ale +zmęczenie i ryzyko skaleczenia.  
- Matka sprawdza dokumenty i tablicę tras: wymaga Matki; odkrywa skrót lub ostrzeżenie o zamkniętej drodze.  
- Dziecko znajduje pluszaka i chce go zabrać: wymaga Dziecka; +morale, ale zajmuje miejsce w plecaku.

**2. Rozmyta przeprawa**  
Strumień wystąpił z brzegów i przeciął drogę. Woda jest mętna, a po drugiej stronie widać ślady opon.  
- Ojciec przenosi rodzinę pojedynczo: wymaga Ojca; przejście możliwe, ale +zmęczenie i ryzyko urazu.  
- Matka szuka płytszego brodu: wymaga Matki; kosztuje godzinę, ale zmniejsza ryzyko.  
- Zawrócić i objechać: kosztuje paliwo i czas, ale rodzina jest sucha i bezpieczna.

### Postojowe

**3. Zamknięta piwnica**  
W domu ktoś zaryglował drzwi piwnicy od środka. W kuchni stoją dwa słoiki z przetworami, ale wieczór jest coraz chłodniejszy.  
- Ojciec wyważa drzwi: wymaga Ojca; szybki dostęp, ale hałas i ryzyko kontuzji.  
- Dziecko wchodzi przez wąskie okienko: wymaga Dziecka; odkrywa zapas, ale +strach dziecka.  
- Matka nasłuchuje i zostawia piwnicę: wymaga Matki; brak ryzyka, ale tracicie możliwość znalezienia zapasów.

**4. Zbiornik w stodole**  
W stodole stoi stary zbiornik na deszczówkę. Woda wygląda czysto, ale na dnie widać osad.  
- Matka bada wodę i filtruje ją przez tkaninę: wymaga Matki; +woda, kosztuje czas i częściowo zapas tkanin.  
- Ojciec naprawia rynnę, by nabrać więcej wody: wymaga Ojca i narzędzi; +woda na kolejny dzień, ale +zmęczenie.  
- Dziecko liczy zapasy i znajduje starą miskę: wymaga Dziecka; +morale, drobny przedmiot, bez ryzyka.

### Pogodowe

**5. Mgła na skrzyżowaniu**  
Mgła opada tak gęsto, że droga znika po kilku metrach. Matka zauważa, że wiatr zmienia kierunek, ale nie wie, czy front przejdzie bokiem.  
- Matka czyta wiatr i prowadzi rodzinę za słupami: wymaga Matki; skraca postój, ale ryzyko zbłądzenia.  
- Ojciec jedzie wolno za rowem: wymaga Ojca; bezpieczniej, ale +paliwo i +czas.  
- Przeczekać w aucie: kosztuje pół dnia, ale rodzina jest sucha i spokojna.

**6. Pierwszy śnieg**  
Śnieg zaczyna się wczesnym popołudniem. Dziecko chce go dotknąć, ale Ojciec zauważa, że buty są już przemoknięte.  
- Ojciec przygotowuje ciepłe okrycia i naprawia dziurę w bucie: wymaga Ojca; +ciepło, ale +zmęczenie.  
- Matka sprawdza dziecko i ogranicza marsz: wymaga Matki; +zdrowie dziecka, -postęp.  
- Jechać dalej, dopóki droga jest widoczna: oszczędza czas, ale +wychłodzenie i ryzyko choroby.

### Spotkania

**7. Samotnik przy ognisku**  
Przy ognisku siedzi starszy mężczyzna z psem. Nie wygląda na uzbrojonego, ale nie odzywa się pierwszy.  
- Matka siada i rozmawia: wymaga Matki; +informacja o pogodzie lub drodze, +morale.  
- Ojciec proponuje wymianę narzędzi: wymaga Ojca i przedmiotu; szansa na część, ale tracicie narzędzie.  
- Przejść obok w milczeniu: brak ryzyka, ale -morale i utracona szansa na informację.

**8. Ranny pies**  
Przy drodze leży pies z poranioną łapą. Nie warczy, tylko patrzy w stronę lasu.  
- Matka opatruje łapę: wymaga Matki i bandaży; +morale, koszt leku, pies może później ostrzec przed pogodą.  
- Dziecko poi psa: wymaga Dziecka; +morale dziecka, ale +czas i ryzyko ugryzienia.  
- Zostawić psa: brak kosztu, ale -morale i poczucie winy dziecka.

### Małe chwile rodzinne

**9. Zdjęcie w kurzu**  
Dziecko znajduje pod deską wyblakłe zdjęcie rodziny przed domem. Na odwrocie ktoś zapisał tylko rok.  
- Matka opowiada, jak wyglądało życie przed Sprawdzeniem: wymaga Matki; +morale całej rodziny, +czas.  
- Ojciec odkłada zdjęcie do mapy: wymaga Ojca; +pamięć, drobny przedmiot, bez kosztu.  
- Dziecko chce zostawić zdjęcie na progu: wymaga Dziecka; +morale, ale -jeden przedmiot z ekwipunku.

**10. Radio późnym wieczorem**  
Radio w kryjówce łapie na chwilę starą piosenkę i strzęp prognozy. Ojciec chce poprawić antenę, Matka wsłuchuje się w komunikaty.  
- Matka zapisuje prognozę: wymaga Matki; +wiedza o pogodzie, ale +czas.  
- Ojciec naprawia antenę: wymaga Ojca i części; szansa na dłuższy odbiór, +zmęczenie.  
- Dziecko zasypia przy muzyce: wymaga Dziecka; +morale i +sen, ale tracicie część komunikatu.

## Schemat JSON eventu

```json
{
  "id": "encounter_campfire_stranger",
  "category": "encounter_person",
  "tags": ["roadside", "dusk", "clear", "stopover"],
  "conditions": {
    "weather": ["clear", "fog"],
    "phase": ["dusk", "night"],
    "locationType": ["roadside", "farmhouse"],
    "health": {
      "child": ["good", "cold"]
    },
    "notFlags": ["met_campfire_stranger"]
  },
  "weight": 10,
  "cooldownDays": 6,
  "oncePerSession": true,
  "text": "Przy ognisku siedzi starszy mężczyzna z psem. Nie wygląda na uzbrojonego, ale nie odzywa się pierwszy. Ogień pali się równo, a pies co jakiś czas patrzy w stronę lasu.",
  "options": [
    {
      "id": "mother_talks",
      "label": "Matka siada i rozmawia",
      "requirements": {
        "role": "mother",
        "item": null,
        "flags": []
      },
      "effects": {
        "stats": {
          "family.morale": 1,
          "mother.fatigue": 1
        },
        "resources": {
          "timeHours": -1
        },
        "flags": ["stranger_told_about_bridge"],
        "unlockEvents": ["road_bridge_warning"]
      }
    },
    {
      "id": "father_trades",
      "label": "Ojciec proponuje wymianę narzędzi",
      "requirements": {
        "role": "father",
        "item": "tool_kit",
        "flags": []
      },
      "effects": {
        "resources": {
          "items.remove": ["tool_kit"],
          "items.add": ["spark_plug"]
        },
        "stats": {
          "father.fatigue": 1
        },
        "flags": ["traded_with_stranger"]
      }
    },
    {
      "id": "walk_past",
      "label": "Przejść obok w milczeniu",
      "requirements": {
        "role": null,
        "item": null,
        "flags": []
      },
      "effects": {
        "stats": {
          "family.morale": -1
        },
        "resources": {
          "timeHours": 0
        },
        "flags": ["ignored_stranger"]
      }
    }
  ]
}
```

Schemat celowo nie zawiera animacji ani dialogów poza kartą. `requirements.role` oznacza postać prowadzącą akcję, nie rozdzielenie rodziny. `effects` powinny być możliwie płaskie: statystyki, zasoby, flagi i odblokowania. Dzięki temu ten sam format obsłuży event drogowy, postojowy i rodzinną scenę.

## Wdrożenie w projekcie

Event Director nie powinien wchodzić przed wnętrzami. Najbezpieczniejsza kolejność:

1. Dokończyć milestone wnętrz: drzwi, `locationId`, seed, pięć pokoi, przeszukiwanie mebli.
2. Dodać `js/events.js` i `data/events.json` jako moduł niezależny od renderowania.
3. Podłączyć minimalny kontekst: pogoda, faza dnia, typ lokacji, zdrowie, postój.
4. Dodać UI karty eventu i 10–15 eventów startowych.
5. Dopiero potem rozbudować potrzeby rodziny, choroby i pełny system pogody.

Największe ryzyko to zbyt częste eventy i „ściany tekstu”. Director powinien mieć globalny cooldown — np. minimum 2–4 godziny gry między kartami — oraz limit jednej karty na krótki odcinek drogi. Cisza też jest eventem: czasem najlepszą nagrodą jest widok, wiatr i brak decyzji.
