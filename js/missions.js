// Kreator małych misji rodziny (docs/QUESTS_SPEC.md). Coś się psuje, skutek czuć od razu i trwa do naprawy.
// Nie ma terminu i nic nie jest zablokowane. Nowa misja to jeden wpis w `MISSION_LIST`.

/** W czym rodzina czego szuka. Klucze to rodzaje mebli z wnętrz. */
const CLOTH = Object.freeze({ wardrobe: 'kawałek grubej zasłony', dresser: 'stary lniany obrus', trunk: 'stary płaszcz', double_bed: 'mocne prześcieradło', child_bed: 'mocne prześcieradło', sofa: 'gruba narzuta', towel_shelf: 'mocny ręcznik' });
const LEATHER = Object.freeze({ wardrobe: 'stary skórzany but', dresser: 'gruby pasek', trunk: 'skórzany pas', workbench: 'klej i dratwa', crate: 'kawałek gumy' });
const TOOLS = Object.freeze({ workbench: 'zwój drutu', crate: 'garść gwoździ', barrel: 'kawałek blachy', cupboard: 'stara szczotka', desk: 'pilnik i spinacze', wall_unit: 'taśma izolacyjna', nightstand: 'sprężynka', trunk: 'skórzany troczek' });
const WOOD = Object.freeze({ workbench: 'listwy i gwoździe', crate: 'deski ze skrzyni', barrel: 'klepki z beczki', cupboard: 'kit do okien', wardrobe: 'gruby koc na uszczelkę', towel_shelf: 'stare szmaty' });

/**
 * `effect` i `factor`: co i ile razy się zmienia (`who`: komu, brak znaczy wszystkim; `wood` to dodatkowy Opał na noc).
 * `pool`: kiedy może się zacząć (`crawl`: Dziecko się przeciska, `search`: przeszukiwanie, `rest`: pobudka pod dachem).
 * `isHouse`: dotyczy tylko budynku, w którym się zaczęła, i znika po wyjściu. `hit`: skutek w chwili zdarzenia.
 * `cost`: zapas zużywany przy naprawie; bez niego naprawa jest prowizoryczna, dłuższa i męcząca.
 */
