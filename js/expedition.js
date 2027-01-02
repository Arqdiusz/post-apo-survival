// expedition.js — samotna wyprawa jednego rodzica, gdy drugi leży ze skręconą nogą (docs/SERIOUS_INJURY_SPEC.md §5).
// Krótka scena z dwoma wyborami: jak daleko i co zrobić po drodze. Nikt na niej nie ginie; najgorsze to skaleczenie i mniej w plecaku.
// Czysta logika bez DOM. Los z przekazanego `rng`.

import { addResource } from './inventory.js';
import { createInjury } from './injuries.js';
import { getLaidUp } from './badLeg.js';
import { addStrain } from './bodyLuck.js';

export const TRIPS = Object.freeze({
  near: Object.freeze({ hours: 2, food: 2, water: 2, wood: 1, fatigue: 14 }),
  far: Object.freeze({ hours: 4, food: 3, water: 3, wood: 2, fatigue: 26, rareChance: 0.35 })
});
const DAWN = 6;
const DUSK = 19;

const WHO = Object.freeze({ father: 'Ojciec', mother: 'Matka' });

/** Kto może iść: zdrowy rodzic, gdy drugi leży. */
export const getTripRole = (members) => ({ father: 'mother', mother: 'father' })[getLaidUp(members)] ?? null;

/** Powód, dla którego dziś nikt nie wyjdzie, albo `''`. */
export function getTripObstacle({ members, leg }, { gameHours, isDownpour }) {
  const role = getTripRole(members);
  const m = members[role];
  const hour = gameHours % 24;
  if (leg.tripDay === Math.floor(gameHours / 24)) return 'dziś już była';
  if (hour < DAWN || hour + TRIPS.near.hours > DUSK) return 'dopiero rano';
  if (isDownpour) return 'leje, trzeba przeczekać';
  if (m.health < 35 || m.illness?.stage === 'acute') return `${WHO[role]} nie ma zdrowia`;
  return m.fatigue >= 80 ? `${WHO[role]} nie ma siły` : '';
}

/** Na daleką wyprawę trzeba zdążyć przed zmrokiem. */
export const canGoFar = (gameHours) => (gameHours % 24) + TRIPS.far.hours <= DUSK;

/**
 * Co spotyka po drodze. Wybór zmienia łup (`gain`), czas (`hours`) i ryzyko skaleczenia (`risk`) albo przemoknięcia (`soak`).
 * `text` i `label` nie mówią, kto idzie, żeby pasowały do obojga.
 */
export const TRIP_EVENTS = Object.freeze([
  {
    id: 'shed',
    title: 'Szopa na uboczu',
    text: 'Drzwi trzymają się na jednym zawiasie. W środku coś leży, ale na podłodze pełno potłuczonych słoików.',
    options: [
      { label: 'Wejść i sprawdzić', gain: { parts: 1, food: 1 }, risk: 0.3, told: 'W szopie były puszki i garść śrub.' },
      { label: 'Zabrać deski sprzed wejścia', gain: { wood: 1 }, told: 'Deski sprzed szopy są suche.' }
    ]
  },
  {
    id: 'sky',
    title: 'Ciemne niebo',
    text: 'Za lasem rośnie chmura. Do domu jest jeszcze kawałek, a plecak dopiero do połowy pełny.',
    options: [
      { label: 'Zawrócić od razu', share: 0.5, told: 'Plecak jest lżejszy, niż miał być, ale ubranie jest suche.' },
      { label: 'Zdążyć ze wszystkim', soak: 0.5, told: 'Plecak jest pełny.' }
    ]
  },
  {
    id: 'bridge',
    title: 'Kładka nad strumieniem',
    text: 'Po drugiej stronie widać zarośnięty ogródek. Kładka to dwie śliskie deski.',
    options: [
      { label: 'Przejść po deskach', gain: { food: 2 }, risk: 0.25, told: 'W ogródku, głęboko w ziemi, została marchew.' },
      { label: 'Nabrać wody i wracać', gain: { water: 1 }, told: 'Woda w strumieniu była czysta.' }
    ]
  },
  {
    id: 'car',
    title: 'Auto w rowie',
    text: 'Leży na boku od lat. Przez wybitą szybę widać apteczkę pod fotelem.',
    options: [
      { label: 'Sięgnąć przez szybę', gain: { meds: 1 }, risk: 0.35, told: 'W apteczce został jeden listek tabletek.' },
      { label: 'Wziąć to, co leży obok', gain: { parts: 1 }, told: 'Obok auta leżały narzędzia.' }
    ]
  }
]);

/** Zdarzenie na tę wyprawę; kolejne wyprawy po jednym urazie nie powtarzają się od razu. */
export const pickTripEvent = (rng, last = null) => {
  const list = TRIP_EVENTS.filter((e) => e.id !== last);
  return list[Math.floor(rng() * list.length)];
};

/**
 * Wynik wyprawy: dokłada zapasy, męczy idącą osobę i zwraca zdanie. Godziny wszystkim liczy wywołujący.
 * @returns {{ message: string, loot: object, isHurt: boolean }}
 */
export function finishTrip({ members }, inventory, { role, distance, option, returnHour }, rng) {
  const trip = TRIPS[distance];
  const m = members[role];
  const loot = { food: trip.food, water: trip.water, wood: trip.wood };
  loot[role === 'father' ? 'wood' : 'food'] += 1;
  if (trip.rareChance && rng() < trip.rareChance) loot[role === 'father' ? 'parts' : 'meds'] = 1;
  for (const key of Object.keys(loot)) loot[key] = Math.max(1, Math.floor(loot[key] * (option.share ?? 1)));
  for (const [key, n] of Object.entries(option.gain ?? {})) loot[key] = (loot[key] ?? 0) + n;
  for (const [key, n] of Object.entries(loot)) addResource(inventory, key, n);
  addStrain(m, role, trip.fatigue, 'wyprawa');
  const isHurt = !m.injury && option.risk > 0 && rng() < option.risk;
  if (isHurt) m.injury = createInjury('cut', rng);
  const isSoaked = option.soak > 0 && rng() < option.soak;
  if (isSoaked) m.warmth = Math.max(15, m.warmth - 25);
  const isLate = returnHour >= DUSK;
  if (isLate) for (const other of Object.values(members)) other.morale = Math.max(0, other.morale - 3);
  const notes = [
    isLate ? `${WHO[role]} wraca dopiero po zmroku.` : `${WHO[role]} wraca.`,
    option.told,
    isHurt && 'Na ręce jest świeże skaleczenie.',
    isSoaked && 'Ubranie jest mokre do ostatniej nitki.'
  ].filter(Boolean);
  return { message: notes.join(' '), loot, isHurt };
}
