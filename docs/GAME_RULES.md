# GAME_RULES.md — Obowiązujące zasady gry i historia wdrożeń

> **To jest jedyne miejsce ze stanem faktycznym: co dziś obowiązuje w grze i kto o tym zdecydował.** Stan na `v0.5.133`.
> Raporty `docs/*_SPEC.md` to propozycje, `TASKS.md` to szczegóły zadań, a plan jest w `WORLD_V2_ROADMAP.md` §4.3.
> Gdy ten plik kłóci się z raportem, wygrywa ten plik. Przy każdej zmianie zasad popraw go razem z kodem.

## 1. Decyzje Arka

Zmienia je tylko Arek.

| Temat | Zasada |
|---|---|
| Świat | Bez zombie, mutantów, frakcji i stałej bazy. Przeciwnikiem jest pogoda. |
| Ślady ludzi | Żadnych porzuconych obozowisk, ognisk ani innych znaków, że ktoś jest w pobliżu. Kusić może błysk drzwi szopy albo kontenera. |
| Domy | Dawno splądrowane, służą głównie jako schronienie. Nietknięta bywa zamknięta piwnica, piętro albo poddasze. |
| Łom i nóż | Rodzina ma je od początku, widać je w Sprzęcie. Łom otwiera piwnice, zabite klapy i część szop, nóż służy do oprawiania zwierzyny. Nóż się nie zużywa. Łom po 8 użyciach się wygina: praca trwa o połowę dłużej i bardziej męczy, ale nadal otwiera. Prostowanie kosztuje 1 Część. |
| Łuk i polowanie | Jeden przedmiot fabularny: leży w pierwszym aucie albo szopie, które rodzina przeszuka w drodze (decyzja Arka), nigdy na ranczu ani w meblach. Zaraz potem, za dnia i przy spokojnej pogodzie, w pobliżu pasie się sarna i rodzina przechodzi pierwszą lekcję: pierwszy strzał z bliska zawsze trafia. „Poluj” po dotknięciu sarny (przy joysticku bliska sarna zaznacza się sama), losowy wynik, chybiona ucieka, wprawa rośnie z każdą próbą. Nie ma limitu na dobę: każda próba męczy Ojca, a zmęczony nie strzela (Arek, `v0.5.91`). Upolowana sarna leży, trzeba po nią podejść i ją „zebrać”; po dobie znika. Bez strzał, skór, osobnego mięsa i minigry. Na wilka łuk ma jeden strzał (niżej, `v0.5.113`). |
| Pytania Dziecka | Zabawne i takie, które powoli odkrywają, co się stało. Najwyżej 3 rozmowy na dobę, w marszu co najmniej 5 h od poprzedniej, w scenie 3 h. Odsłona tajemnicy raz na 20 h, wieczorem przy ogniu albo pod dachem. Cisza przy chorobie, urazie, morale poniżej 25 i w ulewie. Nie dają morale. |
| Upływ czasu | Postój, posiłek, gotowanie i sen pokazują krótką scenę: najazd z góry na rodzinę, pasek czasu i pełne zdania. Panorama z boku odpada. Dotknięcie pomija scenę. |
| Scenki przy szukaniu i pogodzie | Arek (`v0.5.129`): gdy szukaniu na dworze towarzyszy zdarzenie, widać, jak wybrana osoba sięga i wraca, a Matka to komentuje. Komentarz czeka na ×, zegar i pogoda wtedy stoją. Tak samo działa przeczucie Matki przed frontem. Znalezisko trafia do plecaka od razu po wyborze. „Scenki” w menu je wyłączają; pierwsze auto i pierwsza zawalona szopa pokazują się zawsze. |
| Dziecko w szczelinie | Zwykle kończy z zadrapaniami. Może zginąć rzadko, tylko po przestrodze Matki i drugim potwierdzeniu. |
| Pierwsze wejścia Dziecka | Pierwsze przeszukane auto (nie ciężarówka ani skrzynie): dach wgnieciony na fotele, przez okno wciśnie się tylko Dziecko, zawsze bezpiecznie, 2 Jedzenie. Potem pierwsza szopa w drodze (poza ulewą): zawalone wejście, Matka ostrzega, Dziecko przynosi 3 Części i wraca z zadrapaniami, nigdy nie ginie. Później około 12% szop poza ranczem ma zapadnięty dach: wejdzie Dziecko na zwykłych zasadach szczeliny albo rodzice odgruzują wejście (2 h, Ojciec +25, Matka +15 zmęczenia, bez ryzyka, to samo znalezisko). Schronienia tam nie ma. |
| Małe misje | Jedna naraz, bez terminu, skutek od razu i do naprawy (Arek). Do naprawy dwa znaleziska z różnych mebli (nie są zasobem) i dach; część kosztuje też Części albo Opał, a bez nich naprawa jest prowizoryczna (godzina dłużej, rodzice bardziej zmęczeni). Dziecko: kurtka (szybciej marznie), spodnie (męczy się), buty (wolniejszy marsz), rękawice (marznie). Rodzice: buty Ojca (wolniej), plecak (Ojciec się męczy), latarka (bateria ucieka), mokry koc (słabszy sen). Dom, tylko w tym budynku i znika po wyjściu: okno (+1 Opał na noc), dach (nastrój spada), komin (dłuższe gotowanie), zasłona (Dziecko słabo śpi). Start: przeciskanie się Dziecka, przeszukiwanie na dworze albo pobudka pod dachem (35%, po 72 h ciszy na pewno). Pięć ostatnich nie wraca, po naprawie doba spokoju (liczby to wybór Claude). Przy znalezisku i w panelu rodziny widać na czerwono, której misji dotyczy i ile rzeczy jest (`v0.5.103`). |
| Powód, żeby posłać Dziecko | Tekst zawsze mówi jednym zdaniem, czemu dorosły tam nie wejdzie i czemu łom nie pomoże (uwaga Arka). Gdy Ojciec albo Matka mogą spróbować inaczej, a dostają mniej, komunikat mówi dlaczego. Opis pasuje do rzeczy na mapie: ciężarówka, skrzynie i kontener mają własne teksty. |
| Samouczek | Arek, 2027-01-02, `v0.5.132`, według `docs/TUTORIAL_SPEC.md`: na czarnym pasie na środku ekranu, z „Rozumiem ×” i przyciemnioną resztą kadru poza wskazanym przyciskiem (wersja B wybrana przez Arka, `v0.5.133`), jedno zdanie naraz, dokładnie wtedy, gdy jest potrzebne. Pulsuje łagodnie, aż gracz dotknie × albo zrobi to, o czym mowa; gra wtedy stoi, a ramka pokazuje właściwy przycisk. Kolejność: ruch, światło, panel rodziny, postój, sen z zapisem, przeszukiwanie, śniadanie, ciężki plecak, słaba latarka, pogoda, siekiera. Zamknięte wraca najwyżej raz, po 90 s. Wszystko można przeczytać ponownie w menu pod „Pomoc”. Rodzina w rozmowach nadal nie mówi o klawiszach. Przy ograniczonym ruchu w systemie napis stoi. Starsze zapisy i „Znam już drogę” grają bez samouczka. |
| Zdania w świecie gry | Nie mogą przeczyć temu, co widać: szopa nie ma okien ani kuchni, przy prądzie nikt nie dokłada do ognia, na śniegu nikt nie zbiera jagód, a z dala od domu nikt nie mówi „schowajmy się w domu”. |
| Szopa, której połowa leży | Połowa zaryglowanych szop (około 20% wszystkich). Łom otwiera drzwi, stojąca część daje schronienie. W co czwartej jest przejście pod gruzem dla Dziecka. |
| Zapis | Tylko przy odpoczynku pod dachem. Przerwany marsz wraca po otwarciu gry, ale nie jest zapisem. |
| „Zły sen” | Śmierć cofa do ostatniego odpoczynku. Znany świat zostaje, odkryty we śnie powstaje na nowo. |
| Trudność | Ma być trudniej, ale da się przeżyć. |
| Trudność | Trzy poziomy, domyślnie „właściwa” (zgoda Arka 2027-01-02, liczby z raportu). Łagodna / właściwa / ostra: woda ×0,95 / 1,05 / 1,15, jedzenie ×1,1 / 1,3 / 1,5, zmęczenie ×0,92 / 1 / 1,1, przegrzewanie ×0,85 / 1 / 1,15; ostra dokłada 1 Opał do ciepłej nocy. Znaleziska się nie zmieniają. Wybór na ekranie startowym przed nową drogą i w menu, działa od razu, pamiętany na urządzeniu (`v0.5.105`). |
| Upał | Praży między 10 a 18, gdy niebo jest czyste. W słońcu woda ×1,8 i zmęczenie ×1,2, w cieniu woda ×1,3. Cień daje korona drzewa, jej cień na ziemi, las, cień domu i miejsce tuż pod ścianą; status mówi „pełne słońce” albo „w cieniu”. Ostrzeżenia po ok. 0,3, 1,5 i 2,5 h w słońcu, potem osłabienie (wolniejszy marsz), po ok. 4 h udar najsłabszej osoby. Gdy ktoś jest spragniony, idzie to szybciej. Udar zabiera zdrowie, ale nie poniżej 35, i mija po 2 h w cieniu albo pod dachem. Cień, dach i każda wypita Woda chłodzą (`v0.5.105`; zasada z raportu i za zgodą Arka, czasy to wybór Claude). |
| Zapowiedź pogody | Gdy Matka wyczuwa nadchodzący front, kamera zbliża się na nią (pod dachem same pasy). Wiatr przy słabej sile wieje odcinkami, coraz częściej przed frontem. Ptaki odzywają się w spokojny dzień i milkną przed zmianą (Arek, `v0.5.104`; odstępy i siła to wybór Claude). |
| Noc | Światło idzie tylko ze źródeł: latarki, pochodni, domu z prądem. W nocy i w ulewie wokół rodziny nie ma żadnego kręgu (dzienna ulewa tylko przygasza świat, `v0.5.103`), także w domu; błyskawica na moment odsłania teren (`v0.5.102`, Arek). W domu światło latarki i pochodni kończy się na ścianach, dalej idzie tylko przez drzwi (`v0.5.106`, Arek). W dziennej mgle widać na kilka kroków, w scenie postoju widać, kto co robi. W ciemności po prawej, pod przyciskiem „rodzina”, stoi „zapal latarkę”, a niżej pochodnia za 1 Opał. Gdy światło pali się ponad 3 s w jasnym miejscu, przy rodzinie pojawia się „zgaś latarkę” albo „zgaś pochodnię”. |
| Siekiera | „Porąb” nie pojawia się samo. Przy drzewie po prawej, pod „rodzina”, stoi żółta „siekiera” (klawisz `Q`); dopiero gdy Ojciec weźmie ją do ręki, można rąbać. Chowa ją ten sam przycisk albo sam Ojciec, 6 s po odejściu od drzew. |
| Paliwo | Rzadkie. Zasila żółte agregaty przy domach. |
| Premie z posiłków | Arek (`v0.5.123`): ciepły posiłek daje jedną premię główną o jasnym celu: zacierka na marsz, kasza na odpoczynek, rosół na leczenie. Nowe danie ją zastępuje. Każde danie ma skromną, tańszą i słabszą wersję, która nie kasuje pełnej. Mniejsze posiłki przedłużają premię główną i dokładają swoją małą. Śniadanie jest zwykłe albo obfite, które łagodzi pogodę. |
| Leczenie | Arek: kolacja nie leczy, tę moc ma rosół (od `v0.5.123` tylko on). Sama ciepła noc leczy mało, po rosole dużo więcej. Wywar przed snem to dodatek: dokłada swoje leczenie, nie kasuje premii i nie zajmuje pory posiłku. |
| Gotowanie | Zabiera czas gry (rosół 2,5 h), ale liczy się jako odpoczynek. |
| Liczby | Gracz nie jest niewolnikiem liczb (Arek): gra nie pokazuje „+14 zmęczenia” ani „-8 zdrowia”, tylko statusy słowami. W liczbach zostają czas i zapasy. Nie ma tłumaczenia tych zasad w grze. |
| Zmienny los | Zmęczenie po pracy, głód, pragnienie i chłód wahają się od–do. Posiłek, sen, ciepło i praca za dnia przesuwają los na korzyść rodziny. |
| Domy w środku | Układ jak w prawdziwym domu: mała łazienka z wejściem z korytarza, największy salon (w chatce izba), do sypialni nie wchodzi się przez inne pokoje niż korytarz i izba. Domy mogą się powtarzać, ale bez przesady. |
| Sklepik | W środku jest sala z półkami i ladą oraz zaplecze, bez domowych mebli. Splądrowany jak domy. |
| Szopy i stodoły | Schronienie bez wnętrz: zbliżenie i menu. |
| Drogi i teren | Drogą idzie się szybciej niż na przełaj. Wzniesienia i skarpy to naturalne przeszkody, które zawsze da się obejść. |
| Śnieg | Kosztuje więcej Opału i jedzenia. |
| Lasy | Prawdziwe, zwarte kompleksy. Da się przejść przez każdy, tylko wolniej. |
| Zagrożenia w lesie | Rzadkie, zawsze z ostrzeżeniem, najwyżej dwa urazy na dobę. Większość leczy odpoczynek, sam uraz nie zabija. |
| Ekran | Mało i drobno. Opis zasobu dopiero po dotknięciu. |
| Trzymanie telefonu | Tylko poziom (decyzja Arka z 2027-01-01, zastępuje wcześniejszą zgodę na pion). W pionie gra stoi, a ekran prosi o obrót; dotknięcie włącza pełny ekran w poziomie. |
| Czołówka twórcy | Przed ekranem startowym 5 s animacji ARQDIUSZ na białym tle: pad spada, czarne odpryski składają się w tabliczkę, pad staje jako U. Zasłania wczytywanie świata. Raz na otwarcie strony, dotknięcie albo klawisz pomija. Działa w pionie i w poziomie. Arek: bez pęknięć na podłodze i bez efektów przejścia. |
| Ekran startowy | Widać świat o 25% szerzej niż w grze, po wyborze kamera zbliża się do rodziny, także do wnętrza domu. |
| Nocleg | Zużywa tylko Opał, więcej niż 1 (wyjątek: noc, która zapowiada się na ciepłą). Jedzenie i Woda nigdy nie znikają bez nakarmienia rodziny. |
| Śniadanie, obiad, kolacja | Obiad jest ciepły, więc zużywa Opał. Wszystkie dobrowolne, dla całej rodziny, tanie, z porami dnia i premią: 6 h w terenie, 10 h pod dachem (Arek: posiłek pod gołym niebem ma działać słabiej). |
| Stan rodziny | Arek: „Pogoda” na samej górze, pod nią „Marsz” z przyczyną, gdy rodzina jest spowolniona, a premia z posiłku na samym dole, bursztynowa. Dotknięcie wiersza mówi, co to znaczy. Wszystko słowami, bez liczb. |
| Pogoda w panelu | „Pogoda” mówi wprost, co jest na dworze i czy jest zimno, a od 16:00 „Noc” mówi, jaka będzie i czy potrzebny jest ogień. Widać to w stanie rodziny i w „Postoju”, a pogodę także przy zegarze. Zdanie kogoś z rodziny jest pod spodem. |
| Pierwszy wieczór | Po 18:20 na dworze krótka scena: rodzina mówi, że na noc trzeba dachu i opału, a kamera pokazuje dach, jeśli jest w kadrze. Pod dachem Matka ocenia nocleg, a podpowiedź mówi, gdzie jest sen. Raz na grę. |
| Start po zmroku | Nowa gra zaczyna się o 20:15, bliżej domu (Arek, 2027-01-02, `v0.5.131`). Pod ciemnym domem Dziecko nie chce wejść, Ojciec świeci latarką na agregat, a kamera go pokazuje. Po naprawie od razu przychodzi pora na bak, potem w kadrze zapala się światło wokół domu i Matka mówi, kiedy warto zużyć Paliwo; jej zdanie czeka na ×. Lekcję można pominąć: wystarczy odejść albo wejść do domu z latarką. Pierwszej nocy i rano pogoda jest spokojna (okno dłuższe o 8 h), a pierwszy sen trwa do 5:30. Demo, testy i starsze zapisy liczą pogodę dalej od 9 rano (`startHour` w zapisie). Godziny to wybór Claude. |
| Startowa farma | Budynki, droga i agregat zawsze takie same; auta, traktor, maszyna, skrzynie, drewno, drzewa, wyrwy w płocie i klepisko układają się inaczej w każdej nowej grze (Arek, `v0.5.93`). Liczba aut, drewna i maszyn się nie zmienia. |
| „Znam już drogę” | Nowa gra bez pierwszych lekcji (polowanie, wieczór, podpowiedzi na start), tylko dla kogoś, kto przeszedł już jedną z nich. Łuk i nocleg działają normalnie; pierwszy strzał może chybić. |
| Teksty na ekranie | Wyniki przeszukiwania i zbierania znikają same po kilku sekundach (Arek, `v0.5.103`). Reszta nie gaśnie sama (Arek, `v0.5.92`): informacja, podpowiedź i kwestia rodziny mają własny krzyżyk i czekają na zamknięcie albo na następny tekst. Wyjątek: rozmowy i sceny, które same idą dalej. Kreska rozmowy kończy się nad głową mówiącej osoby. |
| Posiłki | Pory zazębiają się, a kolację można zjeść do 2 w nocy. Wszystko o jedzeniu jest w jednym miejscu, „Posiłki”; „Postój” to tylko odpoczynek i sen. W terenie jest prosty obiad z ogniska, a oprócz niego szybki lunch na zimno (Arek: lunch to dodatek, nie zamiast obiadu). Pod dachem na górze jest „Ciepły posiłek” (Arek: bursztynowy, rozwijany, „ugotuj” i „skromnie” przy każdym daniu), a niżej mniejsze posiłki w swoich porach. Pod dachem tańszą opcją są skromne wersje dań, a prosty obiad jest w drodze albo gdy Matka nie może gotować (`v0.5.123`). |
| Panel rodziny | Jeden wygląd, „Przy rodzinie”. Panel boczny pokazuje ogólny stan rodziny. Postój, posiłki, sprzęt, zasoby i kronika otwierają się w tym samym miejscu, a × wraca do stanu rodziny. W szopie menu ma „Przeszukujemy” (raz), „Schronienie” i „Wychodzimy”; „Schronienie” otwiera ten sam panel co „rodzina” w domu (Arek, `v0.5.97`). Nic na siebie nie nachodzi. W widokach Rodzina, Postój, Posiłki, Sprzęt i Kronika obok tytułu jest „i” z krótkim opisem, co jest co (Arek, `v0.5.98`; teksty w `js/panelGuide.js`). |
| Podpisy osób | Każda osoba ma własny status. „Pij”, „Jedz” i „Leki” rozwijają się dopiero po jej dotknięciu. |
| Grafika | Własny styl, wszystko rysuje gra. Według próby w wet-pixels są przerysowane tylko wnętrza, domy, skarpy i zrujnowane szopy (wybór Arka). Agregat, auta, drogi, trawa i las zostają w naszym stylu. |
| Bałagan na podłodze | Gazety, książki i ubrania to ślad po kimś, kto szukał tu przed rodziną. Leżą od początku przy części splądrowanych mebli. Rodzina niczego nie wyrzuca na podłogę. |
| Wycinki gazet | Na parterze mniej więcej co drugiego domu leży stara gazeta (pomysł Arka, wybór 2027-01-02). „Przeczytaj” pokazuje ją z bliska, czas gry wtedy stoi, a po odłożeniu rodzina zamienia kilka zdań. Osiem wycinków idzie po kolei: od bocianów, które nie przyleciały, do ostatniego numeru. Nic nie dają ani nie zabierają. Po ciemku bez światła, w szopie, sklepie i zalanym domu gazety nie ma. Przeczytana zostaje na miejscu (`js/clippings.js`). |
| Gitara | Ojciec był muzykiem (Arek, 2027-01-02). Gitara stoi pod ścianą w salonie na ranczu i czeka, aż rodzina ją weźmie. Wtedy jest zbliżenie i rozmowa Ojca z Matką, a Dziecko pyta „Zagrasz?” dopiero po spokojnej chwili w domu (Arek, `v0.5.131`). Potem gitara jest w Sprzęcie i nic nie waży. We „Wspólnym czasie” pojawia się wtedy „Gitara”: 1 h, bez kosztu, raz do następnego snu, nastrój +9 i −7 zmęczenia po nocy (liczby to wybór Claude). W scenie słychać utwór wybrany przez Arka („Emotional Guitar”, 26 s), a muzyka gry milknie. Tylko instrument, bez śpiewu (Arek). Przy pierwszym graniu Dziecko mówi „Zagrasz jeszcze?” (słowa Arka), przy drugim pada inna krótka rozmowa. |
| Wersja demo | Arek, 2027-01-02: pierwsza doba, ok. 15–20 min, bez narzędzi testowych. Kończy ją noc pod dachem, a bez snu 9 rano drugiego dnia; drzemka za dnia jej nie kończy. Potem jest plansza „Pierwsza noc za wami.” i nowa gra. Pięć wybranych map po kolei, na każdej burza wieczorem. Zasady są te same co w pełnej grze (`js/demo.js`, `docs/DEMO_I_ZAJAWKA.md`). |
| Pełny ekran | Przycisk „pełny ekran” jest w prawym górnym rogu ekranu startowego (Arek, 2027-01-02: nie znalazł go w demo na itch.io) i w menu. W demo ikona stoi też obok menu w czasie gry. Znika w pełnym ekranie i tam, gdzie przeglądarka go nie ma (iPhone). |
| Okno na komputerze | Gra wypełnia całe okno, bez czarnych pasów (Arek, 2027-01-02). Szersze okno pokazuje trochę więcej świata na boki, węższe w górę i w dół; nic się nie rozciąga. Przy oknach skrajnie szerokich lub wysokich (ponad 21:9 albo węższych niż 4:3) brzeg kadru jest przycięty. Telefon bez zmian. |
| Ustawienie mebli | Front zawsze w stronę pokoju. Mebel pod ścianą na dole obrazu widać od tyłu (blat i plecy), pod boczną stoi bokiem. |
| Dźwięk | Podstawą są cisza, wiatr i natura. Muzyka idzie za tym, co robi rodzina (Arek): w domu utwór wchodzi 3–7 s po wejściu, następne po 40–90 s ciszy; w drodze po 12–20 s marszu, następne po 3–5 min marszu. Po każdym utworze jest co najmniej 45 s ciszy. W domu i w drodze grają inne utwory. W czasie akcji (ostrzeżenie, strzał, karta zdarzenia, czołganie) muzyka schodzi w tło. Nie zaczyna się, gdy ktoś mówi albo gracz wybiera. Sześć utworów wybrał Arek: „Lonely Night” tylko w nocy i ciężkiej pogodzie, gitara tylko w spokojny dzień, „Desolation” wraca częściej. Wiatr robi sama gra: słaby to pojedyncze podmuchy i cisza, w wichurze dochodzi świst, pod dachem jest ciszej, w piwnicy prawie nic. Na dworze słychać kroki: Ojca co krok, Matkę i Dziecko co drugi, ciszej; inaczej na żwirze, asfalcie, trawie i śniegu. W domu kroki stukają o deski, ciszej i inaczej na linoleum, kafelkach i betonie. Drzwi skrzypią przy wejściu i wyjściu (zawalona szopa drzwi nie ma). Przy przeszukaniu komody, biurka, kredensu i stolika nocnego słychać szufladę. Deszcz szumi i kapie na dworze, na strychu i w szopie dudni o dach, na parterze jest cichy, w piwnicy prawie go nie ma. W menu są wyciszenie i suwak głośności, ustawienie zostaje na stałe. W tle gra milknie. |
| Gdzie leżą rzeczy | Przedmiot leży tam, gdzie ktoś naprawdę by go trzymał. |
| Rozmiar gry | Jakość jak w dużym studiu, ale w wydaniu indie. Nie dokładamy setek mechanik i przedmiotów. Bez długich opisów zasad. Samouczek z krótkich podpowiedzi Arek zamówił 2027-01-02 (`docs/TUTORIAL_SPEC.md`), od `v0.5.132`. |
| Noc na dworze | Arek wybrał „Zimno i senność”: nocą na dworze szybciej się marznie i męczy, a Dziecko zasypia i idzie się wolniej, więc opłaca się szukać dachu. Pochodnia łagodzi zimno. Nikt nie umiera nagle i zawsze można iść dalej. |
| Noc wyczuta wieczorem | Rodzina wyczuwa, czy noc będzie ciepła, i wtedy Opał nie jest potrzebny. Czasem się myli: pogoda załamuje się we śnie, rodzina się budzi i wybiera ogień albo zimno. |
| Sterowanie | WASD, kliknięcie i dotyk działają zawsze równocześnie. |
| Dotknięcia | Jedno prowadzi rodzinę i nigdy niczego nie przeszukuje. Dwa szybkie w kwadrat obiektu działają jak przycisk akcji, dwa w rodzinę otwierają jej panel (to samo robi przycisk „rodzina” i Tab). Gdy kwadrat i rodzina się nakładają, pierwszeństwo ma kwadrat. |
| Przycisk akcji | Mówi, co się robi („Przeszukaj”), nigdy nie zdradza, co tam leży. |
| Schody, drabiny, włazy | Tylko po kliknięciu (decyzja Arka z 2027-01-01): dotknięcie schodów albo przycisk. Sam marsz nigdy nie zmienia kondygnacji. |
| Zalany dom | Można spać na suchym piętrze lub poddaszu, bez gotowania. |
| Wyrwy w drogach (jeszcze nie w grze) | Zostają do końca gry, zawsze z obejściem. |
| Stare zapisy | Nie trzeba ich utrzymywać. |

