// bodyLuck.js — zmienny los: ta sama praca raz męczy mniej, raz bardziej, a głód i chłód mają lepsze i gorsze dni.
// Gracz nie widzi liczb. Widzi statusy, a los przesuwa tym, jak dba o rodzinę.
// Średnio wychodzi tyle, ile wynosi wartość w zasadach, więc bilans gry się nie zmienia.
// Los zależy od świata, pory i osoby, a nie od `Math.random()`, więc wczytanie zapisu go nie zmienia.

const BLOCK_HOURS = 8;      // tyle trwa lepsza albo gorsza forma
const NEED_SPREAD = 0.25;
const NEED_CARE = 0.1;
const WORK_SPREAD = 0.33;
const WORK_CARE = 0.15;
const ODD_SHARE = 0.18;     // od takiej różnicy ktoś to komentuje
const DRAINED = 75;

let clock = null;

/** Podpina ziarno świata i zegar gry. Bez nich (testy czystych zasad) los jest równy średniej. */
export function setBodyClock(seed, getHours) {
  clock = getHours ? { seed: seed >>> 0, getHours } : null;
}

/** Stała liczba 0..1 dla tego świata, pory i nazwy. */
function roll(name) {
  let h = clock.seed ^ Math.imul(Math.floor(clock.getHours() / BLOCK_HOURS) + 1, 0x9e3779b1);
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Jak bardzo rodzina o kogoś zadbała: od -1 (głodny, zmarznięty, chory) do 1 (wypoczęty, po ciepłym posiłku). */
export function getCare(member) {
  let care = 0;
  if (member.buff || member.boost) care += 0.5;
  if (member.fatigue < 35) care += 0.5;
  else if (member.fatigue > 65) care -= 0.4;
  if (member.food < 50) care -= 0.3;
  if (member.water < 50) care -= 0.3;
  if (member.warmth < 50) care -= 0.3;
  if (member.illness?.stage === 'acute') care -= 0.5;
  if (member.injury) care -= 0.2;
  return Math.max(-1, Math.min(1, care));
}

/** Mnożnik ubywania potrzeby (`water`, `food`, `warmth`, `fatigue`) w tej porze dnia. */
export function getNeedFactor(member, role, need) {
  if (!clock) return 1;
  return 1 + NEED_SPREAD * (roll(`${role}:${need}`) * 2 - 1) - NEED_CARE * getCare(member);
}

const isNight = () => {
  const hour = clock.getHours() % 24;
  return hour < 6 || hour >= 20;
};

/**
 * Męczy kogoś pracą i zwraca zdanie, gdy poszło wyraźnie lżej albo ciężej niż zwykle (inaczej pusty napis).
 * @param {string} key miejsce albo rodzaj pracy, żeby dwa drzewa jednego dnia nie męczyły tak samo
 */
export function addStrain(member, role, amount, key = '') {
  let share = 0;
  if (clock && amount > 0) {
    const care = getCare(member) - (isNight() ? 0.4 : 0);
    share = WORK_SPREAD * (roll(`${role}:praca:${key}`) * 2 - 1) - WORK_CARE * care;
  }
  member.fatigue = Math.max(0, Math.min(100, member.fatigue + amount * (1 + share)));
  return describeStrain(member, role, amount, share);
}

const DRAINED_LINES = {
  father: 'Ojcu drżą ręce ze zmęczenia.',
  mother: 'Matka musi na chwilę usiąść.',
  child: 'Dziecko ledwo idzie ze zmęczenia.'
};

function describeStrain(member, role, amount, share) {
  if (amount < 5) return '';
  if (member.fatigue >= DRAINED) return DRAINED_LINES[role];
  if (share > ODD_SHARE) return 'Poszło na to więcej sił, niż się wydawało.';
  if (share < -ODD_SHARE) return 'Poszło lżej, niż się wydawało.';
  return '';
}
