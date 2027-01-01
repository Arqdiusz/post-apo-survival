// Kreator małych misji rodziny (docs/QUESTS_SPEC.md). Na razie losuje, co z ubrania Dziecka się podarło.
// Skutek czuć od razu i trwa do naprawy. Misja nie ma terminu, nie daje zasobu i niczego nie blokuje.

/** W czym rodzina szuka materiału na łaty i co tam znajduje. */
const CLOTH = Object.freeze({
  wardrobe: 'kawałek grubej zasłony',
  dresser: 'stary lniany obrus',
  trunk: 'stary płaszcz',
  double_bed: 'mocne prześcieradło',
  child_bed: 'mocne prześcieradło',
  sofa: 'gruba narzuta',
  towel_shelf: 'mocny ręcznik'
});
/** To samo dla butów. */
const LEATHER = Object.freeze({
  wardrobe: 'stary skórzany but',
  dresser: 'gruby pasek',
  trunk: 'skórzany pas',
  workbench: 'klej i dratwa',
  crate: 'kawałek gumy'
});

/**
 * Nowa rzecz do podarcia to jeden wpis tutaj. `effect` i `factor`: co i ile razy się zmienia, `hit`: skutek w chwili
 * rozdarcia, `torn` i `patch`: kolor dziury i łaty na postaci, `starts`: pierwszy raz i gdy rzecz drze się ponownie.
 */
export const GARMENTS = Object.freeze({
  sleeve: Object.freeze({
    name: 'Kurtka', tag: 'podarty rękaw', word: 'podarty rękaw, Dziecko marznie',
    effect: 'warmth', factor: 1.8, hit: Object.freeze({ warmth: -10, fatigue: 0 }),
    finds: CLOTH, mender: 'mother', torn: '#d6b296', patch: '#4d6470',
    starts: ['Pokaż rękaw. Rozdarty na całej długości, zmarzniesz w tym. Trzeba znaleźć coś na łatę.', 'Znowu rękaw. Wieje ci prosto pod kurtkę. Poszukajmy materiału.'],
    found: ['Nada się na rękaw. Potrzebny jeszcze jeden kawałek.', 'To wystarczy na porządną łatę. Usiądźmy pod dachem, zaszyję ci rękaw.'],
    why: 'Przez rozdarty rękaw wieje, więc na dworze Dziecko szybko traci ciepło.',
    where: 'Warto zajrzeć do szaf, komód, kufrów i łóżek.',
    done: 'Matka zaszyła rękaw. Łata trzyma mocno.'
  }),
  trousers: Object.freeze({
    name: 'Spodnie', tag: 'podarta nogawka', word: 'podarta nogawka, Dziecko się męczy',
    effect: 'fatigue', factor: 1.7, hit: Object.freeze({ warmth: 0, fatigue: 8 }),
    finds: CLOTH, mender: 'mother', torn: '#d6b296', patch: '#8a7146',
    starts: ['Nogawka rozpruta aż do kolana. Tak daleko nie zajdziesz. Trzeba to czymś załatać.', 'I znowu spodnie. Plącze ci się ta nogawka. Poszukajmy materiału.'],
    found: ['Dobre na spodnie. Przyda się jeszcze jeden kawałek.', 'Tyle wystarczy. Usiądźmy pod dachem, zaszyję nogawkę.'],
    why: 'Rozpruta nogawka plącze się przy każdym kroku, więc Dziecko szybko się męczy.',
    where: 'Warto zajrzeć do szaf, komód, kufrów i łóżek.',
    done: 'Matka zaszyła nogawkę. Dziecko znowu może biegać.'
  }),
  shoes: Object.freeze({
    name: 'Buty', tag: 'odpada podeszwa', word: 'odpada podeszwa, idziecie wolniej',
    effect: 'speed', factor: 0.78, hit: Object.freeze({ warmth: 0, fatigue: 0 }),
    finds: LEATHER, mender: 'father', torn: '#c2b593', patch: '#9a6238',
    starts: ['Podeszwa ledwo się trzyma. Zwolnijmy, zanim zgubisz but. Trzeba znaleźć skórę albo klej.', 'Podeszwa znowu odchodzi. Idźmy powoli i poszukajmy czegoś do naprawy.'],
    found: ['To się przyda do buta. Trzeba jeszcze jednej rzeczy.', 'Mamy wszystko do buta. Naprawmy go pod dachem.'],
    why: 'Dziecku odpada podeszwa, więc wszyscy idą jego tempem.',
    where: 'Skóra, guma albo klej mogą leżeć w szafach, komodach, kufrach, skrzyniach i na stołach warsztatowych.',
    done: 'Ojciec przykleił i przeszył podeszwę. But trzyma.'
  })
});
const IDS = Object.keys(GARMENTS);

export const MISSIONS = Object.freeze({
  pieces: 2,
  mendMinutes: 20,
  /** Szansa rozdarcia: po zadrapaniach, po spokojnym przeciśnięciu się i przy zwykłym przeszukaniu na dworze. */
  chance: Object.freeze({ scratch: 0.6, safe: 0.35, search: 0.1 }),
  /** Przerwa od ostatniej naprawy, w godzinach. Bez pracy Dziecka coś się drze dopiero po dłuższej. */
  quiet: 24,
  longQuiet: 72
});
const STARTS_IN = new Set(['wardrobe', 'dresser']);

/** `active`: co jest podarte albo `null`. `spots`: meble z materiałem. `patches`: rzeczy z łatą. `last`: poprzednia misja. */
export function createMissionState() {
  return { active: null, spots: [], patches: [], last: null, endedAt: null, count: 0 };
}