## 2. Zasady w liczbach

Godzina gry to około 80 sekund. Liczby żyją w kodzie, tu są po to, żeby widzieć całość.

### Potrzeby, odpoczynek i zapis

| Zasada | Wartość | Kod |
|---|---|---|
| Zapotrzebowanie rodziny na dobę | samym dojadaniem 3,7 Jedzenia i 3,2 Wody; z rosołem 2,3 i ok. 3,2 (od `v0.5.81` woda z garnka też poi, przeliczone bez symulacji); z trzema wspólnymi posiłkami 4 i 3,1 (symulacja 10 dób, 18 h marszu dziennie) | `familyNeeds.js` `FAMILY_RATES` |
| Co daje świat na dobę, gdy przeszuka się wszystko | średnio ok. 6 Jedzenia i 5,6 Wody, najgorszy świat 3,8 Jedzenia | symulacje w `TASKS.md` (S6, W2.5), sprzed śniegu i nowych lasów |
| Postój w drodze | licznik od 30 min do 4 h (Arek, `v0.5.108`), bez zapisu, nie w ulewie, deszcz go przerywa. Przez pierwsze 15–45 min (bardzo zmęczeni 15 min dłużej) nic nie daje, potem zmęczenie schodzi jak we śnie, najniżej do 25. Cień x1,1, słońce w upał x0,5, zimno x0,7, noc x0,8. Zdarzenie: 45% na godzinę, najwyżej 75%; jest ich 12, część tylko o swojej porze, a każde wraca dopiero po reszcie (`v0.5.109`) | `roadStop.js`, `roadEvents.js` |
| Dziecko w marszu | po 2,5 h marszu bez przerwy bolą je nogi (tempo x0,9), po 4,5 h nie nadąża (x0,78). Noc, upał i śnieg skracają ten czas; trudność x0,8/1/1,25. Godzina skutecznego postoju zdejmuje 3,5 h marszu, pod dachem 1,5 h na godzinę, we śnie 4 h (Arek, `v0.5.108`) | `spirits.js` |
| Nastrój | poniżej średnio 45 „Ciężki nastrój” (tempo x0,94), poniżej 25 x0,88. Zmęczenie osoby od x0,92 do x1,3, ryzyko choroby od x0,7 do x1,8. Każdy kłopot (głód, pragnienie, zimno, zmęczenie, choroba, uraz, ciemność bez światła, ulewa) psuje nastrój o połowę szybciej, najwyżej cztery naraz; trudność x1,3/1,9/2,4 (Arek, `v0.5.108`) | `spirits.js` |
| Przeczekaj (pod dachem) | od 30 min do 12 h, ustawiane co 30 min; mija tylko czas, bez odpoczynku i premii, zapis (Arek, `v0.5.103`, zamiast odpoczynku za wodę) | `waitUnderRoof` |
| Leczenie w ciepłą noc | +6 zdrowia (w gorączce +3); po rosole, zacierce albo kaszy x2; wywar jeszcze +6. Razem najwyżej 18 (w gorączce 12) | `NIGHT_REST`, `sleepHealing`, `sleepHealth` |
| Ciepła noc | 6 h (pierwszej nocy do 5:30), tylko Opał: 2, przy deszczu i wichurze 3, na śniegu 4; 0, gdy prądu starczy na 6 h; zapis | `NIGHT_REST` |
| Zimna noc | 6 h, za darmo, zapis; połowa odzysku sił, bez leczenia, ciepło najwyżej 35 | `NIGHT_REST` |
| Ciepła noc bez ognia | spokojne, pogodne okno bez śniegu; 6 h, za darmo, zapis, odpoczynek jak przy ogniu. Wieczorem ktoś z rodziny mówi, na co się zanosi | `nightWeather.js` |
| Noc na dworze | od 21 do 5 (łagodnie od 19:30): chłód x2, przy złej pogodzie najwyżej +1 do mnożnika; z pochodnią dodatek nocy maleje do 40%; zmęczenie z marszu x1,25; Dziecko senne: tempo x0,85, chyba że rodzina wstała mniej niż 12 h temu | `nightMarch.js` |
| Załamanie w nocy | front nadchodzi przed świtem, a rodzina go nie wyczuła (co trzeci taki front); budzą się i wybierają: 2 Opału albo marznięcie do rana | `getNightSign`, `WAKE_WOOD` |
| Śniadanie / kolacja | 6–12 (albo 2 h od pobudki) / 16–2 w nocy, 45 min, 1 Jedzenie i 1 Woda na rodzinę; każdy +10 / +15 jedzenia i +20 wody | `meals.js` `MEALS` |
| Obfite śniadanie | zamiast zwykłego, 1,5 h, 2 Jedzenia, 1 Woda, 1 Opał (z prądem bez Opału), +28 jedzenia, +20 wody, +8 ciepła. Tempo +15%, 15% mniej zmęczenia, a skutki mrozu, upału i pogody w marszu o 30% słabsze. Nie chroni przed uderzeniem gradu | `MEALS` `hearty` |
| Szybki lunch | tylko w terenie, w porze obiadu i obok niego, raz na dobę: 30 min, 1 Jedzenie, 1 Woda, bez ognia i bez własnej premii; każdy +12 jedzenia i +20 wody | `QUICK_LUNCH` |
| Obiad | 11–17, 1,5 h, 1 Jedzenie, 1 Woda i 1 Opał (z prądem bez Opału), w terenie (nie w ulewie) i pod dachem; każdy +18 jedzenia, +20 wody i +7 ciepła | `meals.js` `MEALS` |
| Głodna rodzina przy posiłku | dokłada z zapasów tyle porcji, żeby każdy miał ok. 60 jedzenia i wody (1 Jedzenie = 30, 1 Woda = 60, jak „jedz” i „pij”); przy braku zapasów najwięcej dostaje najgłodniejsza osoba | `planMeal` |
| Premia z jedzenia | trzy miejsca obok siebie. Główna (`buff`): pełne danie 10 h, skromne 6 h; nowe zastępuje stare, a skromne przy działającej pełnej tylko ją przedłuża. Dodatek (`boost`): z ostatniego mniejszego posiłku, 6 h w terenie, 10 h pod dachem; obiad nie kasuje obfitego śniadania, tylko je przedłuża. Wywar (`brew`): 10 h. Każdy mniejszy posiłek, także szybki lunch, przedłuża główną o 3 h pod dachem i 2 h w terenie, razem najwyżej do 16 h | `applyDishBuff`, `applySmallMeal` |
| Siła premii | Zacierka: 50% mniej zmęczenia i 35% mniej wychłodzenia. Kasza: sen i postój dają 50% więcej sił, ciepła noc +10 morale. Rosół: +0,3 zdrowia na godzinę, noc leczy 2,5× lepiej, choroba i urazy mijają 1,4× szybciej. Skromne wersje: mniej więcej połowa tego. Obiad: 20% mniej zmęczenia i wychłodzenia. Śniadanie: tempo +10% i 10% mniej zmęczenia. Kolacja: 15% więcej sił ze snu, 10% mniej wychłodzenia. Wywar: 15% mniej wychłodzenia, choroba mija 10% szybciej, +6 zdrowia we śnie | `MEALS`, `COOK_RECIPES` |
| Rytm dnia | śniadanie i kolacja (także jako ciepłe danie) przed noclegiem: +5 morale; za pominięty posiłek nie ma kary | `finishNight` |
| Gotowanie | pełne: od 1 h (kasza) do 2,5 h (rosół), 2–3 Jedzenia; skromne: 0,5–1,5 h, 1 Jedzenie; wywar 0,5 h. Każde 1 Woda i 1 Opał, zapis; tylko pod dachem, o każdej porze. W porze posiłku danie liczy się do rytmu dnia, ale mniejszy posiłek dalej można zjeść. Każdy +20 wody, a głodna rodzina dokłada porcje jak przy posiłku | `COOK_RECIPES`, `getDishPlan` |
| Woda z brzegu | przegotowana 20 min i 1 Opał; surowa 5 min, choroba 10–15% na osobę | `SHORE_WATER` |
| Polowanie | Próba: 30 min i +14 zmęczenia Ojca. Zebranie sarny: 20 min i +6. Nie po ciemku i nie przy zmęczeniu od 60 (pierwsza lekcja: od 85), czyli 3–4 próby wypoczętego Ojca | `hunting.js` |
| Szansa trafienia | 30 / 35 / 40 / 45% od 0 / 3 / 6 / 11 prób; do 160 px +10, powyżej 320 px −15; deszcz −8, mgła i śnieg −12; zawsze 10–70% | `getHitChance` |
| Zdobycz | 2 Jedzenia, od 6 prób 3 | `resolveHunt` |
| Zaryglowane szopy i stodoły | 40% poza ranczem; łom otwiera zawsze: Ojciec 15 min i +10 zmęczenia, Matka 23 min i +15. Schody +14, klapa +10, właz +13. W środku nigdy pusto | `verticalAccess.js` `isShedLocked` |
| Szafki ścienne w kuchni | 35% nieruszonych, z tego 40% z Jedzeniem lub Wodą (ok. 0,1 porcji na dom); reszta wisi otwarta | `interiors.js` `createWallCabinets` |
| Gwarancja jedzenia | po dwóch domach bez jedzenia w trzecim jest 1 porcja | `interiors.js` |
| Los: praca | ±33% zmęczenia, troska do ±15%, noc gorzej o 6%; los stały przez 8 h i dla miejsca | `bodyLuck.js` |
| Los: potrzeby | ±25% tempa wody, jedzenia, ciepła i sił, troska do ±10%; osobno dla każdej osoby, zmiana co 8 h | `bodyLuck.js` |

