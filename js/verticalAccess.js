// verticalAccess.js — zasady trudnych wejść: łom i ciasne szczeliny dla Dziecka. Czysta logika, bez Canvas i DOM.
// Źródło: docs/VERTICAL_ACCESS_SPEC.md + decyzje Arka z 2026-12-31 (ryzyko dla Dziecka jest prawdziwe).

/** Łom jest wbudowanym narzędziem Ojca od początku gry, jak siekiera. */
const MOTHER_EFFORT = 1.5;

const LOCKED_SHED_SHARE = 0.4;

/** Czy budynek gospodarczy jest zaryglowany. Rancho jest otwarte. `hash` zależy od miejsca i numeru świata. */
export function isShedLocked(building, hash) {
  return building.shelterOnly === true && !building.id.startsWith('ranch_') && (hash % 1000) / 1000 < LOCKED_SHED_SHARE;
}

/** Blokady według kondygnacji, na którą prowadzą, oraz drzwi szopy. */
export const BLOCKERS = Object.freeze({
  '1': Object.freeze({
    title: 'Zawalone schody',
    text: 'Belki i gruz zagradzają drogę na piętro. Nikt się tędy nie przedzierał, więc na górze mogło coś zostać.',
    minutes: 30, fatigue: 8, failChance: 0.15, failMinutes: 15, failFatigue: 5,
    done: 'Przejście odgruzowane. Na górę da się wejść.',
    failed: 'Belka drgnęła, ale trzyma. Trzeba spróbować jeszcze raz.'
  }),
  '2': Object.freeze({
    title: 'Klapa zabita deskami',
    text: 'Ktoś zabił klapę na poddasze grubymi deskami i już tu nie wrócił.',
    minutes: 15, fatigue: 5, failChance: 0.1, failMinutes: 10, failFatigue: 3, axe: true,
    done: 'Deski puściły. Droga na poddasze jest wolna.',
    failed: 'Deska trzasnęła, ale trzyma. Trzeba spróbować jeszcze raz.'
  }),
  '-1': Object.freeze({
    title: 'Zamknięty właz',
    text: 'Kłódka i dwie sztaby. Ktoś bardzo nie chciał, żeby zaglądać do tej piwnicy.',
    minutes: 25, fatigue: 7, failChance: 0.35, failMinutes: 20, failFatigue: 6, parts: true,
    done: 'Sztaby puściły. Z dołu ciągnie chłodem.',
    failed: 'Łom się ześlizgnął, sztaba trzyma. Trzeba spróbować jeszcze raz.'
  }),
  // Szopa to też schronienie przed burzą, więc łom otwiera ją zawsze za pierwszym razem
  shed: Object.freeze({
    title: 'Zaryglowane drzwi',
    text: 'Rygiel zardzewiał na dobre. Nikt tu nie wchodził, więc w środku wszystko zostało na miejscu.',
    minutes: 15, fatigue: 5, failChance: 0, failMinutes: 0, failFatigue: 0,
    done: 'Rygiel puścił. Można wejść.',
    failed: ''
  })
});

const AXE_DULL_CHANCE = 0.2;
const AXE_MINUTES = 1.3;
const PARTS_FAIL_CHANCE = 0.05;

/** Sposoby pokonania blokady dostępne w tej chwili. Koszt jest znany przed próbą. */
export function getBlockerOptions(level, { axeUsable = false, parts = 0 } = {}) {
  const b = BLOCKERS[level];
  if (!b) return [];
  const make = (id, role, verb, effort = 1, extra = {}) => {
    const minutes = Math.round(b.minutes * effort);
    const fatigue = Math.round(b.fatigue * effort);
    return { id, role, minutes, fatigue, failChance: b.failChance, label: `${verb} (${minutes} min, zmęczenie +${fatigue})`, ...extra };
  };
  const out = [make('father', 'father', 'Ojciec podważa łomem')];
  if (b.parts && parts >= 1) {
    out.unshift(make('father_parts', 'father', 'Ojciec łomem i klinem z 1 Części, prawie na pewno', 1, { parts: 1, failChance: PARTS_FAIL_CHANCE }));
  }
  if (b.axe && axeUsable) out.push(make('axe', 'father', 'Ojciec rąbie siekierą, może ją stępić', AXE_MINUTES, { axe: true }));
  out.push(make('mother', 'mother', 'Matka próbuje łomem', MOTHER_EFFORT));
  return out;
}