export const MISSION_LIST = Object.freeze({
  sleeve: {
    name: 'Kurtka', tag: 'podarty rękaw', word: 'podarty rękaw, Dziecko marznie', who: 'child', effect: 'warmth', factor: 1.8, pool: ['crawl', 'search'],
    hit: { warmth: -10 }, finds: CLOTH, mender: 'mother', torn: '#d6b296', patch: '#4d6470',
    starts: ['Pokaż rękaw. Rozdarty na całej długości, zmarzniesz w tym. Trzeba znaleźć coś na łatę.', 'Znowu rękaw. Wieje ci prosto pod kurtkę. Poszukajmy materiału.'],
    why: 'Przez rozdarty rękaw wieje, więc na dworze Dziecko szybko traci ciepło.',
    done: 'Matka zaszyła rękaw. Łata trzyma mocno.',
    scene: ['Matka nawleka igłę. Dziecko trzyma materiał.', '„Nie wierć się”. Dziecko prawie się nie wierci.', 'Łata jest krzywa, ale trzyma.']
  },
  trousers: {
    name: 'Spodnie', tag: 'podarta nogawka', word: 'podarta nogawka, Dziecko się męczy', who: 'child', effect: 'fatigue', factor: 1.7, pool: ['crawl', 'search'],
    hit: { fatigue: 8 }, finds: CLOTH, mender: 'mother', torn: '#d6b296', patch: '#8a7146',
    starts: ['Nogawka rozpruta aż do kolana. Tak daleko nie zajdziesz. Trzeba to czymś załatać.', 'I znowu spodnie. Plącze ci się ta nogawka. Poszukajmy materiału.'],
    why: 'Rozpruta nogawka plącze się przy każdym kroku, więc Dziecko szybko się męczy.',
    done: 'Matka zaszyła nogawkę. Dziecko znowu może biegać.',
    scene: ['Matka układa nogawkę na kolanie.', 'Ścieg za ściegiem. Nikt się nie odzywa.', 'Dziecko robi przysiad na próbę. Szew trzyma.']
  },
  shoes: {
    name: 'Buty Dziecka', tag: 'odpada podeszwa', word: 'odpada podeszwa, idziecie wolniej', effect: 'speed', factor: 0.78, pool: ['crawl', 'search'], owner: 'child',
    march: 'Dziecku odpada podeszwa, więc idziecie jego tempem.',
    hit: {}, finds: LEATHER, mender: 'father', torn: '#c2b593', patch: '#9a6238',
    starts: ['Podeszwa ledwo się trzyma. Zwolnijmy, zanim zgubisz but. Trzeba znaleźć skórę albo klej.', 'Podeszwa znowu odchodzi. Idźmy powoli i poszukajmy czegoś do naprawy.'],
    why: 'Dziecku odpada podeszwa, więc wszyscy idą jego tempem.',
    done: 'Ojciec przykleił i przeszył podeszwę. But trzyma.',
    scene: ['Ojciec zdejmuje Dziecku but i ogląda podeszwę.', 'Skóra jest twarda. Ojciec przeszywa ją powoli.', 'But trzyma. Dziecko tupie, żeby sprawdzić.']
  },
  boots: {
    name: 'Buty Ojca', tag: 'przecieka but', word: 'przecieka but, Ojciec zwalnia', effect: 'speed', factor: 0.82, pool: ['search', 'rest'], owner: 'father', speaker: 'father',
    march: 'Ojciec owinął stopę szmatą i prowadzi wolniej.', cost: { parts: 1 },
    hit: { fatigue: 6, who: 'father' }, finds: LEATHER, mender: 'father', torn: '#c2b593', patch: '#9a6238',
    starts: ['Podeszwa odchodzi mi przy palcach. Owinę nogę szmatą, ale potrzeba czegoś na naprawę.', 'Ten but znów przecieka. Muszę go porządnie zreperować.'],
    why: 'Ojcu przecieka but, więc prowadzi rodzinę wolniej.',
    done: 'Ojciec podbił but. Stopa jest sucha.',
    scene: ['Ojciec ściąga but. Skarpeta mokra na wylot.', 'Matka ocenia podeszwę. „Wytrzyma”.', 'Ojciec wstaje i sprawdza krok.']
  },
  torch: {
    name: 'Latarka', word: 'miga, bateria ucieka', effect: 'light', factor: 2.2, pool: ['search', 'rest'], speaker: 'father', cost: { parts: 1 },
    hit: {}, finds: TOOLS, mender: 'father', patch: '#969ea1',
    starts: ['Latarka gaśnie przy każdym potrząśnięciu. Styk padł. Poszukajmy czegoś do naprawy.', 'Znowu miga. Bateria leci w oczach. Trzeba to zreperować.'],
    why: 'Styk w latarce przerywa, więc bateria wyczerpuje się dużo szybciej.',
    done: 'Ojciec wyczyścił styk. Latarka świeci równo.',
    scene: ['Ojciec rozkręca latarkę na kolanie.', 'Matka sprawdza zapas, Dziecko trzyma śrubkę.', 'Pstryk. Światło stoi równo.']
  },
  strap: {
    name: 'Plecak', tag: 'urwany pasek', word: 'puszcza pasek, Ojciec się męczy', who: 'father', effect: 'fatigue', factor: 1.6, pool: ['search', 'rest'], speaker: 'father', cost: { parts: 1 },
    hit: { fatigue: 8, who: 'father' }, finds: LEATHER, mender: 'mother', patch: '#614d38',
    starts: ['Pasek plecaka puszcza. Niosę go na jednym ramieniu. Trzeba go wzmocnić.', 'Pasek znowu się pruje. Potrzebujemy rzemienia.'],
    why: 'Pasek ledwo trzyma, więc Ojciec męczy się dużo szybciej.',
    done: 'Matka przeszyła pasek. Plecak siedzi, jak trzeba.',
    scene: ['Ojciec kładzie plecak na kolanach.', 'Matka przeszywa rzemień dwa razy.', 'Ojciec zarzuca plecak. Nic nie trzeszczy.']
  },
  gloves: {
    name: 'Rękawice', tag: 'zimne ręce', word: 'Dziecko ma zimne ręce', who: 'child', effect: 'warmth', factor: 1.4, pool: ['rest'],
    hit: { warmth: -8 }, finds: CLOTH, mender: 'mother', patch: '#8f5a46',
    starts: ['Chowasz ręce w rękawy. Zgubiła się rękawica. Uszyjemy nową, tylko z czego?', 'Znowu zimne ręce. Rękawice się rozpadły. Poszukajmy materiału.'],
    why: 'Dziecko nie ma rękawic i na dworze szybko marznie.',
    done: 'Matka uszyła rękawice. Dziecko samo wybrało guzik.',
    scene: ['Matka obrysowuje dłoń Dziecka na materiale.', 'Dziecko długo wybiera guzik.', 'Rękawice są trochę za duże. Na zapas.']
  },
  blanket: {
    name: 'Koc', word: 'mokry koc, sen nie daje sił', effect: 'sleep', factor: 0.65, pool: ['rest'], cost: { wood: 1 },
    hit: { morale: -8 }, finds: CLOTH, mender: 'mother', patch: '#6e5f4a',
    starts: ['Koc przemókł w nocy na wylot. Na takim nikt nie wypocznie. Trzeba go wysuszyć i zacerować.', 'Koc znów mokry i dziurawy. Poszukajmy czegoś na łaty.'],
    why: 'Na mokrym kocu śpi się źle i rano jesteście mniej wypoczęci.',
    done: 'Matka wysuszyła i zacerowała koc. Jest suchy i ciepły.',
    scene: ['Matka rozwiesza koc przy ogniu.', 'Dziecko dokłada drewienko po drewienku.', 'Koc pachnie dymem, ale jest suchy.']
  },
  draught: {
    name: 'Okno', word: 'przeciąg, noc zje więcej Opału', effect: 'wood', factor: 1, pool: ['rest'], isHouse: true, speaker: 'father', cost: { parts: 1 },
    hit: { warmth: -8, who: 'all' }, finds: WOOD, mender: 'father', patch: '#7d5936',
    starts: ['Słyszycie, jak gwiżdże w kuchni? Okno nie trzyma. Jeśli mamy tu zostać, trzeba je uszczelnić.', 'Ta rama też puszcza wiatr. Poszukam czegoś na uszczelkę.'],
    why: 'Wiatr wchodzi przez okno i na ciepłą noc w tym domu idzie więcej Opału.',
    done: 'Ojciec uszczelnił okno. Gwizd ucichł.',
    scene: ['Ojciec przykłada dłoń do ramy i szuka szpary.', 'Dziecko przytrzymuje deskę.', 'Wiatr stuka w szybę i zostaje na dworze.']
  },
  roof: {
    name: 'Dach', word: 'cieknie, wszystkim markotno', effect: 'morale', factor: 3, pool: ['rest'], isHouse: true, cost: { parts: 2 },
    hit: { morale: -10, who: 'all' }, finds: WOOD, mender: 'father', patch: '#4f3825',
    starts: ['Na suficie świeża smuga. Dach puścił. Dopóki tu jesteśmy, trzeba go załatać.', 'Znowu kapie do wiadra. Potrzebne deski i gwoździe.'],
    why: 'Woda kapie do wiadra i w tym domu szybko psuje się wam nastrój.',
    done: 'Ojciec załatał dach. Nic już nie kapie.',
    scene: ['Ojciec przystawia drabinę. Dziecko pokazuje smugę.', 'Młotek stuka nad głowami.', 'Ostatnia kropla spada do wiadra.']
  },
  smoke: {
    name: 'Komin', word: 'dymi, gotowanie trwa dłużej', effect: 'cook', factor: 1.6, pool: ['rest'], isHouse: true, cost: { parts: 1 },
    hit: { morale: -8, who: 'all' }, finds: TOOLS, mender: 'father', patch: '#63696c',
    starts: ['Dym wraca do izby, komin się zatkał. Na takim ogniu długo się gotuje. Przeczyśćmy go.', 'Znowu szczypie w oczy. Komin słabo ciągnie, trzeba drutu.'],
    why: 'Komin słabo ciągnie, więc gotowanie w tym domu trwa dłużej.',
    done: 'Ojciec przepchał komin. Ogień pali się równo.',
    scene: ['Ojciec wsuwa drut w komin. Sypie się sadza.', 'Matka pilnuje ognia i mruży oczy.', 'Płomień idzie prosto w górę.']
  },
  curtain: {
    name: 'Zasłona', word: 'Dziecko źle śpi', who: 'child', effect: 'sleep', factor: 0.55, pool: ['rest'], isHouse: true,
    hit: { fatigue: 8, who: 'child' }, finds: CLOTH, mender: 'mother', patch: '#57606a',
    starts: ['Księżyc świecił ci w twarz całą noc. Trzeba tu czymś zasłonić okno.', 'Znowu nie śpisz przez to okno. Uszyję zasłonę.'],
    why: 'Światło z okna budzi Dziecko i w tym domu słabo wypoczywa.',
    done: 'Matka uszyła zasłonę, Ojciec ją zawiesił. Będzie ciemno.',
    scene: ['Matka zszywa dwa kawałki w jeden.', 'Ojciec wbija gwóźdź nad oknem.', 'W izbie robi się przytulnie i ciemno.']
  }
});
const IDS = Object.keys(MISSION_LIST);
const ALL = ['father', 'mother', 'child'];