### Marsz

| Teren | Tempo |
|---|---|
| Szosa / droga gruntowa | 115% / 108% |
| Pole i łąka / las | 88% / 76% |
| Stok wzniesienia | ×80%, drogi bez kary |
| Skarpa | nie do przejścia, obejście zawsze istnieje |
| Woda do kostek / do kolan | 85% / 55% |
| Śnieg: droga / pole i las / zaspa | ×90% / ×80% / ×65% |

Udźwig rodziny to 57 kg w pełni sił. Powyżej 70% idzie się na 82% tempa, powyżej 100% na 58%.

Zasoby w panelu to lista: w wierszu liczba sztuk i ich ciężar, po rozwinięciu ciężar jednej sztuki, opis i „wyrzuć 1” (`v0.5.100`). Wyrzucona rzecz leży jako tobołek tam, gdzie stoi rodzina (z szopy bez wnętrza: przed nią), i można ją „podnieść” przez 48 godzin gry; potem przepada. Decyzja Arka z 2027-01-02; czas leżenia to mój wybór.

**Wspólny czas** (`v0.5.101`, Postój pod dachem): piosenka 30 min, gitara 1 h (od `v0.5.125`, po znalezieniu, §1), karty 1 h, książka 1,5 h (trzeba ją znaleźć na regale, czasem w biurku albo stoliku nocnym), opowieść przy ogniu 2 h i 1 Opał (przy prądzie, od `v0.5.126` także w tekstach, oraz w upał i w łagodny spokojny czas to po prostu „Opowieść” bez ognia i bez Opału, Arek, `v0.5.104`). Każde raz do następnego snu. Poprawia nastrój od razu (3, 6, 9, 12) i zdejmuje dodatkowe zmęczenie po najbliższej nocy (3, 5, 8, 12; liczy się najlepsze zajęcie). Nie zapisuje gry. Pomysł i zgoda Arka z 2027-01-02; liczby to mój wybór.

