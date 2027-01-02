// badLeg.js — ciężko skręcona noga: rodzina zostaje na 2–3 dni w jednym domu (życzenie Arka, docs/SERIOUS_INJURY_SPEC.md).
// - Zgniły stopień: w części domów z piętrem, poddaszem albo piwnicą Matka ostrzega, zanim ktoś na niego stanie.
// - Opieka: raz dziennie okład. Po zapasy wychodzi drugi rodzic sam (js/expedition.js).
// Sama rana jest w js/injuries.js (`badLeg`). Nikt od niej nie ginie i zawsze można wyjść, tylko noga goi się wtedy dłużej.

import { createInjury, isLaidUp } from './injuries.js';

export const BAD_LEG = Object.freeze({
  firstChance: 0.5, // pierwszy raz łatwiej trafić na zgniły stopień, potem rzadko
  nextChance: 0.2,
  gapHours: 144,
  fallChance: Object.freeze({ father: 0.7, mother: 0.45 }), // Matka jest lżejsza
  health: 15,
  healthFloor: 35,
  fatigue: 12,
  morale: 8,
  fallMinutes: 20,
  brace: Object.freeze({ parts: 1, minutes: 30 }),
  care: Object.freeze({ water: 1, minutes: 30, hours: 5 }),
  leave: Object.freeze({ hours: 6, morale: 4 }),
  maxStay: 72
});

export const createLegState = () => ({ lastAt: null, steps: [], careDay: -1, tripDay: -1, lastEvent: null });

export function sanitizeLegState(raw) {
  const num = (v, fallback) => (Number.isFinite(v) ? v : fallback);
  return {
    lastAt: num(raw?.lastAt, null),
    steps: Array.isArray(raw?.steps) ? raw.steps.filter((key) => typeof key === 'string').slice(-60) : [],
    careDay: num(raw?.careDay, -1),
    tripDay: num(raw?.tripDay, -1),
    lastEvent: typeof raw?.lastEvent === 'string' ? raw.lastEvent : null
  };
}

/** Kto leży z nogą, albo `null`. */
export const getLaidUp = (members) => ['father', 'mother'].find((role) => isLaidUp(members[role])) ?? null;

/**
 * Czy stopień na tym przejściu jest zgniły. `roll` to los miejsca (0–1), więc wczytanie gry go nie zmienia.
 * Nigdy pierwszego dnia, po ciemku ani przy innym urazie rodzica; schody, po których już chodzili, są pewne.
 */
export function isStepRotten(leg, members, { key, roll, gameHours, hasSlept, isDark }) {
  if (!hasSlept || isDark || leg.steps.includes(key)) return false;
  if (members.father.injury || members.mother.injury) return false;
  if (leg.lastAt !== null && gameHours - leg.lastAt < BAD_LEG.gapHours) return false;
  return roll < (leg.lastAt === null ? BAD_LEG.firstChance : BAD_LEG.nextChance);
}

export const markStep = (leg, key) => {
  if (!leg.steps.includes(key)) leg.steps.push(key);
};

/** Rodzic staje na stopniu. `true`, gdy deska pękła. */
export const doesStepBreak = (role, rng) => rng() < BAD_LEG.fallChance[role];

export function fallOnStep(survivalState, role, gameHours, rng) {
  const { members, leg } = survivalState;
  const m = members[role];
  m.injury = createInjury('badLeg', rng);
  m.health = m.health <= BAD_LEG.healthFloor ? m.health : Math.max(BAD_LEG.healthFloor, m.health - BAD_LEG.health);
  m.fatigue = Math.min(100, m.fatigue + BAD_LEG.fatigue);
  for (const other of Object.values(members)) other.morale = Math.max(0, other.morale - BAD_LEG.morale);
  Object.assign(leg, { lastAt: gameHours, careDay: -1, tripDay: -1 });
}