export const MISSIONS = Object.freeze({
  pieces: 2,
  mendMinutes: 20,
  /** Bez potrzebnego zapasu naprawa jest prowizoryczna: tyle minut dłużej i tyle zmęczenia dla rodziców. */
  improvisedMinutes: 60,
  improvisedFatigue: 10,
  /** Szansa zdarzenia: po zadrapaniach, spokojnym przeciśnięciu się, przeszukaniu na dworze i po nocy pod dachem. */
  chance: Object.freeze({ scratch: 0.6, safe: 0.35, search: 0.1, rest: 0.35 }),
  /** Przerwa od ostatniej naprawy w godzinach; po długiej ciszy coś zdarza się na pewno. */
  quiet: 24,
  longQuiet: 72,
  /** Tyle ostatnich misji nie wraca, żeby się nie powtarzały. */
  memory: 5
});
const STARTS_IN = new Set(['wardrobe', 'dresser']);

/** `house`: budynek misji domowej. `here`: gdzie teraz jest rodzina (ustawia js/game.js, nie jest zapisywane). */
export function createMissionState() {
  return { active: null, spots: [], patches: [], recent: [], endedAt: null, count: 0, house: null, here: null };
}

const uniqueStrings = (list) => [...new Set(Array.isArray(list) ? list.filter((id) => typeof id === 'string') : [])];

