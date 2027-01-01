// verticalAccess.js — zasady trudnych wejść: łom i ciasne szczeliny dla Dziecka. Czysta logika, bez Canvas i DOM.
// Źródło: docs/VERTICAL_ACCESS_SPEC.md + decyzje Arka z 2026-12-31 (ryzyko dla Dziecka jest prawdziwe).

/** Łom jest wbudowanym narzędziem od początku gry. Wygięty działa dalej, tylko wolniej, więc rodzina nigdy nie utknie. */
const CROWBAR_USES = 8;
const BENT_EFFORT = 1.5;
const MOTHER_EFFORT = 1.5;

export const createCrowbar = () => ({ usesLeft: CROWBAR_USES });
export const sanitizeCrowbar = (raw) => ({ usesLeft: Number.isFinite(raw?.usesLeft) ? Math.max(0, Math.min(CROWBAR_USES, Math.floor(raw.usesLeft))) : CROWBAR_USES });
export const isCrowbarBent = (crowbar) => crowbar.usesLeft <= 0;
/** Zwraca `true`, gdy łom wygiął się właśnie teraz. */
export function wearCrowbar(crowbar) {
  if (isCrowbarBent(crowbar)) return false;
  crowbar.usesLeft--;
  return isCrowbarBent(crowbar);
}

const LOCKED_SHED_SHARE = 0.4;
/** Jaka część zaryglowanych szop leży w połowie i jak często pod gruzem jest przejście dla Dziecka. */
const HALF_SHARE = 0.5;
const PASSAGE_SHARE = 0.25;

/** Czy budynek gospodarczy jest zaryglowany. Rancho jest otwarte. `hash` zależy od miejsca i numeru świata. */
export function isShedLocked(building, hash) {
  return building.shelterOnly === true && !building.id.startsWith('ranch_') && (hash % 1000) / 1000 < LOCKED_SHED_SHARE;
}

/** Zaryglowana szopa, której połowa leży; drzwi i reszta stoją, więc nadal daje schronienie. */
export const isShedHalf = (hash) => (hash % 1000) / 1000 < HALF_SHARE;
export const hasRubblePassage = (hash) => (hash % 1000) / 1000 < PASSAGE_SHARE;

/** Odgruzowanie zapadniętej szopy: długo i ciężko, za to bez ryzyka dla Dziecka. */
export const CLEARING = Object.freeze({ minutes: 120, father: 25, mother: 15 });
/** Koszt przy tym łomie albo powód, dla którego rodzice nie dadzą rady. */
export function getClearing({ father, mother }, crowbar) {
  const effort = isCrowbarBent(crowbar) ? BENT_EFFORT : 1;
  const cost = { minutes: CLEARING.minutes * effort, father: Math.round(CLEARING.father * effort), mother: Math.round(CLEARING.mother * effort) };
  const isTired = father.fatigue + cost.father > 100 || mother.fatigue + cost.mother > 100;
  return { ...cost, obstacle: isTired ? 'rodzice są zbyt zmęczeni' : null };
}

/** Blokady według kondygnacji, na którą prowadzą, oraz drzwi szopy. */
export const BLOCKERS = Object.freeze({
  '1': Object.freeze({
    title: 'Zawalone schody',
    text: 'Belki i gruz zagradzają drogę na piętro. Nikt się tędy nie przedzierał, więc na górze mogło coś zostać.',
    minutes: 30, fatigue: 14, failChance: 0.15, failMinutes: 15, failFatigue: 5,
    done: 'Przejście odgruzowane. Na górę da się wejść.',
    failed: 'Belka drgnęła, ale trzyma. Trzeba spróbować jeszcze raz.'
  }),
  '2': Object.freeze({
    title: 'Klapa zabita deskami',
    text: 'Ktoś zabił klapę na poddasze grubymi deskami i już tu nie wrócił.',
    minutes: 15, fatigue: 10, failChance: 0.1, failMinutes: 10, failFatigue: 3, axe: true,
    done: 'Deski puściły. Droga na poddasze jest wolna.',
    failed: 'Deska trzasnęła, ale trzyma. Trzeba spróbować jeszcze raz.'
  }),
  '-1': Object.freeze({
    title: 'Zamknięty właz',
    text: 'Kłódka i dwie sztaby. Ktoś bardzo nie chciał, żeby zaglądać do tej piwnicy.',
    minutes: 25, fatigue: 13, failChance: 0.35, failMinutes: 20, failFatigue: 6, parts: true,
    done: 'Sztaby puściły. Z dołu ciągnie chłodem.',
    failed: 'Łom się ześlizgnął, sztaba trzyma. Trzeba spróbować jeszcze raz.'
  }),
  // Szopa to też schronienie przed burzą, więc łom otwiera ją zawsze za pierwszym razem
  shed: Object.freeze({
    title: 'Zaryglowane drzwi',
    text: 'Rygiel zardzewiał na dobre. Nikt tu nie wchodził, więc w środku wszystko zostało na miejscu.',
    minutes: 15, fatigue: 10, failChance: 0, failMinutes: 0, failFatigue: 0,
    done: 'Rygiel puścił. Można wejść.',
    failed: '',
    halfText: 'Połowa szopy leży i zasypała bok. Druga stoi, ale drzwi trzyma zardzewiały rygiel.'
  })
});

const AXE_DULL_CHANCE = 0.2;
const AXE_MINUTES = 1.3;
const PARTS_FAIL_CHANCE = 0.05;

/** Sposoby pokonania blokady dostępne w tej chwili. Czas jest znany przed próbą, zmęczenie nie (`bodyLuck.js`). */
export function getBlockerOptions(level, { axeUsable = false, parts = 0, isBent = false } = {}) {
  const b = BLOCKERS[level];
  if (!b) return [];
  const make = (id, role, verb, work = 1, extra = {}) => {
    const effort = isBent && !extra.axe ? work * BENT_EFFORT : work;
    const minutes = Math.round(b.minutes * effort);
    const fatigue = Math.round(b.fatigue * effort);
    return { id, role, minutes, fatigue, failChance: b.failChance, label: `${verb} (${minutes} min)`, ...extra };
  };
  const out = [make('father', 'father', isBent ? 'Ojciec podważa wygiętym łomem' : 'Ojciec podważa łomem')];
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
  passage: 'Pod leżącą połową widać skrzynkę. Przejście jest na szerokość Dziecka, a gruzu nie wolno ruszyć, bo trzyma się na nim cała reszta.',
  title: 'Ciasna szczelina',
  text: 'Za połamanymi deskami widać skrzynkę. Szpara jest na szerokość Dziecka, a poszerzyć jej nie wolno: na tych deskach opiera się belka.',
  worryTitle: 'Matka ma złe przeczucie',
  worry: 'Matka łapie Dziecko za rękaw. „Nie podoba mi się to miejsce. Słyszysz, jak pracują belki? Jeśli coś się osunie, nie zdążymy cię wyciągnąć.” Dziecko może tego nie przeżyć.',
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