### Światło i prąd

Latarka zużywa 12,5% na godzinę, 1 Część ładuje 30%. Pochodnia Matki pali się 1,5 h za 1 Opał i gaśnie w ulewie. Zgaszoną wcześniej można rozpalić znowu bez Opału, na tyle, ile zostało. Agregat stoi przy ok. 40% domów, prawie każdy zepsuty: lekko (35%: 1 Część, 30 min), średnio (30%: 2 Części, 60 min) albo mocno (20%: 3 Części, 90 min). Mniej więcej co siódmy jest sprawny i wymaga tylko Paliwa. Agregat na ranczu ma zawsze drobną usterkę. Przycisk mówi „Sprawdź” (życzenia Arka). 1 Paliwo daje 8 h prądu: światło, ładowanie latarki, gotowanie i nocleg bez Opału. Od `v0.5.131` karta mówi to wprost, a w domu z agregatem, który da się uruchomić, przypomina o nim wiersz w Postoju.

Pochodnie na ścianach (`v0.5.107`, Arek): w ciemnym domu bez prądu świecą na całym piętrze do 6 rano. Uchwyty płaci się raz w danym domu (Części: łagodna 1, właściwa 2, ostra 3), zapalenie piętra za każdym razem (Opał: 1, 2, 3). Pierwsze światło wieczoru: nastrój +6, przy świetle nastrój nie spada, po najbliższej nocy zmęczenie −4. Nie grzeją i nie zastępują ognia na noc.