/** Ile jeszcze trzeba zostać w domu, słowami. */
export function getStayText(injury) {
  if (injury.stay > 42) return 'jeszcze około 2 dni';
  if (injury.stay > 18) return 'jeszcze około doby';
  return injury.stay > 6 ? 'jeszcze kilka godzin' : 'już niedługo';
}

/** Okład raz dziennie: powód, dla którego teraz nie, albo `''`. */
export function getCareObstacle(leg, inventory, gameHours) {
  if (leg.careDay === Math.floor(gameHours / 24)) return 'dziś już był';
  return (inventory.water ?? 0) < BAD_LEG.care.water ? 'brak Wody' : '';
}

export function careForLeg(survivalState, inventory, gameHours) {
  const { members, leg } = survivalState;
  const role = getLaidUp(members);
  if (!role || getCareObstacle(leg, inventory, gameHours)) return { ok: false, message: 'Nie teraz.' };
  inventory.water -= BAD_LEG.care.water;
  leg.careDay = Math.floor(gameHours / 24);
  const { injury } = members[role];
  injury.stay = Math.max(0.1, injury.stay - BAD_LEG.care.hours);
  members[role].morale = Math.min(100, members[role].morale + 3);
  return {
    ok: true,
    minutes: BAD_LEG.care.minutes,
    role: role === 'father' ? 'mother' : 'father',
    message: injury.id === 'wolfLeg' ? `${role === 'father' ? 'Matka' : 'Ojciec'} przemywa ranę i zmienia opatrunek (-1 Woda).` : role === 'father' ? 'Matka zmienia zimny okład. Opuchlizna trochę schodzi (-1 Woda).' : 'Ojciec zmienia zimny okład. Opuchlizna trochę schodzi (-1 Woda).'
  };
}

/** Wyjście z domu z taką nogą: nikt nie zabrania, ale goi się dłużej. */
export function leaveWithBadLeg(survivalState) {
  const role = getLaidUp(survivalState.members);
  if (!role) return;
  const { injury } = survivalState.members[role];
  injury.stay = Math.min(BAD_LEG.maxStay, injury.stay + BAD_LEG.leave.hours);
  for (const m of Object.values(survivalState.members)) m.morale = Math.max(0, m.morale - BAD_LEG.leave.morale);
}

export const STEP_CARD = Object.freeze({
  title: 'Zgniły stopień',
  text: 'Matka naciska stopień ręką i zatrzymuje wszystkich. Drewno jest ciemne od wilgoci i ugina się pod palcem.',
  held: 'Deska trzeszczy, ale trzyma. Reszta stawia stopy przy samym brzegu.',
  braced: 'Ojciec podpiera stopień kątownikiem i deską. Teraz utrzyma każdego (-1 Część).'
});

export const FALL = Object.freeze({
  father: Object.freeze({
    text: 'Trzask i Ojciec leci w dół. Noga puchnie w oczach, nie da się na niej stanąć. Zostajecie w tym domu, dwa albo trzy dni. Po zapasy będzie chodzić Matka.',
    lines: [['mother', 'Nie ruszaj się. Oddychaj powoli.'], ['child', 'To dlatego, że deska była mokra?'], ['father', 'Tak. Tylko dlatego.']]
  }),
  mother: Object.freeze({
    text: 'Trzask i Matka osuwa się między stopnie. Noga puchnie w oczach, nie da się na niej stanąć. Zostajecie w tym domu, dwa albo trzy dni. Po zapasy będzie chodzić Ojciec.',
    lines: [['father', 'Trzymam cię. Nie wstawaj.'], ['child', 'Mamo, bardzo boli?'], ['mother', 'Trochę. Posiedź tu ze mną.']]
  })
});

export const LEAVE_CARD = Object.freeze({
  title: 'Noga jeszcze nie trzyma',
  father: 'Ojciec wstaje, robi krok i łapie się framugi. Daleko tak nie zajdziecie, a noga będzie goić się dłużej.',
  mother: 'Matka wstaje, robi krok i łapie się framugi. Daleko tak nie zajdziecie, a noga będzie goić się dłużej.'
});
