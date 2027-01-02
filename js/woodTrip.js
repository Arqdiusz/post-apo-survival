// woodTrip.js — samotne wyjście Ojca albo Matki po Opał, gdy rodzina siedzi pod dachem (pomysł Arka 2027-01-02, mniejsza wersja).
// Dwa pytania: kto i jak daleko, czasem jeszcze zdarzenie. Nikt na tym nie ginie; najgorsze to uraz i mniej drewna.
// Czysta logika bez DOM. Los z przekazanego `rng`. Wyprawę po zapasy przy chorej nodze opisuje js/expedition.js.

import { addResource } from './inventory.js';
import { createInjury } from './injuries.js';
import { getLaidUp } from './badLeg.js';
import { addStrain } from './bodyLuck.js';

export const WOOD_TRIPS = Object.freeze({
  near: Object.freeze({ hours: 1, wood: 2, fatigue: 8 }),
  far: Object.freeze({ hours: 2, wood: 4, fatigue: 16 })
});
export const WOOD_TRIP = Object.freeze({
  perDay: 2,
  enough: 6,          // przy takim zapasie nikt nie wychodzi
  eventChance: 0.5,
  fatherExtra: 1,     // Ojciec bierze więcej na plecy
  motherRisk: 0.6,    // Matka uważniej stawia kroki
  snowLoss: 1
});
const DAWN = 5;
const DARK = 21;
const DUSK = 20;
const WHO = Object.freeze({ father: 'Ojciec', mother: 'Matka' });
const OTHER = Object.freeze({ father: 'mother', mother: 'father' });

export const createWoodTripState = () => ({ day: -1, count: 0, lastEvent: null });

export function sanitizeWoodTrips(raw) {
  return {
    day: Number.isFinite(raw?.day) ? raw.day : -1,
    count: Number.isFinite(raw?.count) ? Math.max(0, raw.count) : 0,
    lastEvent: typeof raw?.lastEvent === 'string' ? raw.lastEvent : null
  };
}

const getTripsToday = (state, gameHours) => (state.day === Math.floor(gameHours / 24) ? state.count : 0);

/** Dlaczego ta osoba nie pójdzie, albo `''`. Ktoś dorosły musi zostać z Dzieckiem, a chorej nogi nikt nie zostawia samej. */
export function getGoerObstacle({ members }, role) {
  const m = members[role];
  if (m.injury && ['branch', 'sprain', 'badLeg', 'wolfLeg'].includes(m.injury.id)) return 'musi odpocząć';
  if (m.health < 35 || m.illness?.stage === 'acute') return 'nie ma zdrowia';
  return m.fatigue >= 85 ? 'nie ma siły' : '';
}

/** Powód, dla którego teraz nikt nie wyjdzie po Opał; `''`, gdy można, `null`, gdy nie ma o czym mówić. */
export function getWoodObstacle(survivalState, inventory, { gameHours, isDownpour, isHail }) {
  if (getLaidUp(survivalState.members) || (inventory.wood ?? 0) >= WOOD_TRIP.enough) return null;
  const hour = gameHours % 24;
  if (isHail) return 'sypie grad';
  if (isDownpour) return 'leje, trzeba przeczekać';
  if (hour < DAWN || hour >= DARK) return 'za ciemno, dopiero rano';
  if (getTripsToday(survivalState.woodTrips, gameHours) >= WOOD_TRIP.perDay) return 'na dziś okolica jest wyzbierana';
  return ['father', 'mother'].every((role) => getGoerObstacle(survivalState, role)) ? 'nikt nie ma na to siły' : '';
}

/** Po dalsze drewno trzeba zdążyć przed nocą. */
export const canGoFarForWood = (gameHours) => (gameHours % 24) + WOOD_TRIPS.far.hours <= DARK;

/**
 * Co spotyka po drodze. `gain` dokłada, `share` zmniejsza ilość drewna, `risk` i `hurt` to uraz, `soak` przemoknięcie, `fatigue` wysiłek.
 * Teksty nie mówią, kto idzie, żeby pasowały do obojga.
 */