export function sanitizeMissions(raw) {
  const out = createMissionState();
  if (!raw || typeof raw !== 'object') return out;
  if (IDS.includes(raw.active) && (!MISSION_LIST[raw.active].isHouse || typeof raw.house === 'string')) {
    out.active = raw.active;
    out.spots = uniqueStrings(raw.spots).slice(0, MISSIONS.pieces);
    if (MISSION_LIST[raw.active].isHouse) out.house = raw.house;
  }
  out.patches = uniqueStrings(raw.patches).filter((id) => MISSION_LIST[id]?.torn);
  out.recent = (Array.isArray(raw.recent) ? raw.recent : []).filter((id) => IDS.includes(id)).slice(-MISSIONS.memory);
  out.endedAt = Number.isFinite(raw.endedAt) ? raw.endedAt : null;
  out.count = Number.isFinite(raw.count) ? Math.max(0, Math.floor(raw.count)) : 0;
  return out;
}

const isReady = (missions) => missions.spots.length >= MISSIONS.pieces;
const isQuiet = (missions, gameHours, hours) => missions.endedAt !== null && gameHours - missions.endedAt < hours;
const isFelt = (missions) => {
  const mission = MISSION_LIST[missions?.active];
  return mission && (!mission.isHouse || missions.house === missions.here) ? mission : null;
};

/**
 * Zaczyna misję z puli `pool`, inną niż ostatnie. Pierwsza w grze z przeciskania albo szukania to zawsze rękaw.
 * @param {{ pool: 'crawl'|'search'|'rest', house?: string|null }} options `house`: dom z oknem i kominem, w którym śpią
 */