### Odmiany świata

Jedna naraz, nigdy w pierwszej dobie, potem 24 h przerwy. Zaczynają się tylko po froncie przeczekanym pod dachem (`worldCondition.js`).

- **Podtopienia**, 36–60 h: rozlana woda nie zamyka drogi. Zalany dom można przeszukać, spać tylko na suchym piętrze lub poddaszu, gotować nie.
- **Śnieg**, 48–72 h: rzeki i jeziora są przejściem, ciepło ucieka o 40% szybciej, głód na dworze rośnie o 20% szybciej, wodę można topić.

### Zagrożenia w głębi lasu (`forestHazards.js`, `injuries.js`)

- Losowanie raz na minutę gry marszu w zwartym lesie: 1,2%. Zwierzęca ścieżka ×0,3, ciemno bez światła ×1,5, deszcz ×1,35, śnieg ×1,7, najwyżej 3,2%. Szosa, drogi, polany i brzeg lasu są bezpieczne.
- To szansa łączna. Zagrożenia, które nie pasują do warunków, nie zdarzają się, więc w ładny dzień zostaje około 0,8%.
- **Najpierw ostrzeżenie.** Matka mówi, co jest nie tak. Wystarczy stanąć na sekundę (po ciemku bez światła 3,5 s) albo wejść na ścieżkę lub wyjść z gęstwiny. Skutek przychodzi najwcześniej po 3 sekundach dalszego marszu.
- Najwyżej 2 urazy i 1 ciężki na dobę (od świtu), 20 minut spokoju po każdym, zgubienie drogi najwyżej raz na 6 h. Jedna osoba ma najwyżej jeden uraz.

| Zagrożenie | Kiedy | Skutek | Leczenie |
|---|---|---|---|
| Skręcona kostka | zawsze | tempo 65%, udźwig osoby 75%, 12–24 h | odpoczynek |
| Skaleczenie | zawsze | tempo 90%, 24–48 h, po 12 h w 20% choroba | przemycie za 1 Wodę usuwa ryzyko |
| Kleszcz | bez śniegu | nic od razu, po 12 h w 15% choroba | każdy postój go usuwa |
| Spadający konar | silny wiatr | zdrowie −25 (nigdy do zera), tempo 50%, udźwig osoby 20%, 30–36 h | odpoczynek; 1 Leki skraca o 18 h |
| Zgubienie drogi | poza ścieżką, w ciemności lub gęstej mgle | karta: powrót 30 min, latarka 10 min albo ryzyko 1–2 h błądzenia | nie dotyczy |
| Grząski grunt | podmokły las | tempo 70% przez 2 h, ciepło −20, zmęczenie +10 | odpoczynek |

**Ciężko skręcona noga (`js/badLeg.js`, Arek 2027-01-02).** W części domów stopień na schodach albo drabinie jest zgniły: pierwszy raz 50%, potem 20%, nie częściej niż raz na 6 dni, nigdy przed pierwszym snem ani po ciemku. Matka ostrzega i zawsze można zrezygnować. Podparcie kosztuje 1 Część i 30 min, ryzyko upadku to 70% przy Ojcu i 45% przy Matce. Noga goi się 44–62 h tylko pod dachem, potem jeszcze 40–50 h lekko boli w marszu. Leki skracają pobyt o 12 h (raz), okład o 5 h (raz dziennie, 1 Woda). Wyjść wolno, ale tempo spada o połowę, a pobyt wydłuża się o 6 h. Ojciec z taką nogą nie rąbie i nie poluje.

**Samotna wyprawa (`js/expedition.js`).** Raz dziennie, między 6:00 a 19:00, nie w ulewie. Idzie zdrowy rodzic: 2 h po okolicy albo 4 h dalej, po drodze jeden wybór. Zawsze przynosi Jedzenie, Wodę i Opał; Ojciec więcej Opału, Matka więcej Jedzenia. Ryzyko to skaleczenie albo przemoknięcie, nikt nie ginie. Liczby są wyborem Claude i czekają na ocenę Arka.