export const WOOD_EVENTS = Object.freeze([
  {
    id: 'fence',
    title: 'Stary płot',
    text: 'Za zakrętem stoi kawałek płotu. Sztachety są suche jak pieprz, ale sterczą z nich gwoździe.',
    options: [
      { label: 'Wyrwać sztachety', gain: { wood: 2 }, risk: 0.3, hurt: 'cut', fatigue: 4, told: 'Sztachety ledwo mieszczą się pod pachą.' },
      { label: 'Zostawić płot i szukać dalej', told: 'Płot został, a drewno znalazło się kawałek dalej.' }
    ]
  },
  {
    id: 'prints',
    title: 'Świeże ślady',
    text: 'Duże, z pazurami. Prowadzą tam, gdzie leży najlepsze drewno.',
    options: [
      { label: 'Wrócić z tym, co już jest', share: 0.5, told: 'Lepiej mniej drewna niż spotkanie z tym, kto zostawił ślady.' },
      { label: 'Zebrać resztę, byle szybko', risk: 0.3, hurt: 'sprain', told: 'Nic się nie pokazało, ale z powrotem trzeba było biec.' }
    ]
  },
  {
    id: 'tree',
    title: 'Powalone drzewo',
    text: 'Leży w poprzek rowu. Grubych konarów starczyłoby na długo, tylko trzeba na nie wejść.',
    options: [
      { label: 'Wejść i łamać konary', gain: { wood: 2 }, risk: 0.25, hurt: 'sprain', fatigue: 8, told: 'Konary trzeba było ciągnąć za sobą.' },
      { label: 'Wziąć to, co leży na ziemi', told: 'Na ziemi też coś leżało.' }
    ]
  },
  {
    id: 'sky',
    title: 'Zaczyna padać',
    text: 'Mokre drewno tylko dymi, a pod świerkiem zostało jeszcze suche.',
    options: [
      { label: 'Wracać od razu', share: 0.5, told: 'To, co jest, jest suche.' },
      { label: 'Wyciągnąć jeszcze to spod świerka', soak: 0.6, told: 'Drewno wracało przykryte kurtką.' }
    ]
  },
  {
    id: 'woodshed',
    title: 'Cudza drewutnia',
    text: 'Przy spalonym domu stoi daszek, a pod nim równy stos. Ktoś układał go na zimę, której nie doczekał.',
    options: [
      { label: 'Wziąć ze stosu, ile się da', gain: { wood: 1 }, told: 'Stos jest teraz niższy. Nikt nie przyszedł.' },
      { label: 'Zajrzeć za stos', gain: { parts: 1 }, risk: 0.2, hurt: 'cut', told: 'Za stosem wisiały narzędzia.' }
    ]
  }
]);

/** Zdarzenie na to wyjście albo `null`; to samo nie trafia się dwa razy z rzędu. */
export function pickWoodEvent(state, rng) {
  if (rng() >= WOOD_TRIP.eventChance) return null;
  const list = WOOD_EVENTS.filter((e) => e.id !== state.lastEvent);
  const event = list[Math.floor(rng() * list.length)];
  state.lastEvent = event.id;
  return event;
}

export function countWoodTrip(state, gameHours) {
  state.count = getTripsToday(state, gameHours) + 1;
  state.day = Math.floor(gameHours / 24);
}

/**
 * Powrót: dokłada Opał, męczy tę osobę i zwraca zdanie. Godziny wszystkim liczy wywołujący.
 * @returns {{ message: string, loot: object, isHurt: boolean }}
 */
export function finishWoodTrip({ members }, inventory, { role, distance, option = {}, returnHour, isSnowy = false }, rng) {
  const trip = WOOD_TRIPS[distance];
  const m = members[role];
  const found = trip.wood + (role === 'father' ? WOOD_TRIP.fatherExtra : 0) - (isSnowy ? WOOD_TRIP.snowLoss : 0);
  const loot = { ...option.gain };
  loot.wood = Math.max(1, Math.round(found * (option.share ?? 1))) + (option.gain?.wood ?? 0);
  for (const [key, n] of Object.entries(loot)) addResource(inventory, key, n);
  addStrain(m, role, trip.fatigue + (option.fatigue ?? 0), 'opal');
  const isHurt = !m.injury && option.risk > 0 && rng() < option.risk * (role === 'mother' ? WOOD_TRIP.motherRisk : 1);
  if (isHurt) m.injury = createInjury(option.hurt, rng);
  const isSoaked = option.soak > 0 && rng() < option.soak;
  if (isSoaked) m.warmth = Math.max(15, m.warmth - 25);
  const isLate = returnHour >= DUSK || returnHour < DAWN;
  if (isLate) for (const r of [OTHER[role], 'child']) members[r].morale = Math.max(0, members[r].morale - 3);
  const message = [
    isLate ? `${WHO[role]} wraca po ciemku.` : `${WHO[role]} wraca i zrzuca drewno z pleców.`,
    option.told ?? (isSnowy ? 'Konary trzeba było wygrzebywać spod śniegu.' : 'Szczapy są grube i ciężkie, po drodze trzeba było stawać.'),
    isHurt && (option.hurt === 'cut' ? 'Na ręce jest świeże skaleczenie.' : 'Kostka puchnie.'),
    isSoaked && 'Ubranie jest mokre do ostatniej nitki.'
  ].filter(Boolean).join(' ');
  return { message, loot, isHurt };
}
