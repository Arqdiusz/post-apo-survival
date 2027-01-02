// roadStop.js — postój w drodze na tyle, ile rodzina chce. Zmęczenie schodzi dopiero po odpowiednim czasie (pomysł Arka).
// - Dane:    ROAD_STOP
// - Logika:  recoverOnRoad(), getStopForecast(), getStopEventChance()
// Ile trzeba siedzieć, zależy od zmęczenia, cienia, zimna i odrobiny losu. Czysta logika: bez DOM, los z przekazanego `rng`.

import { LEGS, getLegsLevel, relieveLegs } from './spirits.js';

export const ROAD_STOP = Object.freeze({
  stepHours: 0.5,
  maxHours: 4,
  settle: Object.freeze([0.25, 0.75]), // tyle mija, zanim ktokolwiek naprawdę odpocznie
  settleTired: 0.25, // wyczerpany dłużej dochodzi do siebie
  quality: Object.freeze({ shade: 1.1, sun: 0.5, cold: 0.7, night: 0.8 }),
  restedAt: 25, // resztę sił daje dopiero sen
  moralePerHour: 1,
  eventChance: 0.45, // na godzinę
  maxEventChance: 0.75
});

const TIERS = [40, 65, 85]; // progi statusów „zmęczony”, „bardzo zmęczony”, „wyczerpany”
const getTier = (fatigue) => TIERS.filter((from) => fatigue >= from).length;
const NAMES = Object.freeze({ father: 'Ojciec', mother: 'Matka', child: 'Dziecko' });

/** Jak dobrze odpoczywa się w tym miejscu: słońce i zimno przeszkadzają, cień w upale pomaga. */
function getQuality({ heat = null, coldMultiplier = 1, nightFactor = 0 }) {
  const { shade, sun, cold, night } = ROAD_STOP.quality;
  return ({ shade, sun }[heat] ?? 1) * (coldMultiplier >= 2 ? cold : nightFactor > 0.5 ? night : 1);
}

/** Zmęczenie po `hours` postoju, gdy sen zdjąłby przez ten czas `asleep` punktów. */
function getFatigueAfter(fatigue, asleep, hours, settle, quality) {
  const delay = settle + (fatigue >= TIERS[1] ? ROAD_STOP.settleTired : 0);
  const share = Math.max(0, hours - delay) / hours;
  return Math.max(Math.min(fatigue, ROAD_STOP.restedAt), fatigue - asleep * share * quality);
}

/** Ile godzin marszu schodzi z nóg Dziecka. */
const getLegsRelief = (hours, settle, quality) => Math.max(0, hours - settle) * quality * LEGS.stop;

/** Stopień zmęczenia osoby: statusy zmęczenia, a u Dziecka także obolałe nogi. */
const getTiredness = (role, fatigue, legs) => getTier(fatigue) + (role === 'child' ? getLegsLevel(legs) : 0);

/**
 * Zastępuje zmęczenie policzone jak we śnie tym, co daje postój. `before`: zmęczenie osób i nogi Dziecka sprzed postoju.
 * @returns {string} zdanie o tym, czy wystarczyło
 */
export function recoverOnRoad({ members, spirits }, before, hours, env, rng) {
  const [from, to] = ROAD_STOP.settle;
  const settle = from + (to - from) * (rng ? rng() : 0.5);
  const quality = getQuality(env);
  for (const [role, fatigue] of Object.entries(before.fatigue)) {
    members[role].fatigue = getFatigueAfter(fatigue, fatigue - members[role].fatigue, hours, settle, quality);
  }
  relieveLegs(spirits, getLegsRelief(hours, settle, quality));
  const { tired, left, isBetter } = compare(before, members, spirits.legs);
  if (!tired.length) return 'Posiedzieliście spokojnie. Nikt i tak nie był zmęczony.';
  if (!left.length) return 'Odpoczęliście. Zmęczenie puściło.';
  if (!isBetter) return 'To było za krótko. Zmęczenie nie puściło.';
  return left.length === 1 ? `Trochę pomogło, ale ${NAMES[left[0]]} potrzebuje więcej czasu.` : 'Trochę pomogło, ale potrzebujecie więcej czasu.';
}

/** Kto był zmęczony, kto nadal jest i czy komukolwiek ulżyło. */
function compare(before, after, legsAfter) {
  const was = (role) => getTiredness(role, before.fatigue[role], before.legs);
  const is = (role) => getTiredness(role, after[role].fatigue, legsAfter);
  const tired = Object.keys(before.fatigue).filter((role) => was(role) > 0);
  return { tired, left: tired.filter((role) => is(role) > 0), isBetter: tired.some((role) => is(role) < was(role)) };
}

/** Przeczucie rodziny, czy tyle wystarczy. Bez losu, więc czasem się myli. `rates`: odpoczynek na godzinę snu. */
export function getStopForecast({ members, spirits }, rates, hours, env) {
  const settle = (ROAD_STOP.settle[0] + ROAD_STOP.settle[1]) / 2;
  const quality = getQuality(env);
  const before = { fatigue: {}, legs: spirits.legs };
  const after = {};
  for (const [role, m] of Object.entries(members)) {
    before.fatigue[role] = m.fatigue;
    after[role] = { fatigue: getFatigueAfter(m.fatigue, rates[role] * hours, hours, settle, quality) };
  }
  const { tired, left, isBetter } = compare(before, after, Math.max(0, spirits.legs - getLegsRelief(hours, settle, quality)));
  if (!tired.length) return 'nikt nie jest zmęczony';
  if (!left.length) return 'powinno wystarczyć';
  if (!isBetter) return 'za krótko, żeby odpocząć';
  return left.length === 1 ? `${NAMES[left[0]]} potrzebuje więcej` : 'trochę pomoże';
}

/** Im dłużej rodzina siedzi, tym łatwiej coś się wydarzy. */
export const getStopEventChance = (hours) => Math.min(ROAD_STOP.maxEventChance, 1 - (1 - ROAD_STOP.eventChance) ** hours);
