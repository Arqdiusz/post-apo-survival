// Krótki poradnik pod „i” w panelu rodziny: co jest co w danym widoku (pomysł Arka).
// Słowami, bez liczb i procentów; liczby tylko przy czasie i zapasach.

/** Widok panelu (js/ui.js) -> części [nagłówek, zdania]. Widok bez wpisu nie ma „i”. */
export const PANEL_GUIDE = Object.freeze({
  family: [
    ['Rodzina', 'Słowo na górze mówi, jak się macie. Jest tak dobre, jak najsłabsza potrzeba najsłabszej osoby.'],
    ['Pogoda i marsz', 'Zła pogoda, ciężki bagaż i słaba forma spowalniają. Dotknij „Marsz”, a zobaczysz dlaczego.'],
    ['Upał', 'W pełnym słońcu szybciej chce się pić, a po dłuższym czasie grozi udar. Cień drzew i ścian, dach i woda pomagają ochłonąć.'],
    ['Nastrój', 'Głód, zimno, ciemność i choroby psują nastrój. Gdy jest ciężki, szybciej się męczycie, wolniej idziecie i łatwiej chorujecie. Pomaga światło w domu, wspólny czas, ciepły posiłek i sen.'],
    ['Dziecko', 'Długi marsz bez przerwy jest dla niego za szybki. Gdy poprosi o postój, warto usiąść, zanim wszyscy zwolnią.'],
    ['Osoby', 'Dotknij Ojca, Matki albo Dziecka, żeby dać wodę, jedzenie lub leki tylko tej osobie.'],
    ['Premie i kłopoty', 'Premia po posiłku jest na dole. Gdy coś się popsuje, pojawia się osobny wiersz z tym, czego szukać, i z przyciskiem naprawy.']
  ],
  rest: [
    ['Pod dachem', 'Tylko tu gra się zapisuje. Noc daje prawdziwe siły, a przy ogniu także ciepło.'],
    ['Noc bez ognia', 'Nie zużywa Opału, ale w zimną noc zmarzniecie i wypoczniecie tylko częściowo.'],
    ['Przeczekaj', 'Pod dachem ustawiasz, ile czekać. Mija tylko czas, bez odpoczynku, a gra się zapisuje.'],
    ['Wspólny czas', 'Poprawia nastrój, a w najbliższą noc śpi się lepiej. Każde zajęcie raz przed snem, bez zapisu gry. Na książkę trzeba najpierw trafić.'],
    ['W drodze', 'Ustawiasz, ile odpoczywać. Za krótki postój nic nie da, a mocno zmęczeni potrzebują więcej czasu. Nie zapisuje gry, a w ulewie się nie uda.']
  ],
  cook: [
    ['Pory', 'Śniadanie, obiad i kolacja mają swoje godziny. Lunch na zimno można zjeść w drodze obok obiadu.'],
    ['Premia', 'Ciepły posiłek daje jedną premię główną: na marsz, na odpoczynek albo na leczenie. Nowe danie ją zastępuje, ale skromne nigdy nie skasuje pełnego.'],
    ['Mniejsze posiłki', 'Przedłużają premię główną i dodają coś od siebie. Działa dodatek z ostatniego posiłku, a pod dachem trwa dłużej. Obfite śniadanie pomaga znosić pogodę.'],
    ['Ciepły posiłek', 'Matka gotuje pod dachem i przy okazji zapisujecie grę. Skromna wersja jest tańsza, krótsza i słabsza. Leczy rosół, a wywar mu pomaga.'],
    ['Głodna rodzina', 'Kto jest głodny albo spragniony, zjada i wypija więcej porcji. Gdy nie starczy dla wszystkich, przycisk o tym ostrzega.']
  ],
  tools: [
    ['Narzędzia', 'Siekiera tępi się, łom się wygina. Naprawa kosztuje Części.'],
    ['Polowanie', 'Łuk pozwala polować, a nóż oprawić zdobycz. Próby męczą Ojca.'],
    ['Światło', 'Latarka potrzebuje doładowania, pochodnia Opału i gaśnie w ulewie. Nocą bez światła trudno cokolwiek znaleźć.']
  ],
  chronicle: [
    ['Kronika', 'Ostatnie zdarzenia i słowa rodziny, najnowsze na górze. Tu zajrzysz, gdy jakiś tekst ci umknął.']
  ]
});