/** Rozstrzyga próbę. `rnd` musi zależeć od miejsca i numeru próby, żeby wczytanie zapisu nie zmieniało wyniku. */
export function resolveBlocker(level, option, rnd) {
  const b = BLOCKERS[level];
  const ok = rnd() >= option.failChance;
  return {
    ok,
    minutes: option.minutes + (ok ? 0 : b.failMinutes),
    fatigue: option.fatigue + (ok ? 0 : b.failFatigue),
    dullAxe: Boolean(option.axe) && rnd() < AXE_DULL_CHANCE,
    message: ok ? b.done : b.failed
  };
}

// ----------------------------------------------------------------------------
// Ciasna szczelina: tylko Dziecko, po coś, czego nikt inny nie wyciągnął
// ----------------------------------------------------------------------------

export const GAP_RULES = Object.freeze({
  chance: 0.5,          // na poddaszu i w piwnicy
  minutes: 15,
  fatigue: 4,
  warmth: -5,
  // Podział miejsc: reszta do 1 jest bezpieczna
  deadlyShare: 0.15,
  scratchShare: 0.4,
  deathChance: 0.5,     // tylko w miejscu śmiertelnym i tylko po przestrodze Matki
  weakDeathBonus: 0.2,  // Dziecko zmarznięte albo wyczerpane
  falseAlarm: 0.3,      // Matka bywa zaniepokojona także tam, gdzie skończy się na zadrapaniach
  scratchHealth: -18,
  scratchMorale: -3,
  findMorale: 3,
  loot: Object.freeze({ min: 2, max: 3, weights: Object.freeze([['meds', 0.4], ['food', 0.35], ['parts', 0.25]]) })
});

export const GAP_TEXT = Object.freeze({
  title: 'Ciasna szczelina',
  text: 'Za deskami jest wolna przestrzeń. Dorosły się nie zmieści. Dziecko tak.',
  worryTitle: 'Matka ma złe przeczucie',
  worry: 'Matka łapie Dziecko za rękaw. „Nie podoba mi się to miejsce. Słyszysz, jak pracują belki? Jeśli coś się osunie, nie wyciągniemy go.” Dziecko może tego nie przeżyć.',
  safe: 'Dziecko wraca całe w kurzu.',
  scratch: 'Dziecko wraca z zadrapaniami. Szczypie, ale się nie skarży.',
  death: 'Belki się osunęły. Potem zrobiło się bardzo cicho.'
});

/** Stałe cechy szczeliny; `rnd` zależy tylko od miejsca. */
export function createGap(rnd) {
  const danger = rnd();
  const { deadlyShare, scratchShare, falseAlarm, loot } = GAP_RULES;
  const kind = danger < deadlyShare ? 'deadly' : danger < deadlyShare + scratchShare ? 'scratch' : 'safe';
  let roll = rnd();
  const resource = (loot.weights.find(([, w]) => (roll -= w) < 0) || loot.weights[0])[0];
  const amount = loot.min + Math.floor(rnd() * (loot.max - loot.min + 1));
  // Każde śmiertelne miejsce wywołuje przestrogę. Bez niej Dziecko nigdy nie ginie.
  const worry = kind === 'deadly' || (kind === 'scratch' && rnd() < falseAlarm);
  return { kind, worry, resource, amount, fate: rnd() };
}

/** Wynik wejścia Dziecka: `'safe' | 'scratch' | 'death'`. */
export function resolveGap(gap, child) {
  if (gap.kind !== 'deadly') return gap.kind;
  const weak = child && (child.warmth < 40 || child.fatigue > 60);
  return gap.worry && gap.fate < GAP_RULES.deathChance + (weak ? GAP_RULES.weakDeathBonus : 0) ? 'death' : 'scratch';
}