**Światło w domu (`js/indoorLight.js`, wybór Arka 2027-01-02).** To tylko wygląd. Cień mebla pada w stronę przeciwną do światła, które rodzina niesie, i zmienia kierunek, gdy ona idzie. Wysokie meble rzucają cień aż do ściany, niskie krótki. Przy pochodniach na ścianach cienie są słabsze i stoją w miejscu. W dzień i przy prądzie nic się nie przesuwa. Kurz widać w słońcu z okien, w świetle księżyca, latarki i ognia. Po wejściu dom odsłania się od drzwi, a latarka świeci od razu w głąb.

**Mokra ziemia (`js/wetGround.js`, wybór Arka 2027-01-02).** To tylko wygląd, na marsz i zdrowie nie wpływa. W mżawce ziemia robi się wilgotna i stają pierwsze kałuże, w ulewie mokra jest po niecałej godzinie. Potem schnie: w słońcu około 5 godzin, nocą i pod chmurami dłużej, szybciej na wietrze i w upale. Kałuże leżą zawsze w tych samych miejscach. Nocą widać je tylko wtedy, gdy odbijają latarkę, ogień, światło domu albo błyskawicę. Krople jaśnieją, gdy przelatują przez światło.

**Burza nad polem (wybór Arka 2027-01-02).** To też tylko wygląd. Wiatr kładzie trawę i zboże falą (`js/windField.js`): w ciszy ledwo, w burzy na całym polu; na zoranej ziemi, drogach, wodzie i śniegu fali nie ma. Przed deszczem, burzą, śniegiem i wichurą na pole nasuwa się cień chmury od strony, z której idzie front (`js/frontShadow.js`), a po froncie zjeżdża. Gdy Matka wyczuwa zmianę pogody, kamera powoli odjeżdża od niej w tę stronę i staje. Ziarna gradu: `js/hail.js`. Skutki gradu opisuje następny akapit.

**Ciężki Opał i wyjście po niego (decyzja Arka 2027-01-02, od `v0.5.121`, `js/woodTrip.js`).** Jeden Opał to ciężka szczapa i waży 5 kg (wcześniej 1,2; „ciężkie szczapy” to słowa Arka, od `v0.5.130`), więc zapas na jedną noc da się nieść, a na kilka nocy już spowalnia. Liczby to wybór Claude, czekają na ocenę.

- Pod dachem, gdy Opału jest mniej niż 6, w „Postoju” jest „Po opał”: idzie Ojciec albo Matka, drugie zostaje z Dzieckiem. Blisko 1 h (2 Opału), dalej 2 h (4 Opału). Ojciec bierze o 1 więcej, Matka rzadziej robi sobie krzywdę, w śniegu jest o 1 mniej.
- Najwyżej 2 wyjścia na dobę, od 5 do 21, nie w ulewie i gradzie. Nie idzie ktoś bez sił, zdrowia albo ze zranioną nogą; gdy ktoś leży ze skręconą nogą, zostaje wyprawa po zapasy.
- Co drugie wyjście ma zdarzenie z wyborem: płot, ślady, powalone drzewo, deszcz, cudza drewutnia. Najgorszy skutek to skaleczenie, skręcona kostka albo przemoknięcie. Po powrocie gra się zapisuje.

**Opis urazu (prośba Arka 2027-01-02, od `v0.5.121`).** W panelu „rodzina” każdy uraz ma wiersz z tym, jak bardzo jest świeży, a po dotknięciu wyjaśnienie, co boli i co pomaga, bez liczb (`describeInjury` w js/injuries.js).

**Jasność wnętrz (zgłoszenie Arka 2027-01-02, od `v0.5.120`).** Pokój bez światła ciemnieje razem z pogodą na dworze (`getRoomGloom` w js/weather.js): lekko w deszczu, śniegu, mgle i wichurze, mocno w burzy, ulewie i gradzie, stopniowo, gdy front nadchodzi i odchodzi, a rano i wieczorem szarzeje. Mgła nie wchodzi do domu, w ulewie i gęstej mgle nie ma smug z okien, a przy świetle w domu szyby pokazują noc albo burzę. W takim półmroku w dzień nadal da się szukać bez światła i nastrój się nie psuje, ale widać przycisk latarki.

**Duży grad (wybór Arka 2027-01-02, od `v0.5.119`, `js/hailStrike.js`).** Ma być częstym i wymagającym zagrożeniem. Liczby to wybór Claude, czekają na ocenę.

- Kiedy: w burzy zwykle 4 razy, w długim deszczu i wichurze 2–3 razy na front, średnio raz na kilkanaście godzin gry; nigdy w śnieżycy ani pierwszego dnia gry. Jeden opad trwa 24–40 sekund. Około 18 sekund wcześniej ktoś z rodziny go słyszy.
- Na dworze rodzina sama biegnie szybciej (x1,6, męczy), a na ziemi pojawiają się cienie z jasnym brzegiem. Po 2,3 s, później po 1,6 s, spada tam lodowa bryła. Ponad połowa leci tam, dokąd rodzina biegnie, i z czasem jest ich coraz więcej. Korony drzew zatrzymują część brył. Kończy to dopiero dach albo koniec opadu.
- „Skulcie się”: pierwsze trafienie skulonej rodziny przyjmują plecaki, raz na opad. Ruch przerywa skulenie.
- Pierwsze trafienie: „obici gradem” na 2 h (tempo x0,85) i gorszy nastrój. Drugie: jedno z rodziców ma stłuczony bark (16–26 h, tempo x0,85, udźwig osoby 75%, pomagają Leki). Następne tylko męczą i psują nastrój. Dziecko jest zasłonięte, zdrowia grad nie zabiera i nikt od niego nie ginie.
- W czasie gradu na dworze nie ma postoju, gotowania ani przeszukiwania. Postój zaczęty wcześniej, który przeczekał cały opad, kończy się statusem „obici gradem”.
- Trudność: na łagodnej rzadziej i wolniej, na ostrej gęściej i szybciej.
- Przez dwa dni zostają wgniecenia i położone zboże, także wtedy, gdy rodzina przespała grad pod dachem.

**Wilk (`js/wolf.js`, decyzje Arka 2027-01-02).** Starcie to ostateczność. W marszu skrajem lasu widać najpierw ślady, potem zrywają się wrony, potem wilk staje przy drzewach. Kto zawróci albo go obejdzie, ten nie walczy. Podejście bliżej albo czekanie zaczyna spotkanie, a czas gry wtedy stoi.

Co turę widać zamiar wilka i jedno dotknięcie wybiera wspólny plan rodziny, najwyżej 5 tur:

| Zamiar | Najlepsza odpowiedź | Czego nie robić |
|---|---|---|
| stoi i patrzy | przepłoszyć (kamyk, krzyk, tupanie; z pochodnią mocniej) | |
| zachodzi z boku | stanąć murem | cofać się |
| przywarował do skoku | stanąć murem, w zwarciu nóż | cofać się |
| ogląda się na las | cofać się powoli | |

- Ten sam plan dwa razy z rzędu działa słabiej. Wycofać można się zawsze. Noc, ulewa i wichura osłabiają hałas i strzał.
- Łuk ma jeden strzał na spotkanie. Chybiony kieruje wilka na Dziecko, które rzuciło kamykiem. Trafiony wilk ucieka i wraca później ranny.
- Nóż działa tylko w zwarciu, w 75% kosztuje ranę, a wilk ginie od niego w 25% trafień. Łupu nie ma, nastrój spada.
- Lekka rana to „pogryziona ręka” (24–36 h). Głęboka rana nogi rodzica (30%, na łagodnej 15%, na ostrej 45% ugryzień) działa jak ciężko skręcona noga: 40–58 h w domu, opieka i wyprawy drugiego rodzica. Po dwóch ugryzieniach wilk odchodzi. Dziecko dostaje tylko lekką ranę i nie ginie; rodzic bez zdrowia kończy „Złym snem”.
- Pierwszy wilk jest młody i nie gryzie, drugi jest głodny (można rzucić 1 Jedzenie), trzeci pilnuje miejsca i przepuszcza, gdy rodzina się cofnie. Najwyżej 3 spotkania na świat, co najmniej 72 h odstępu (po rzuconym jedzeniu 48 h, po obejściu 24 h), nigdy przed pierwszym snem ani z kimś unieruchomionym.
- Liczby są wyborem Claude i czekają na ocenę Arka. Broń palna będzie osobną wersją.

Odpoczynek leczy dwa razy szybciej niż marsz. Rodzina idzie tempem najsłabszej osoby, urazy się nie mnożą. Choroba po ranie lub kleszczu jest od razu widoczna i wystarczy na nią 1 Leki.

## 3. Zasady budowania gry

