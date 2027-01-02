// injuries.js — urazy członków rodziny: znacznik `member.injury`, bez osobnych pasków.
// Zasady: sam uraz nie zabija, tempo nie spada poniżej 50%, każdy uraz leczy odpoczynek (Leki tylko przyspieszają).
// Czysta logika bez DOM; używają jej familyNeeds.js i forestHazards.js.

import { getPremium } from './meals.js';

/** Odpoczynek leczy tyle razy szybciej niż marsz: 6 h noclegu zabiera 12 h urazu. */
export const REST_HEALING = 2;
/** Po tylu godzinach zabrudzona rana albo niezauważony kleszcz może przejść w chorobę. */
export const INFECTION_HOURS = 12;

/**
 * `speed` i `carry` to mnożniki, `hours` zakres trwania w godzinach gry, `infection` szansa choroby po `INFECTION_HOURS`,
 * `medsHours` to skrót po podaniu Leków, `tags` opis dla Ojca, Matki i Dziecka, `level` waga w stanie rodziny.
 */
export const INJURIES = Object.freeze({
  sprain: Object.freeze({ speed: 0.65, carry: 0.75, hours: [12, 24], infection: 0, medsHours: 0, level: 1, tags: ['skręcona kostka', 'skręcona kostka', 'skręcona kostka'] }),
  cut: Object.freeze({ speed: 0.9, carry: 1, hours: [24, 48], infection: 0.2, medsHours: 0, level: 1, tags: ['skaleczona ręka', 'skaleczona ręka', 'skaleczona ręka'] }),
  tick: Object.freeze({ speed: 1, carry: 1, hours: [INFECTION_HOURS, INFECTION_HOURS], infection: 0.15, medsHours: 0, level: 0, tags: ['coś swędzi', 'coś swędzi', 'coś swędzi'] }),
  branch: Object.freeze({ speed: 0.5, carry: 0.2, hours: [30, 36], infection: 0, medsHours: 18, level: 2, tags: ['mocno potłuczony', 'mocno potłuczona', 'mocno potłuczone'] }),
  // Najpierw `stay` godzin pod dachem (js/badLeg.js), a dopiero potem noga goi się w marszu: `later` to łagodniejszy skutek
  badLeg: Object.freeze({
    speed: 0.5, carry: 0.2, hours: [40, 50], infection: 0, medsHours: 12, level: 3, stayHours: [44, 62],
    tags: ['ciężko skręcona noga', 'ciężko skręcona noga', 'ciężko skręcona noga'],
    later: Object.freeze({ speed: 0.78, carry: 0.6, level: 1, medsHours: 0, tags: ['noga jeszcze boli', 'noga jeszcze boli', 'noga jeszcze boli'] })
  }),
  // Po wilku (js/wolf.js). Głęboka rana działa jak ciężko skręcona noga: kilka dni w jednym domu
  wolfBite: Object.freeze({ speed: 0.9, carry: 0.75, hours: [24, 36], infection: 0, medsHours: 8, level: 1, tags: ['pogryziona ręka', 'pogryziona ręka', 'pogryziona ręka'] }),
  wolfLeg: Object.freeze({
    speed: 0.5, carry: 0.2, hours: [40, 50], infection: 0, medsHours: 12, level: 3, stayHours: [40, 58],
    tags: ['głęboka rana nogi', 'głęboka rana nogi', 'głęboka rana nogi'],
    later: Object.freeze({ speed: 0.78, carry: 0.6, level: 1, medsHours: 0, tags: ['noga jeszcze boli', 'noga jeszcze boli', 'noga jeszcze boli'] })
  }),
  // Po drugim trafieniu dużym gradem (js/hailStrike.js), tylko rodzice
  hail: Object.freeze({ speed: 0.85, carry: 0.75, hours: [16, 26], infection: 0, medsHours: 8, level: 1, tags: ['stłuczony bark', 'stłuczony bark', 'stłuczony bark'] }),
  soaked: Object.freeze({ speed: 0.7, carry: 0.9, hours: [2, 2], infection: 0, medsHours: 0, level: 0, tags: ['przemoczony', 'przemoczona', 'przemoczone'] })
});

const REST_HELPS = 'Goi się sama, a podczas snu i odpoczynku dwa razy szybciej.';
/** Co ten uraz robi i co na niego pomaga, słowami, do panelu rodziny. `later` to noga, na której można już stanąć. */
const INJURY_NOTES = Object.freeze({
  sprain: `Kostka spuchła, więc wszyscy idą wolniej i niosą mniej. ${REST_HELPS} Najlepiej przespać noc pod dachem. Leki nie pomogą.`,
  cut: 'Rana na ręce trochę przeszkadza. Zasklepi się po kilku nocach. Zabrudzona może się zaognić, wtedy potrzebne są Leki.',
  tick: 'Coś swędzi pod ubraniem. Każdy postój to okazja, żeby się obejrzeć i wyjąć kleszcza.',
  branch: 'Każdy krok i oddech boli, a plecak prawie nie wchodzi w grę. Trzeba dojść pod dach i długo odpoczywać. Leki wyraźnie to skracają.',
  badLeg: 'Na tej nodze nie da się stanąć. Goi się tylko pod dachem. Pomagają okłady raz dziennie i Leki.',
  wolfBite: 'Ręka boli i mniej uniesie. Goi się sama, a podczas snu i odpoczynku dwa razy szybciej. Leki to skracają.',
  wolfLeg: 'Rana jest głęboka i na tej nodze nie da się stanąć. Goi się tylko pod dachem. Pomaga opatrywanie raz dziennie i Leki.',
  later: 'Najgorsze minęło, można iść. Noga szybko się męczy, więc idziecie wolniej. Sen i odpoczynek doleczą resztę.',
  soaked: 'Mokre ubranie ciąży i wychładza. Wyschnie po krótkim odpoczynku, najlepiej pod dachem przy ogniu.',
  hail: 'Bark boli przy każdym ruchu, więc idziecie wolniej i mniej uniesiecie. Goi się sam, a podczas snu i odpoczynku dwa razy szybciej. Najlepiej przespać noc pod dachem. Leki to skracają.'
});