function startMission(missions, members, rng, { pool, house = null }) {
  const fits = IDS.filter((id) => MISSION_LIST[id].pool.includes(pool) && (house || !MISSION_LIST[id].isHouse));
  const fresh = fits.filter((id) => !missions.recent.includes(id));
  const choices = !missions.count && pool !== 'rest' ? ['sleeve'] : fresh.length ? fresh : fits.filter((id) => id !== missions.recent.at(-1));
  const id = choices[Math.floor(rng() * choices.length)];
  const { hit, starts, isHouse, speaker = 'mother' } = MISSION_LIST[id];
  const isAgain = missions.recent.includes(id) || missions.patches.includes(id);
  Object.assign(missions, {
    active: id, spots: [], house: isHouse ? house : null, here: isHouse ? house : missions.here,
    recent: [...missions.recent, id].slice(-MISSIONS.memory), count: missions.count + 1, patches: missions.patches.filter((p) => p !== id)
  });
  const { who = 'child', warmth = 0, fatigue = 0, morale = 0 } = hit;
  for (const role of who === 'all' ? ALL : [who]) {
    const m = members[role];
    m.warmth = Math.max(0, m.warmth + warmth);
    m.fatigue = Math.min(100, m.fatigue + fatigue);
    m.morale = Math.max(0, m.morale + morale);
  }
  return { speakerRole: speaker, text: starts[isAgain ? 1 : 0] };
}

/**
 * Dziecko gdzieś się przeciskało albo rodzina coś przeszukała na dworze. Pierwsze zadrapania zawsze kończą się rozdarciem.
 * @param {'scratch'|'safe'|'search'} how
 * @returns {{ speakerRole: string, text: string } | null}
 */
export function tearClothes(missions, members, how, gameHours, rng) {
  if (missions.active || isQuiet(missions, gameHours, MISSIONS.quiet)) return null;
  const isFirst = missions.count === 0 && how === 'scratch';
  return rng() < MISSIONS.chance[how] || isFirst ? startMission(missions, members, rng, { pool: how === 'search' ? 'search' : 'crawl' }) : null;
}

/** Pobudka pod dachem, od drugiej doby. `house` to identyfikator domu; w szopie `null`. */
export function startOnRest(missions, members, { gameHours, house, rng }) {
  if (missions.active || gameHours < 24 || isQuiet(missions, gameHours, MISSIONS.quiet)) return null;
  const isDue = missions.endedAt !== null && gameHours - missions.endedAt >= MISSIONS.longQuiet;
  return rng() < MISSIONS.chance.rest || isDue ? startMission(missions, members, rng, { pool: 'rest', house }) : null;
}

/** Wyjście z domu kończy misję domową bez kary. */
export function leaveHouse(missions, here, gameHours) {
  missions.here = here;
  if (missions.house && !here) Object.assign(missions, { active: null, spots: [], house: null, endedAt: gameHours });
}

/**
 * Przeszukany mebel: znalezisko do trwającej misji. Po długiej ciszy szafa albo komoda sama coś ujawnia.
 * @returns {{ cloth: string, text: string, speakerRole: string } | null}
 */
export function searchForMaterial(missions, members, { kind, spot, gameHours, hasSlept, rng }) {
  let start = null;
  if (!missions.active) {
    if (!STARTS_IN.has(kind) || !hasSlept || gameHours < 24 || isQuiet(missions, gameHours, MISSIONS.longQuiet)) return null;
    start = startMission(missions, members, rng, { pool: 'search' });
  }
  const { finds, speaker = 'mother' } = MISSION_LIST[missions.active];
  const cloth = finds[kind];
  const getNote = () => `Do naprawy „${MISSION_LIST[missions.active].name}”: ${missions.spots.length}/${MISSIONS.pieces}`;
  if (!cloth || isReady(missions) || missions.spots.includes(spot)) return start && { cloth: null, note: getNote(), ...start };
  missions.spots.push(spot);
  const found = missions.spots.length < MISSIONS.pieces ? 'To się przyda. Trzeba jeszcze jednej rzeczy.' : 'Mamy wszystko. Naprawimy to pod dachem.';
  return { cloth, note: getNote(), speakerRole: start?.speakerRole ?? speaker, text: start ? `${start.text} To już się przyda.` : found };
}