- 960×540 (na komputerze dopasowane do okna), pixel art 1:1, wyblakła paleta, światło według pory dnia na dworze (`js/sunShadow.js`) i z okien (`js/skyLight.js`): cienie rano padają na zachód, w południe krótko na południe, wieczorem na wschód. Chmury je gaszą, w nocy ich nie ma, a księżyc nie rzuca cieni na dworze i nie ma faz. Księżyc rysuje plamę na podłodze, ale pokoju nie rozjaśnia.
- Świat wynika z numeru świata, bez `Math.random()`. Kolejne warstwy (woda, śnieg, wzniesienia) nie zmieniają geografii.
- Rodzina nigdy nie może utknąć. Każda przeszkoda ma obejście, każdy uraz leczy się bez zapasów.
- Zła rzecz nie dzieje się bez ostrzeżenia i bez możliwości wycofania się.
- Większy krok zaczyna się od raportu Perplexity w `docs/`, a zmiana zasad od zgody Arka.
- Każdy krok to osobna mała wersja, testy oszczędnie (`AGENTS.md`).

## 4. Wdrożenia

Każda wersja ma tu wiersz. Pilnuje tego `tests/smoke.mjs`.

Szczegóły każdej pozycji są w `TASKS.md`.

| Wersja | Co weszło |
|---|---|
| do `v0.5.6` | Dom i wnętrza, zunifikowany świat, pogoda, noc, potrzeby, gotowanie, lasy, rzeki, drogi boczne, farmy i wioski |
| `v0.5.7` | „Zły sen”, nowa mapa w każdej grze, teren wczytywany w tle |
| `v0.5.8` | Wygląd obiektów po przeszukaniu, scenariusze Playwright |
| `v0.5.9`–`v0.5.10` | Generator pomieszczeń i budynków, odmiany mebli, piętra, poddasza, piwnice |
| `v0.5.11` | Naprawa chodzenia po kliknięciu |
| `v0.5.12`–`v0.5.14` | Splądrowane domy, łom, szczeliny dla Dziecka, zapis przy odpoczynku, czytelne schody i włazy |
| `v0.5.15`–`v0.5.16` | Postój w drodze, szopy i stodoły jako schronienie, pogoda widoczna z domu |
| `v0.5.17`–`v0.5.19` | Joystick i przycisk akcji, woda z rzek, panel „Rodzina” |
| `v0.5.20`–`v0.5.22` | Powrót do przerwanego marszu, minimum jedzenia, gotowanie zabiera czas |
| `v0.5.23`–`v0.5.24` | Ciemne noce i piwnice, żółte agregaty, światło tylko ze źródeł |
| `v0.5.25`–`v0.5.26` | Błysk w oddali, pięć zdarzeń na postoju |
| `v0.5.27` | Podtopienia |
| `v0.5.28` | Drogi szybsze niż na przełaj |
| `v0.5.29`, `v0.5.31` | Śnieg i jego koszty |
| `v0.5.30`, `v0.5.32` | Łagodne wzniesienia i skarpy |
| `v0.5.33` | Prawdziwe lasy |
| `v0.5.34` | Zagrożenia w lesie, urazy i leczenie odpoczynkiem |
| `v0.5.35` | Schody marszem w obie strony, napisy nad ciemnością, sen na suchym piętrze zalanego domu |
| `v0.5.36` | Losowane scenariusze testowe z numerem |
| `v0.5.37` | Minimalistyczny interfejs w trzech wyglądach do porównania |
| `v0.5.38` | Pion na cały ekran, ekran startowy z zachętą do poziomu |
| `v0.5.39` | Ekran startowy pokazuje świat z większej odległości i zbliża się do rodziny |
| `v0.5.40` | Nocleg za sam Opał, ciepła lub zimna noc, śniadanie, Popas, kolacja i premie z jedzenia |
| `v0.5.41` | Popas nazywa się Obiad i jest ciepły, za 1 Opał |
| `v0.5.42` | Przyciski pomocy przy osobie dopiero ze statusem |
| `v0.5.43` | Jeden wygląd „Przy rodzinie”, panel boczny z ogólnym stanem rodziny, „Sprzęt” zamiast „Światła” |
| `v0.5.44` | Panel rodziny i przeszukiwanie po podwójnym dotknięciu |
| `v0.5.45` | Przycisk „rodzina” pod menu |
| `v0.5.46` | Wspólny posiłek naprawdę syci głodną rodzinę, dziennik gry do skopiowania z menu |
| `v0.5.47` | Śniadanie, obiad i kolacja zawsze widoczne w postoju |
| `v0.5.48` | Scena upływu czasu przy postoju, posiłku, gotowaniu i śnie |
| `v0.5.49` | Światło z okien wędruje w ciągu dnia, nocą świeci księżyc |
| `v0.5.50` | Dziecko zadaje pytania w marszu i w scenach upływu czasu, dziesięć odsłon tajemnicy |
| `v0.5.51` | Łuk i polowanie na sarny, łom i nóż w Sprzęcie, zaryglowane szopy |
| `v0.5.52` | Część szafek ściennych do przeszukania, „zapal latarkę” przy rodzinie |
| `v0.5.53` | Cienie na dworze idą za słońcem i chmurami, barwy świtu i zmierzchu, pochodnia obok latarki |
| `v0.5.54` | Drobne znaki natury (sam wygląd): rosa i mgiełka o świcie, wieczorne loty ptaków, świetliki po zmroku |
| `v0.5.55` | Przy joysticku przycisk czynności pod prawym kciukiem; bliską sarnę można nim upolować |
| `v0.5.56` | Agregaty: „Sprawdź”, trzy stopnie usterek (1–3 Części), rzadko sprawny |
| `v0.5.57` | Gra tylko w poziomie; teren wraca po przełączeniu aplikacji |
| `v0.5.58` | Łuk w piwnicy albo szopie, znaleziska pasują do mebli |
| `v0.5.59` | Łuk w aucie albo szopie po drodze i pierwsza lekcja polowania |
| `v0.5.60` | Dziecko wchodzi do zakleszczonego auta i zawalonych szop, pierwsze ostrzeżenie Matki |
| `v0.5.61` | Zrujnowane szopy w dwóch odmianach, odgruzowanie, łom się wygina, rąbanie drzewa trwa 20 min |
| `v0.5.62` | Domy układane jak prawdziwe: strefa dzienna i nocna, korytarz, małe łazienki, cztery układy |
| `v0.5.63` | Statusy zamiast liczb skutków, zmienny los zmęczenia, głodu, pragnienia i chłodu |
| `v0.5.64` | Sklepik ma wnętrze sklepu: regały, lada, lodówka na napoje i zaplecze |
| `v0.5.65` | Menu szopy ma jeden „Postój”; odpoczynek, noce i posiłki są w środku |
| `v0.5.66` | Meble, dachy domów i skarpy narysowane od nowa; gazety i ubrania leżą przy przeszukanych meblach |
| `v0.5.67` | Rodzina wyczuwa, jaka będzie noc; ciepłe noce bez Opału i rzadkie załamania pogody w trakcie snu |
| `v0.5.68` | Schody, drabiny i włazy tylko po kliknięciu, nigdy samym marszem |
| `v0.5.69` | Wiarygodny powód przy każdym wejściu tylko dla Dziecka; osobne teksty dla ciężarówki, skrzyń i kontenera |
| `v0.5.70` | Meble frontem do pokoju przy każdej ścianie, bałagan tylko po dawnych gościach, latarka i pochodnia pod „rodzina”, gaszenie pochodni |
| `v0.5.71` | Zdania pasują do miejsca i pogody: szopa bez okien, prąd zamiast ognia, pod dachem nikt nie moknie, jagód nie ma na śniegu |
| `v0.5.72` | Pierwszy dźwięk: wiatr robiony w kodzie, głośność i wyciszenie w menu |
| `v0.5.73` | Podpowiedzi sterowania jako drobny podpis pod kwestią, zależny od urządzenia |
| `v0.5.74` | Podpowiedzi sterowania osobno od kwestii: jedno ciche zdanie na dole ekranu |
| `v0.5.75` | Kroki rodziny na dworze z nagrania Arka |
| `v0.5.76` | Skrzypiące drzwi z nagrań Arka, deszcz robiony w kodzie |
| `v0.5.77` | Muzyka co jakiś czas: sześć utworów wybranych przez Arka |
| `v0.5.78` | Kroki w domu: deski, linoleum, kafelki, beton |
| `v0.5.79` | Dźwięk szuflady przy przeszukiwaniu mebli z szufladami |
| `v0.5.80` | „Porąb” dopiero po wzięciu siekiery do ręki, żółty przycisk po prawej |
| `v0.5.81` | Posiłki w jednym panelu: w terenie obiad z ogniska, pod dachem danie z garnka; premia pod dachem 10 h, w terenie 8 h |
| `v0.5.82` | Dłuższe, zazębiające się pory posiłków; szybki lunch w terenie; dania z garnka wzmacniają też marsz, dwa razy mocniej niż obiad z ogniska; pogoda i noc wprost w panelu; scena pierwszego wieczoru |
| `v0.5.83` | Teksty pierwszego wieczoru pasują też po zmroku, w ciepłą noc i bez opału |
| `v0.5.84` | Czołówka twórcy ARQDIUSZ na czas wczytywania gry |
| `v0.5.85` | Szybki lunch nie zabiera obiadu w terenie; premia z posiłku w terenie trwa 6 h |
| `v0.5.86` | Noc na dworze: zimniej, marsz bardziej męczy, Dziecko robi się senne; pochodnia łagodzi zimno |
| `v0.5.87` | „Ciepły posiłek” rozwijany, z wyraźnym „ugotuj” przy daniach; obiad wraca pod dach jako tańsza opcja, 1 Jedzenie zamiast 2; muzyka troszkę częściej |
| `v0.5.88` | Leczą dania z garnka, nie kolacja; sama noc leczy o połowę słabiej; wywar przed snem działa obok premii z posiłku |
| `v0.5.89` | Stan rodziny: pogoda na górze, przyczyny wolnego marszu, premia z wyjaśnieniem na dole; mocniejsze premie z posiłków |
| `v0.5.90` | Muzyka w domu i przy wyruszeniu w drogę, cichnie w czasie akcji |
| `v0.5.91` | Polowanie ogranicza zmęczenie Ojca, nie doba; po upolowaną sarnę trzeba podejść i ją zebrać |
| `v0.5.92` | Teksty na ekranie nie gasną same i mają krzyżyk; kreska rozmowy nie wchodzi na postać |
| `v0.5.93` | Podwórze startowej farmy inne w każdej grze, „znam już drogę” bez lekcji |
| `v0.5.94` | Pierwsza mała misja „Ubrania”: materiał, naprawa pod dachem, łata; bez naprawy Dziecko szybciej marznie |
| `v0.5.95` | Kreator małych misji: kurtka, spodnie albo buty Dziecka, skutek od razu, bez terminu, misje wracają |
| `v0.5.96` | Reszta misji z raportu: Ojciec, plecak, latarka, koc, rękawice i cztery misje domowe |
| `v0.5.97` | Szopa bez wnętrza ma „Schronienie” z panelem rodziny; „ugotuj” jak zwykły przycisk |
| `v0.5.98` | „i” w panelu rodziny: krótki poradnik przy pięciu widokach |
| `v0.5.99` | Panel dalej od prawej krawędzi, numer wersji poza zaokrąglonym rogiem telefonu |
| `v0.5.100` | Zasoby jako lista; „wyrzuć 1” po rozwinięciu wiersza, wyrzucone rzeczy leżą dwie doby i można je podnieść |
| `v0.5.101` | „Wspólny czas” w Postoju pod dachem: piosenka, karty, książka, opowieść przy ogniu; nastrój i spokojniejsza noc |
| `v0.5.102` | Ciemno to ciemno: bez źródła światła nie ma kręgu wokół rodziny, nocą ciemno też w domu; błyskawica odsłania teren |
| `v0.5.103` | Jaśniejsza dzienna ulewa, postęp misji, „Przeczekaj” zamiast płatnego odpoczynku, postój w drodze bez wody, znikające komunikaty przeszukiwania |
| `v0.5.104` | Zbliżenie na Matkę przy przeczuciu frontu, dłuższe scenki i kwestie, wiatr z przerwami, głosy ptaków i samotny przelot, opowieść bez ognia, gdy ciepło |
| `v0.5.105` | Trzy poziomy trudności i upał: pragnienie, cień, osłabienie, udar |
| `v0.5.106` | W domu światło latarki i pochodni nie przechodzi przez ściany |
| `v0.5.107` | Pochodnie na ścianach w domu bez prądu, koszt zależny od trudności, lepszy nastrój i sen |
| `v0.5.108` | Licznik postoju w drodze, Dziecko męczy się długim marszem, nastrój wpływa na marsz, zmęczenie i choroby |
| `v0.5.109` | Siedem nowych zdarzeń na postoju: pies, tabliczka, mrówki, ciepły kamień, zając, rosa, kamyk w bucie |
| `v0.5.110` | Przegląd tekstów postoju i udaru. W deszczu nie trafia się rosa, mrówki ani ciepły kamień |
| `v0.5.111` | Ciężko skręcona noga po zgniłym stopniu, 2–3 dni w domu, okład i samotna wyprawa drugiego rodzica |
| `v0.5.112` | Przegląd tekstów o skręconej nodze i samotnej wyprawie, zasady bez zmian |
| `v0.5.113` | Wilk na skraju lasu: ślady, obejście i tury, w których działa cała rodzina |
| `v0.5.114` | Przegląd tekstów wilka: po ugryzieniu rodzina mówi o ranie, zasady bez zmian |
| `v0.5.115` | Mokry świat: kałuże, mokry asfalt, odbicia światła i błyskawic, powolne schnięcie. Tylko wygląd |
| `v0.5.116` | Światło w domu: cienie mebli od latarki i ognia, kurz w smugach, dom odsłaniany po wejściu. Tylko wygląd |
| `v0.5.117` | Burza nad polem: fale wiatru w trawie i zbożu, cień frontu, grad, wolny ruch kamery przed burzą. Tylko wygląd i dźwięk |
| `v0.5.118` | Wycinki gazet w domach: osiem krótkich historii z bliska i rozmowa rodziny po każdej |
| `v0.5.119` | Duży grad: cienie, z których trzeba zejść, bieg pod dach, „skulcie się”, skutki trafień i ślady na polach |
| `v0.5.120` | Jasność wnętrz zgodna z pogodą: półmrok w burzy, gradzie i deszczu, mgła zostaje na dworze, ciemne szyby w oświetlonym domu |
| `v0.5.121` | Ciężki Opał i samotne wyjście po niego; rozwijany opis urazów w panelu rodziny |
| `v0.5.122` | Przegląd tekstów wyjścia po Opał, zasady bez zmian |
| `v0.5.123` | Ciepły posiłek daje jedną premię z celem (marsz, odpoczynek, leczenie), w wersji pełnej albo skromnej; mniejsze posiłki ją wzmacniają; obfite śniadanie i „Zahartowani” |
| `v0.5.124` | Naprawiona scena gotowania wywaru („Matka gotuje undefined”), przegląd tekstów posiłków |
| `v0.5.125` | Gitara Ojca w salonie na ranczu i granie we „Wspólnym czasie”, z muzyką od Arka; wersja demo na pierwszą dobę z planszą końcową i paczką na itch.io; zajawka 15 s |
| `v0.5.126` | Opowieść w domu z prądem nie mówi już o ogniu |
| `v0.5.127` | Widoczny przycisk pełnego ekranu na ekranie startowym, a w demo także ikona obok menu |
| `v0.5.128` | Na komputerze gra wypełnia całe okno przeglądarki, bez czarnych pasów |
| `v0.5.129` | Scenki przy zdarzeniu podczas szukania z komentarzem Matki; przy nich i przy zapowiedzi pogody gra stoi i czeka na ×; przełącznik „Scenki” w menu |
| `v0.5.130` | Opał liczony w „ciężkich szczapach” (słowa Arka); opisy oddają jego ciężar |
| `v0.5.131` | Nowa gra zaczyna się po zmroku, a agregat na ranczu uczy, kiedy warto zużyć Paliwo; jaśniejsze karty agregatu; scena znalezienia gitary |
| `v0.5.132` | Samouczek: pulsujące podpowiedzi czekające na ×, objaśnienie panelu rodziny, „Pomoc” w menu |
| `v0.5.133` | Podpowiedzi samouczka na czarnym pasie na środku ekranu, reszta kadru przygasa; żółte zdania lekcji (`js/film.js`) zostają, aż gracz dotknie × albo zastąpi je następne |

## 5. Znane braki

- Wybór, kto wyciąga rzeczy z bagażnika, naczepy, kąta szopy itp., nie zabiera czasu gry, choć dane go przewidują (10, 12 i 20 min). Zmiana zasad, czeka na Arka.
- Ścięte drzewo nadal stoi na mapie.
- Po kliknięciu rodzina wybiera trasę najkrótszą, nie najszybszą.
- Sarny nie widzą skarp.
- Stodoły i warsztaty mają stałe bryły.
- Bilans Leków z zagrożeniami w lesie nie był mierzony. Rodzina zaczyna z 1 sztuką (raport zakładał 2), więc każdy uraz leczy się też samym odpoczynkiem.
- Gry nie sprawdzano na prawdziwym telefonie, tylko na emulowanym.
