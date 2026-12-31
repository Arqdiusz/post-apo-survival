// injuries.js — urazy członków rodziny: znacznik `member.injury`, bez osobnych pasków.
// Zasady: sam uraz nie zabija, tempo nie spada poniżej 50%, każdy uraz leczy odpoczynek (Leki tylko przyspieszają).
// Czysta logika bez zależności; używają jej familyNeeds.js i forestHazards.js.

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
  soaked: Object.freeze({ speed: 0.7, carry: 0.9, hours: [2, 2], infection: 0, medsHours: 0, level: 0, tags: ['przemoczony', 'przemoczona', 'przemoczone'] })
});

const TAG_INDEX = { father: 0, mother: 1, child: 2 };

/** Nowy uraz. Zakażenie losujemy od razu, żeby przespanie tej godziny nie omijało ryzyka. */
export function createInjury(id, rng) {
  const { hours: [min, max], infection } = INJURIES[id];
  return { id, t: min + rng() * (max - min), age: 0, infected: rng() < infection };
}

/** Uraz odczytany z zapisu albo `null`. */
export function sanitizeInjury(raw) {
  if (!raw || !Object.hasOwn(INJURIES, raw.id) || !(raw.t > 0) || !Number.isFinite(raw.t)) return null;
  return { id: raw.id, t: Math.min(raw.t, INJURIES[raw.id].hours[1]), age: Number.isFinite(raw.age) ? Math.max(0, raw.age) : 0, infected: Boolean(raw.infected) };
}

/**
 * Upływ czasu. Zwraca `'healed'`, `'infected'`, `'tickRemoved'` albo `null`.
 * Kleszcza znajduje i usuwa każdy postój lub odpoczynek.
 */
export function tickInjury(member, dtHours, isResting) {
  const { injury } = member;
  if (!injury) return null;
  if (injury.id === 'tick' && isResting && injury.age < INFECTION_HOURS) {
    member.injury = null;
    return 'tickRemoved';
  }
  injury.age += dtHours;
  injury.t -= dtHours * (isResting ? REST_HEALING : 1);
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
  injury.t -= INJURIES[injury.id].medsHours;
  if (injury.t <= 0) member.injury = null;
}

/** Czy uraz to powód, żeby podać Leki. */
export function injuryNeedsMeds(member) {
  return Boolean(member.injury) && INJURIES[member.injury.id].medsHours > 0;
}

export function getInjuryTag(member, role) {
  return member.injury ? INJURIES[member.injury.id].tags[TAG_INDEX[role]] : '';
}

/** Rodzina idzie tempem najsłabszej osoby; urazy się nie mnożą. */
export function getInjurySpeed(members) {
  return Math.min(1, ...Object.values(members).map((m) => (m && m.injury ? INJURIES[m.injury.id].speed : 1)));
}