/** Naprawa pod dachem. Bez potrzebnego zapasu działa prowizorka: dłużej i bardziej męczy. */
export function mendMission(missions, { inventory, members, isSheltered, gameHours }) {
  const mission = MISSION_LIST[missions.active];
  if (!mission || !isReady(missions)) return { ok: false, message: 'Brakuje rzeczy do naprawy.' };
  if (!isSheltered) return { ok: false, message: 'Da się to naprawić dopiero pod dachem.' };
  if (mission.isHouse && missions.house !== missions.here) return { ok: false, message: 'To da się zrobić tylko w tamtym domu.' };
  const cost = Object.entries(mission.cost ?? {});
  const isImprovised = cost.some(([key, n]) => (inventory[key] ?? 0) < n);
  if (isImprovised) {
    for (const role of ['father', 'mother']) members[role].fatigue = Math.min(100, members[role].fatigue + MISSIONS.improvisedFatigue);
  } else for (const [key, n] of cost) inventory[key] -= n;
  const id = missions.active;
  Object.assign(missions, { active: null, spots: [], house: null, endedAt: gameHours, patches: mission.torn ? [...missions.patches, id] : missions.patches });
  const minutes = MISSIONS.mendMinutes + (isImprovised ? MISSIONS.improvisedMinutes : 0);
  return { ok: true, id, mender: mission.mender, minutes, isImprovised, message: isImprovised ? `${mission.done} Bez zapasów zeszło dużo dłużej.` : mission.done };
}

/** Mnożnik trwającej misji dla danego skutku i osoby; 1, gdy nie dotyczy. */
export function getMissionFactor(missions, effect, role = null) {
  const mission = isFelt(missions);
  return mission?.effect === effect && (!mission.who || mission.who === role) ? mission.factor : 1;
}

/** Dodatkowy Opał na ciepłą noc. */
export const getMissionWood = (missions) => (isFelt(missions)?.effect === 'wood' ? isFelt(missions).factor : 0);

/** Zdanie o tempie marszu, gdy misja spowalnia. */
export const getMissionMarch = (missions) => isFelt(missions)?.march ?? '';

export function getMissionTag(missions, role) {
  const mission = isFelt(missions);
  return mission?.tag && (mission.who ?? mission.owner) === role ? mission.tag : '';
}

/** Kolory dziury i łat na postaci Dziecka, np. `{ sleeve: '#4d6470' }`. */
export function getClothesMarks(missions) {
  const marks = {};
  for (const id of missions.patches) marks[id] = MISSION_LIST[id].patch;
  const active = MISSION_LIST[missions.active];
  if (active?.torn) marks[missions.active] = active.torn;
  return marks;
}

const WHERE = new Map([
  [CLOTH, 'Warto zajrzeć do szaf, komód, kufrów i łóżek.'],
  [LEATHER, 'Skóra, guma albo klej mogą leżeć w szafach, komodach, kufrach, skrzyniach i na stołach warsztatowych.'],
  [TOOLS, 'Warto przejrzeć stoły warsztatowe, skrzynie, beczki i szafki.'],
  [WOOD, 'Warto przejrzeć stoły warsztatowe, skrzynie, beczki i szafy.']
]);

/** Wiersz w stanie rodziny; `null`, gdy nie ma misji. */
export function describeMission(missions, isSheltered, inventory = {}) {
  const mission = isFelt(missions);
  if (!mission) return null;
  const { name, word, why, finds, cost } = mission;
  let next = `Brakuje jeszcze ${missions.spots.length ? 'jednej rzeczy' : 'dwóch rzeczy'} do naprawy. ${WHERE.get(finds)}`;
  if (isReady(missions)) next = isSheltered ? 'Macie wszystko do naprawy.' : 'Macie wszystko do naprawy. Zrobicie to pod dachem.';
  if (cost) {
    const need = cost.wood ? 'trochę Opału' : cost.parts > 1 ? 'dwie Części' : 'jedną Część';
    const isShort = Object.entries(cost).some(([key, n]) => (inventory[key] ?? 0) < n);
    next += ` Pójdzie na to ${need}.${isShort ? ' Bez tego też się uda, ale potrwa dłużej i zmęczy.' : ''}`;
  }
  return { name, word, count: `${Math.min(missions.spots.length, MISSIONS.pieces)}/${MISSIONS.pieces}`, canMend: isReady(missions) && isSheltered, text: `${why} ${next}` };
}