const uniqueStrings = (list) => [...new Set(Array.isArray(list) ? list.filter((id) => typeof id === 'string') : [])];

export function sanitizeMissions(raw) {
  const out = createMissionState();
  if (!raw || typeof raw !== 'object') return out;
  if (IDS.includes(raw.active)) {
    out.active = raw.active;
    out.spots = uniqueStrings(raw.spots).slice(0, MISSIONS.pieces);
  }
  out.patches = uniqueStrings(raw.patches).filter((id) => IDS.includes(id));
  out.last = IDS.includes(raw.last) ? raw.last : null;
  out.endedAt = Number.isFinite(raw.endedAt) ? raw.endedAt : null;
  out.count = Number.isFinite(raw.count) ? Math.max(0, Math.floor(raw.count)) : 0;
  return out;
}

const isReady = (missions) => missions.spots.length >= MISSIONS.pieces;
const isQuiet = (missions, gameHours, hours) => missions.endedAt !== null && gameHours - missions.endedAt < hours;

/** Losuje rzecz inną niż ostatnio i zaczyna misję. Pierwsza w grze to zawsze rękaw. */
function startMission(missions, member, rng) {
  const pool = missions.count ? IDS.filter((id) => id !== missions.last) : ['sleeve'];
  const id = pool[Math.floor(rng() * pool.length)];
  const { hit, starts } = GARMENTS[id];
  const isAgain = missions.patches.includes(id);
  Object.assign(missions, { active: id, spots: [], last: id, count: missions.count + 1, patches: missions.patches.filter((p) => p !== id) });
  member.warmth = Math.max(0, member.warmth + hit.warmth);
  member.fatigue = Math.min(100, member.fatigue + hit.fatigue);
  return starts[isAgain ? 1 : 0];
}

/**
 * Dziecko gdzieś się przeciskało albo pomagało szukać. Pierwsze zadrapania zawsze kończą się rozdarciem.
 * @param {keyof typeof MISSIONS.chance} how
 * @returns {string | null} co mówi Matka
 */
export function tearClothes(missions, member, how, gameHours, rng) {
  if (missions.active || isQuiet(missions, gameHours, MISSIONS.quiet)) return null;
  const isFirst = missions.count === 0 && how === 'scratch';
  return rng() < MISSIONS.chance[how] || isFirst ? startMission(missions, member, rng) : null;
}

/**
 * Przeszukany mebel: kawałek materiału do trwającej misji. Gdy Dziecko długo nic nie podarło, Matka zauważa
 * dziurę przy szafie albo komodzie (od drugiej doby, po noclegu pod dachem).
 * @returns {{ cloth: string, text: string } | null} co znaleziono i co mówi Matka
 */
export function searchForMaterial(missions, member, { kind, spot, gameHours, hasSlept, rng }) {
  let start = '';
  if (!missions.active) {
    if (!STARTS_IN.has(kind) || !hasSlept || gameHours < 24 || isQuiet(missions, gameHours, MISSIONS.longQuiet)) return null;
    start = startMission(missions, member, rng);
  }
  const { finds, found } = GARMENTS[missions.active];
  const cloth = finds[kind];
  if (!cloth || isReady(missions) || missions.spots.includes(spot)) return null;
  missions.spots.push(spot);
  return { cloth, text: start ? `${start} To już się przyda.` : found[missions.spots.length - 1] };
}

/** Naprawa: tylko pod dachem i tylko z materiałem. */
export function mendClothes(missions, isSheltered, gameHours) {
  const garment = GARMENTS[missions.active];
  if (!garment || !isReady(missions)) return { ok: false, message: 'Brakuje materiału do naprawy.' };
  if (!isSheltered) return { ok: false, message: 'Da się to naprawić dopiero pod dachem.' };
  const id = missions.active;
  Object.assign(missions, { active: null, spots: [], endedAt: gameHours, patches: [...missions.patches, id] });
  return { ok: true, id, mender: garment.mender, minutes: MISSIONS.mendMinutes, message: garment.done };
}

/** Mnożnik trwającej misji dla ciepła (`warmth`), zmęczenia (`fatigue`) Dziecka albo tempa rodziny (`speed`). */
export function getClothesFactor(missions, effect) {
  const garment = GARMENTS[missions?.active];
  return garment?.effect === effect ? garment.factor : 1;
}

export const getClothesTag = (missions) => GARMENTS[missions?.active]?.tag ?? '';

/** Kolory dziury i łat na postaci Dziecka, np. `{ sleeve: '#4d6470' }`. */
export function getClothesMarks(missions) {
  const marks = {};
  for (const id of missions.patches) marks[id] = GARMENTS[id].patch;
  if (missions.active) marks[missions.active] = GARMENTS[missions.active].torn;
  return marks;
}

/** Wiersz w stanie rodziny; `null`, gdy nie ma misji. */
export function describeMission(missions, isSheltered) {
  const garment = GARMENTS[missions.active];
  if (!garment) return null;
  const { name, word, why, where } = garment;
  let next = `Brakuje jeszcze ${missions.spots.length ? 'jednej rzeczy' : 'materiału'} do naprawy. ${where}`;
  if (isReady(missions)) next = isSheltered ? 'Macie wszystko do naprawy.' : 'Macie wszystko do naprawy. Zrobicie to pod dachem.';
  return { name, word, canMend: isReady(missions) && isSheltered, text: `${why} ${next}` };
}