/** Opis urazu dla gracza: nazwa z tym, jak daleko do końca, i wyjaśnienie. Bez liczb. */
export function describeInjury(member, role) {
  const { injury } = member;
  if (!injury) return null;
  const base = INJURIES[injury.id];
  const isLater = base.later && !isLaidUp(member);
  const left = injury.t / base.hours[1];
  const stage = injury.id === 'tick' || isLaidUp(member) ? '' : left > 0.6 ? 'świeży uraz' : left > 0.25 ? 'goi się' : 'prawie wygojone';
  return { tag: getInjuryTag(member, role), stage, text: INJURY_NOTES[isLater ? 'later' : injury.id] };
}

/** Czy osoba musi zostać pod dachem. */
export const isLaidUp = (member) => member?.injury?.stay > 0;

/** Skutki urazu w tej chwili. */
export function getInjuryEffect(injury) {
  const base = INJURIES[injury.id];
  return base.later && !(injury.stay > 0) ? base.later : base;
}

const TAG_INDEX = { father: 0, mother: 1, child: 2 };

/** Nowy uraz. Zakażenie losujemy od razu, żeby przespanie tej godziny nie omijało ryzyka. */
export function createInjury(id, rng) {
  const { hours: [min, max], infection, stayHours } = INJURIES[id];
  const injury = { id, t: min + rng() * (max - min), age: 0, infected: rng() < infection };
  if (stayHours) Object.assign(injury, { stay: stayHours[0] + rng() * (stayHours[1] - stayHours[0]), isMedicated: false });
  return injury;
}

/** Uraz odczytany z zapisu albo `null`. */
export function sanitizeInjury(raw) {
  if (!raw || !Object.hasOwn(INJURIES, raw.id) || !(raw.t > 0) || !Number.isFinite(raw.t)) return null;
  const injury = { id: raw.id, t: Math.min(raw.t, INJURIES[raw.id].hours[1]), age: Number.isFinite(raw.age) ? Math.max(0, raw.age) : 0, infected: Boolean(raw.infected) };
  if (INJURIES[raw.id].stayHours) Object.assign(injury, { stay: Number.isFinite(raw.stay) ? Math.max(0, Math.min(72, raw.stay)) : 0, isMedicated: Boolean(raw.isMedicated) });
  return injury;
}

/**
 * Upływ czasu. Zwraca `'canWalk'`, `'healed'`, `'infected'`, `'tickRemoved'` albo `null`.
 * Kleszcza znajduje i usuwa każdy postój lub odpoczynek.
 */
export function tickInjury(member, dtHours, isResting, isInterior = false) {
  const { injury } = member;
  if (!injury) return null;
  if (injury.id === 'tick' && isResting && injury.age < INFECTION_HOURS) {
    member.injury = null;
    return 'tickRemoved';
  }
  injury.age += dtHours;
  const healing = getPremium(member, 'injuryRecovery');
  if (injury.stay > 0) {
    if (isInterior) injury.stay -= dtHours * healing;
    if (injury.stay > 0) return null;
    injury.stay = 0;
    return 'canWalk';
  }
  injury.t -= dtHours * (isResting ? REST_HEALING : 1) * healing;
  if (injury.infected && injury.age >= INFECTION_HOURS) {
    injury.infected = false;
    if (injury.id === 'tick') member.injury = null;
    return 'infected';
  }
  // Rana, która zagoiła się przed terminem zakażenia, już nie zaszkodzi
  if (injury.t > 0) return null;
  const wasTick = injury.id === 'tick';
  member.injury = null;
  return wasTick ? null : 'healed';
}

/** Leki: usuwają zakażenie i skracają ciężki uraz. */
export function treatInjury(member) {
  const { injury } = member;
  if (!injury) return;
  injury.infected = false;
  if (injury.stay > 0) {
    if (!injury.isMedicated) injury.stay = Math.max(0.1, injury.stay - INJURIES[injury.id].medsHours);
    injury.isMedicated = true;
    return;
  }
  injury.t -= getInjuryEffect(injury).medsHours;
  if (injury.t <= 0) member.injury = null;
}

/** Czy uraz to powód, żeby podać Leki. */
export function injuryNeedsMeds(member) {
  return Boolean(member.injury) && getInjuryEffect(member.injury).medsHours > 0 && !member.injury.isMedicated;
}

export function getInjuryTag(member, role) {
  return member.injury ? getInjuryEffect(member.injury).tags[TAG_INDEX[role]] : '';
}

/** Rodzina idzie tempem najsłabszej osoby; urazy się nie mnożą. */
export function getInjurySpeed(members) {
  return Math.min(1, ...Object.values(members).map((m) => (m && m.injury ? getInjuryEffect(m.injury).speed : 1)));
}
