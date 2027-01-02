// inventory.js — model 6 ogólnych pul zasobów rodziny (Jedzenie, Woda, Opał, Leki, Paliwo, Części),
// przepisy gotowania Matki, realistyczny deterministyczny generator lootu dla 5 pokoi wnętrza oraz
// przeszukiwania obiektów zewnętrznych (`shed`, `silo`, `wreck`, `tractor`) zgodny z docs/RESOURCE_ECONOMY_SPEC.md.
// Separacja warstw: wyłącznie State + Logic (brak zależności od DOM / Canvas).

import { addStrain } from './bodyLuck.js';

export const RESOURCE_TYPES = Object.freeze(['food', 'water', 'wood', 'meds', 'fuel', 'parts']);
export const RESOURCE_KEYS = RESOURCE_TYPES;

export const RESOURCE_LABELS = Object.freeze({
  food: 'Jedzenie',
  water: 'Woda',
  wood: 'Opał',
  meds: 'Leki',
  fuel: 'Paliwo',
  parts: 'Części'
});

export const RESOURCE_META = Object.freeze({
  food:  Object.freeze({ label: 'Jedzenie', short: 'JEDZ', max: 99, need: 'food',  points: 30, desc: 'Konserwy, suchary i prowiant do szybkiego jedzenia lub gotowania.' }),
  water: Object.freeze({ label: 'Woda',     short: 'WODA', max: 99, need: 'water', points: 60, desc: 'Czysta woda do picia w drodze i przygotowania ciepłych posiłków.' }),
  wood:  Object.freeze({ label: 'Opał',     short: 'OPAŁ', max: 24, need: null,    points: 0,  unit: Object.freeze(['ciężka szczapa', 'ciężkie szczapy', 'ciężkich szczap']), desc: 'Sękate, grube drewno. Ciągnie plecy w dół, ale bez niego nie ma ciepłej nocy ani gorącego garnka.' }),
  meds:  Object.freeze({ label: 'Leki',     short: 'LEKI', max: 12, need: null,    points: 0,  desc: 'Bandaże, tabletki i wsparcie przy wychłodzeniu lub chorobie.' }),
  fuel:  Object.freeze({ label: 'Paliwo',   short: 'PAL',  max: 24, need: null,    points: 0,  desc: 'Rzadka resztka benzyny. 1 Paliwo to 8 h prądu z żółtego agregatu przy domu, czyli cała noc.' }),
  parts: Object.freeze({ label: 'Części',   short: 'CZĘŚ', max: 12, need: null,    points: 0,  desc: 'Śruby, narzędzia i materiały do naprawy siekiery i sprzętu.' })
});

/** Ile tego jest, słowem: Opał liczy się w ciężkich szczapach (wybór Arka), reszta w sztukach. */
export function getUnitWord(key, count) {
  const { unit } = RESOURCE_META[key];
  if (!unit) return 'szt.';
  const [ones, tens] = [count % 10, count % 100];
  return count === 1 ? unit[0] : ones >= 2 && ones <= 4 && (tens < 12 || tens > 14) ? unit[1] : unit[2];
}

const INITIAL_INVENTORY = Object.freeze({
  food: 4,
  water: 4,
  wood: 2,
  meds: 1,
  fuel: 1,
  parts: 2
});

/** Lokalny deterministyczny PRNG (mulberry32) niezależny od Math.random(). */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministyczny hash FNV-1a dla pary seed + napis. */
function hashSeed(seed, label) {
  let h = (2166136261 ^ (seed >>> 0)) >>> 0;
  const str = String(label || '');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Wybiera deterministycznie jeden element z tablicy. */
function pick(list, rnd) {
  if (!list || !list.length) return '';
  const r = typeof rnd === 'function' ? rnd() : (rnd && typeof rnd.next === 'function' ? rnd.next() : 0);
  return list[Math.floor(r * list.length) % list.length];
}

/** Losuje klucz zasobu z tablicy ważonej `[{ type, weight }]`. */
function pickWeighted(weights, rnd) {
  const roll = rnd();
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i].weight;
    if (roll <= acc) return weights[i].type;
  }
  return weights[weights.length - 1].type;
}

/** Tworzy początkowy, skromny zapas rodziny w drodze (z limitami `max` z RESOURCE_ECONOMY_SPEC.md). */
export function createInventory(initial = null) {
  const src = initial && typeof initial === 'object' ? initial : INITIAL_INVENTORY;
  const inv = {};
  for (let i = 0; i < RESOURCE_TYPES.length; i++) {
    const key = RESOURCE_TYPES[i];
    const fallback = INITIAL_INVENTORY[key];
    const raw = src[key] !== undefined ? Number(src[key]) : fallback;
    const clamped = Math.max(0, Math.min(RESOURCE_META[key].max, Math.floor(Number.isFinite(raw) ? raw : fallback)));
    inv[key] = clamped;
  }
  return inv;
}

/**
 * Dodaje zasób do ogólnej puli ekwipunku z zachowaniem limitu `RESOURCE_META[type].max`.
 * Zwraca zaktualizowaną ilość danego zasobu (lub 0 dla nieprawidłowego typu).
 */
export function addResource(inventory, type, amount = 1) {
  if (!inventory || typeof inventory !== 'object') return 0;
  const meta = RESOURCE_META[type];
  if (!meta) return 0;
  const delta = Math.floor(Number(amount) || 0);
  const current = Math.max(0, Math.floor(Number(inventory[type]) || 0));
  if (delta <= 0) {
    inventory[type] = Math.min(meta.max, current);
    return inventory[type];
  }
  inventory[type] = Math.min(meta.max, current + delta);
  return inventory[type];
}

/** Odejmuje zasób z puli; zwraca `true` jeśli zasobu wystarczyło. */
export function spendResource(inventory, type, amount = 1) {
  if (!inventory || typeof inventory !== 'object') return false;
  if (!RESOURCE_META[type]) return false;
  const cost = Math.floor(Number(amount) || 0);
  if (cost <= 0) return true;
  const current = Math.floor(Number(inventory[type]) || 0);
  if (current < cost) return false;
  inventory[type] = current - cost;
  return true;
}

/** Flavor text ogólny zgodny z RESOURCE_ECONOMY_SPEC.md. */
export const FLAVOR = Object.freeze({
  food: Object.freeze({
    find: Object.freeze([
      'Puszka fasoli bez etykiety. Ktoś odłożył ją na później.',
      'Paczka krakersów, wilgotna tylko z jednej strony.',
      'Zapakowane suchary i słoik kompotu.'
    ]),
    quick: Object.freeze([
      'suchy baton i krakersy',
      'zimna konserwa zjedzona naprędce'
    ])
  }),
  water: Object.freeze({
    find: Object.freeze([
      'Butelka wody mineralnej. Etykieta odpadła dawno temu.',
      'Kanister z resztką czystej wody.',
      'Nienaruszona butelka niegazowanej wody.'
    ]),
    quick: Object.freeze([
      'letnia woda z metalowym posmakiem',
      'łyk wody z zakurzonego kanistra'
    ])
  }),
  wood: Object.freeze({
    find: Object.freeze([
      'Ciężkie szczapy, suche w środku.',
      'Sękate polana z korą. Ramiona bolą już po kilku krokach.',
      'Ciężkie, pęknięte klocki. Pachną żywicą.'
    ]),
    quick: Object.freeze([
      'suche polana dorzucone do paleniska',
      'garść trzasek podłożona pod garnek'
    ])
  }),
  meds: Object.freeze({
    find: Object.freeze([
      'Pudełko po aspirynie. Zostały trzy tabletki.',
      'Rolka bandaża i woda utleniona.',
      'Napoczęta apteczka z gazą i plastrami.'
    ]),
    quick: Object.freeze([
      'gorzka tabletka popita resztką wody',
      'świeży opatrunek i chwila wytchnienia'
    ])
  }),
  fuel: Object.freeze({
    find: Object.freeze([
      'Kanister z resztką benzyny, która pachnie starą farbą.',
      'Pół bańki ropy w zakręconym pojemniku.',
      'Plastikowa bańka z benzyną w kącie.'
    ]),
    quick: Object.freeze([])
  }),
  parts: Object.freeze({
    find: Object.freeze([
      'Garść śrub i kawałek paska klinowego.',
      'Kilka baterii, bezpieczniki i stary śrubokręt.',
      'Taśma izolacyjna i zapasowe opaski zaciskowe.'
    ]),
    quick: Object.freeze([])
  })
});

/** Przepisy gotowania Matki (każdy wymaga 1 Opału i dachu). Przez `hours` rodzina odpoczywa przy ogniu, a na końcu je. */
/*
 * Każde danie ma jeden cel (decyzja Arka): marsz, odpoczynek w domu albo leczenie. `modest` to jego skromna wersja:
 * tańsza, krótsza i mniej więcej o połowę słabsza. Czas działania i zastępowanie premii: js/meals.js.
 */
const MODEST_COST = Object.freeze({ food: 1, water: 1, wood: 1 });

export const COOK_RECIPES = Object.freeze([
  Object.freeze({
    id: 'stew',
    name: 'Zacierka z suszonym mięsem',
    goal: 'na marsz',
    desc: 'Na drogę. Syci najmocniej, a przez 10 h marsz męczy o połowę mniej i dużo wolniej marzniecie. Skromna wersja działa 6 h i mniej więcej o połowę słabiej.',
    cost: Object.freeze({ food: 3, water: 1, wood: 1 }),
    hours: 1.5,
    effects: Object.freeze({
      food: 55,
      warmth: 10,
      fatigue: -7,
      morale: 3,
      buff: Object.freeze({ id: 'march', label: 'Na marsz', fatigueRate: 0.5, warmthLoss: 0.65 })
    }),
    modest: Object.freeze({
      id: 'stew_small', of: 'stew', name: 'Skromna zacierka', cost: MODEST_COST, hours: 1,
      effects: Object.freeze({
        food: 20, warmth: 6, fatigue: -3, morale: 1,
        buff: Object.freeze({ id: 'march_small', label: 'Na marsz, skromna', fatigueRate: 0.75, warmthLoss: 0.8 })
      })
    })
  }),
  Object.freeze({
    id: 'groats',
    name: 'Kasza z warzywami',
    goal: 'na odpoczynek',
    desc: 'Na spokojny czas w domu. Przez 10 h sen i postój dają dużo więcej sił, a po nocy w cieple wraca dobry nastrój. Skromna wersja działa 6 h i mniej więcej o połowę słabiej.',
    cost: Object.freeze({ food: 2, water: 1, wood: 1 }),
    hours: 1,
    effects: Object.freeze({
      food: 35,
      warmth: 7,
      fatigue: -6,
      morale: 5,
      buff: Object.freeze({ id: 'rest', label: 'Na odpoczynek', restEfficiency: 1.5, restMorale: 10 })
    }),
    modest: Object.freeze({
      id: 'groats_small', of: 'groats', name: 'Skromna kasza', cost: MODEST_COST, hours: 0.5,
      effects: Object.freeze({
        food: 18, warmth: 4, fatigue: -3, morale: 2,
        buff: Object.freeze({ id: 'rest_small', label: 'Na odpoczynek, skromna', restEfficiency: 1.25, restMorale: 5 })
      })
    })
  }),
  Object.freeze({
    id: 'broth',
    name: 'Ciepły rosół',
    goal: 'na leczenie',
    desc: 'Dla chorych i rannych. Mocno grzeje, a przez 10 h zdrowie powoli wraca, sen leczy dużo lepiej, a choroba i urazy mijają szybciej. Skromna wersja działa 6 h i mniej więcej o połowę słabiej.',
    cost: Object.freeze({ food: 2, water: 1, wood: 1 }),
    hours: 2.5,
    effects: Object.freeze({
      food: 40,
      warmth: 14,
      fatigue: -5,
      morale: 4,
      buff: Object.freeze({ id: 'heal', label: 'Na leczenie', healthRegen: 0.3, sleepHealing: 2.5, illnessRecovery: 1.4, injuryRecovery: 1.4 })
    }),
    modest: Object.freeze({
      id: 'broth_small', of: 'broth', name: 'Skromny rosół', cost: MODEST_COST, hours: 1.5,
      effects: Object.freeze({
        food: 20, warmth: 8, fatigue: -2, morale: 2,
        buff: Object.freeze({ id: 'heal_small', label: 'Na leczenie, skromna', healthRegen: 0.15, sleepHealing: 1.75, illnessRecovery: 1.2, injuryRecovery: 1.2 })
      })
    })
  }),
  Object.freeze({
    id: 'herbal',
    name: 'Rozgrzewający wywar z ziołami',
    desc: 'Napój przed snem, dodatek do posiłku: nie zajmuje jego pory i nie zmienia premii. Mocno grzeje, a przez 10 h sen leczy lepiej, choroba mija szybciej i wolniej marzniecie.',
    cost: Object.freeze({ food: 1, water: 1, wood: 1 }),
    hours: 0.5,
    effects: Object.freeze({
      food: 15,
      warmth: 20,
      fatigue: -2,
      morale: 3,
      illnessRecoveryHours: 2,
      brew: Object.freeze({
        id: 'herbal',
        label: 'Wywar',
        warmthLoss: 0.85,
        illnessRecovery: 1.10,
        sleepHealth: 6
      })
    })
  })
]);

/** Danie pełne albo skromne po jego `id`. */
export const findRecipe = (id) => COOK_RECIPES.flatMap((recipe) => (recipe.modest ? [recipe, recipe.modest] : [recipe])).find((recipe) => recipe.id === id);

export const RECIPES = COOK_RECIPES;

/** Deterministycznie wybiera linię flavor text dla danej puli i trybu (`find` / `quick`). */
export function pickFlavor(key, mode, rng) {
  const list = FLAVOR[key]?.[mode] ?? [];
  if (!list.length) return '';
  return pick(list, rng);
}

/** Szybkie zużycie 1 porcji zasobu w drodze na członku rodziny. */
export function quickConsume(inventory, member, key, rng) {
  if (!spendResource(inventory, key, 1)) return null;
  const meta = RESOURCE_META[key];
  if (member && meta) {
    if (meta.need === 'food' && Number.isFinite(member.food)) {
      member.food = Math.min(100, member.food + meta.points);
    }
    if (meta.need === 'water' && Number.isFinite(member.water)) {
      member.water = Math.min(100, member.water + meta.points);
    }
  }
  return {
    key,
    amount: 1,
    flavor: pickFlavor(key, 'quick', rng)
  };
}

/** Formatuje zwięzły pasek stanu 6 pul zasobów do dyskretnego HUD-u. */
export function formatInventorySummary(inventory) {
  const val = (k) => (inventory && Number.isFinite(inventory[k]) ? inventory[k] : 0);
  return `JEDZ ${val('food')} · WODA ${val('water')} · OPAŁ ${val('wood')} · LEKI ${val('meds')} · PAL ${val('fuel')} · CZĘŚ ${val('parts')}`;
}

// ============================================================================
// REALISTYCZNY LOOT WEWNĘTRZNY (5 pokoi, klimat polskiego domu z lat 90.)
// ============================================================================

const FOUND_FLAVORS = {
  food: {
    kitchen_cupboard: [
      'stara puszka fasoli i suchary',
      'słoik kompotu i puszka tuszonki',
      'napoczęta paczka herbatników i konserwa'
    ],
    kitchen_fridge: [
      'słoik ogórków z dna półki',
      'puszka mielonki ukryta z tyłu'
    ],
    kitchen_stove: [
      'puszka groszku w szufladzie pod piekarnikiem',
      'paczka sucharów schowana w piekarniku'
    ],
    kitchen_table: [
      'kilka kostek cukru i suchary w szufladzie',
      'puszka pasztetu w szufladzie pod ceratą'
    ],
    salon_wall_unit: [
      'zapomniana puszka herbatników w głębi barku',
      'paczka sucharów za starymi szklankami'
    ],
    child_toy_chest: [
      'schowane herbatniki między drewnianymi klockami',
      'mała paczka sucharków na dnie skrzyni'
    ],
    wall_cabinet: [
      'torebka kaszy za kubkami',
      'puszka groszku na górnej półce'
    ],
    shop_gondola: [
      'puszka fasoli, która potoczyła się w głąb półki',
      'zgnieciona paczka sucharów'
    ],
    shop_rack: [
      'konserwa za pustymi kartonami',
      'kasza w papierowej torbie'
    ],
    store_boxes: [
      'zgrzewka konserw, której nikt nie znalazł'
    ],
    pantry_shelf: [
      'słoik fasolki i puszka mielonki',
      'zawekowane gruszki'
    ],
    pantry_cupboard: [
      'worek kaszy, mocno zawiązany'
    ],
    pantry_chest: [
      'ziemniaki w piasku, jeszcze jędrne'
    ],
    cellar_jars: [
      'słoik ogórków pod warstwą kurzu',
      'zawekowane mięso, wieczko trzyma'
    ],
    cellar_crates: [
      'marchew i buraki w suchym piasku'
    ],
    default: [
      'zapomniana puszka konserw',
      'puszka fasoli z zatartą etykietą'
    ]
  },
  water: {
    kitchen_sink: [
      'zakurzona butelka wody pod zlewem',
      'pełna plastikowa butelka za rurą'
    ],
    kitchen_cupboard: [
      'półtoralitrowa butelka wody na dnie',
      'szklana butelka czystej wody w głębi'
    ],
    kitchen_fridge: [
      'butelka niegazowanej na drzwiach lodówki',
      'nienaruszona woda na dolnej półce'
    ],
    kitchen_table: [
      'zakręcona butelka wody w koszyku pod stołem',
      'mała manierka z wodą obok szuflady'
    ],
    bath_sink: [
      'butelka przegotowanej wody w szafce',
      'mała butelka wody za proszkiem do prania'
    ],
    bath_tub: [
      'zakręcony baniak z czystą wodą obok wanny',
      'butelka wody zostawiona w rogu'
    ],
    bath_shelf: [
      'mała butelka wody schowana za ręcznikami'
    ],
    salon_wall_unit: [
      'mała butelka niegazowanej w dolnym barku'
    ],
    wall_cabinet: [
      'mała butelka wody za talerzami'
    ],
    cellar_barrel: [
      'na dnie beczki czysta woda, zlana do butelki'
    ],
    cellar_jars: [
      'butelka wody między słoikami'
    ],
    default: [
      'zakurzona butelka wody',
      'nienaruszona butelka niegazowanej'
    ]
  },
  meds: {
    bath_sink: [
      'bandaże i stare tabletki przeciwbólowe',
      'woda utleniona i rolka plastra w szafce'
    ],
    bath_shelf: [
      'zwinięte bandaże między ręcznikami',
      'stara apteczka z gazą i jodyną'
    ],
    bath_tub: [
      'pudełko plastrów i woda utleniona na rancie',
      'opakowanie tabletek w metalowej puszce'
    ],
    master_nightstand: [
      'listek tabletek przeciwbólowych w szufladzie',
      'mały bandaż i krople w szafce nocnej'
    ],
    master_dresser: [
      'zapasowe bandaże między pościelą',
      'pudełko gazy i stara maść w szufladzie'
    ],
    master_wardrobe: [
      'mała podróżna apteczka w kieszeni płaszcza'
    ],
    master_bed: [
      'pudełko tabletek wsunięte pod ramę łóżka'
    ],
    salon_wall_unit: [
      'domowa apteczka w górnej szufladzie',
      'rolka bandaża i paracetamol w kredensie'
    ],
    child_desk: [
      'pudełko kolorowych plastrów w szufladzie biurka'
    ],
    hall_dresser: [
      'plastry i bandaż w szufladzie z rękawiczkami'
    ],
    study_desk: [
      'listek tabletek od bólu głowy'
    ],
    study_dresser: [
      'mała apteczka w dolnej szufladzie'
    ],
    default: [
      'bandaże i stare tabletki',
      'rolka gazy i woda utleniona'
    ]
  },
  parts: {
    master_wardrobe: [
      'stara latarka, dwie baterie i śrubokręt na półce',
      'zwój taśmy izolacyjnej i zapasowe bezpieczniki'
    ],
    master_dresser: [
      'paczka baterii R6 i mały scyzoryk w szufladzie',
      'garść śrubek, żarówka i taśma naprawcza'
    ],
    master_nightstand: [
      'dwie dobre baterie z budzika i mała latarka'
    ],
    master_bed: [
      'metalowe pudełko z narzędziami pod łóżkiem'
    ],
    salon_wall_unit: [
      'zapasowe bezpieczniki i baterie w szufladzie',
      'śrubokręt, drut miedziany i taśma izolacyjna'
    ],
    salon_sofa: [
      'mały scyzoryk i dwie baterie pod poduszką'
    ],
    child_desk: [
      'sprawne baterie wyjęte ze starej zabawki',
      'mały śrubokręt i kilka baterii w szufladzie'
    ],
    child_toy_chest: [
      'baterie z kolejki elektrycznej i garść śrubek',
      'mały silniczek i dobre baterie w pudełku'
    ],
    child_shelf: [
      'kieszonkowa latarka i dwie baterie między zeszytami'
    ],
    child_bed: [
      'mała latarka schowana pod poduszką'
    ],
    cellar_bench: [
      'śruby, podkładki i kawałek drutu w imadle',
      'pudełko wkrętów i dobra taśma'
    ],
    cellar_crates: [
      'stary silnik od pralki, da się wymontować łożysko'
    ],
    attic_trunk: [
      'zwój przewodu i porcelanowe bezpieczniki'
    ],
    attic_boxes: [
      'stare radio, lutowane części są całe',
      'pudełko śrubek po jakiejś meblościance'
    ],
    attic_wardrobe: [
      'mosiężne haczyki i zawiasy'
    ],
    attic_covered: [
      'maszyna do szycia, kilka części się przyda'
    ],
    pantry_chest: [
      'kłębek drutu i nóż do puszek'
    ],
    hall_dresser: [
      'baterie i zapasowa żarówka'
    ],
    default: [
      'kilka baterii i rolka taśmy izolacyjnej',
      'garść śrubek i mały śrubokręt'
    ]
  }
};

// Opisy pustych mebli (klimatyczne detale porzuconego domu z lat 90.)
const EMPTY_FLAVORS = {
  salon_wall_unit: [
    'same stare gazety i kryształy, nic przydatnego.',
    'zakurzone kasety VHS i puste szklanki.'
  ],
  salon_sofa: [
    'tylko kurz i zgubione guziki pod poduszkami.',
    'nic poza zmiętą gazetą za oparciem.'
  ],
  kitchen_fridge: [
    'puste półki i zapach stęchlizny.',
    'pusta puszka i zaschnięta plama na dnie.'
  ],
  kitchen_stove: [
    'tylko przypalona blacha i puste garnki.',
    'nic przydatnego, sam popiół i kurz.'
  ],
  kitchen_sink: [
    'stare szmaty i pusta butelka po płynie.',
    'tylko zardzewiałe wiadro pod zlewem.'
  ],
  kitchen_cupboard: [
    'wyszczerbione talerze i puste słoiki.',
    'same przyprawy sprzed lat, nic do jedzenia.'
  ],
  wall_cabinet: [
    'tylko wyszczerbione kubki.',
    'pusta torebka po mące i martwa ćma.'
  ],
  cellar_bench: [
    'puste imadło i rdzawy pył.',
    'same wygięte gwoździe.'
  ],
  cellar_jars: [
    'popękane słoiki, wszystko spleśniało.',
    'puste słoje bez wieczek.'
  ],
  cellar_barrel: [
    'sucha beczka, klepki się rozeszły.'
  ],
  cellar_crates: [
    'spróchniałe skrzynki i zeschła ziemia.'
  ],
  kitchen_table: [
    'tylko stare rachunki i ołówek w szufladzie.',
    'pusta szuflada pod ceratą.'
  ],
  bath_tub: [
    'sucha wanna i pęknięta mydelniczka.',
    'nic tu nie ma poza warstwą kurzu.'
  ],
  bath_sink: [
    'pusta tubka po paście i zaschnięte mydło.',
    'tylko stary grzebień i puste pudełka.'
  ],
  bath_shelf: [
    'wilgotne, zszarzałe ręczniki — nic więcej.',
    'półka jest niemal pusta.'
  ],
  master_wardrobe: [
    'stare swetry, płaszcze i zapach naftaliny.',
    'same wyblakłe ubrania na wieszakach.'
  ],
  master_nightstand: [
    'stary budzik bez baterii i okulary.',
    'tylko pożółkła książka i puste pudełko.'
  ],
  master_bed: [
    'pod łóżkiem tylko kurz i stary kapeć.',
    'pusta przestrzeń pod materacem.'
  ],
  master_dresser: [
    'stare swetry i wyblakłe pocztówki.',
    'tylko poskładana pościel, nic przydatnego.'
  ],
  child_shelf: [
    'stare zeszyty szkolne i podarte komiksy.',
    'same książki i figurki z plastiku.'
  ],
  child_desk: [
    'połamane kredki i puste pudełko po kleju.',
    'stare rysunki i zardzewiała temperówka.'
  ],
  child_bed: [
    'pod kocem nic nie zostało.',
    'tylko stary pluszak za poduszką.'
  ],
  child_toy_chest: [
    'drewniane klocki i resorak bez koła.',
    'same zabawki, nic przydatnego w drodze.'
  ],
  default: [
    'nic przydatnego, sam kurz.',
    'tylko stare papiery i pajęczyny.'
  ]
};

// Realistyczne tabele lootu per konkretny mebel (ściśle zgodne z rolą pomieszczenia):
// - Kuchnia: wyłącznie `food` i `water` (NIGDY `fuel`, `meds`, `parts`).
// - Łazienka: wyłącznie `meds` lub rzadko `water` (NIGDY `food`, `parts`, `fuel`).
// - Sypialnia rodziców: wyłącznie `meds` lub drobne `parts` (ZERO `food`, ZERO `water`, ZERO `fuel`).
// - Salon: `meds` i `parts` w meblościance, drobiazgi w sofie; bardzo rzadko `food`/`water` wyłącznie w meblościance/barku.
// - Pokój dziecka: głównie pusto, baterie i śrubki z zabawek (`parts`), plastry (`meds`) tylko w biurku, przekąska tylko w skrzyni.
// - Poddasze: same `parts`. Piwnica: przetwory na półce, narzędzia na warsztacie, woda w beczce.
// Łuk nie należy do tych tabel: patrz `isBowPlace` w js/hunting.js.
const FURNITURE_LOOT_TABLE = {
  // Kuchnia
  kitchen_fridge:   { findChance: 0.56, doubleChance: 0.22, weights: [{ type: 'food', weight: 0.60 }, { type: 'water', weight: 0.40 }] },
  kitchen_cupboard: { findChance: 0.58, doubleChance: 0.24, weights: [{ type: 'food', weight: 0.65 }, { type: 'water', weight: 0.35 }] },
  kitchen_stove:    { findChance: 0.38, doubleChance: 0.00, weights: [{ type: 'food', weight: 1.00 }] },
  kitchen_sink:     { findChance: 0.72, doubleChance: 0.35, weights: [{ type: 'water', weight: 1.00 }] },
  kitchen_table:    { findChance: 0.40, doubleChance: 0.00, weights: [{ type: 'food', weight: 0.80 }, { type: 'water', weight: 0.20 }] },

  // Łazienka
  bath_sink:        { findChance: 0.72, doubleChance: 0.00, weights: [{ type: 'meds', weight: 0.84 }, { type: 'water', weight: 0.16 }] },
  bath_shelf:       { findChance: 0.68, doubleChance: 0.00, weights: [{ type: 'meds', weight: 0.88 }, { type: 'water', weight: 0.12 }] },
  bath_tub:         { findChance: 0.34, doubleChance: 0.00, weights: [{ type: 'meds', weight: 0.65 }, { type: 'water', weight: 0.35 }] },

  // Sypialnia rodziców (ZERO jedzenia!)
  master_nightstand:{ findChance: 0.54, doubleChance: 0.00, weights: [{ type: 'meds', weight: 0.78 }, { type: 'parts', weight: 0.22 }] },
  master_dresser:   { findChance: 0.46, doubleChance: 0.00, weights: [{ type: 'meds', weight: 0.55 }, { type: 'parts', weight: 0.45 }] },
  master_wardrobe:  { findChance: 0.36, doubleChance: 0.00, weights: [{ type: 'parts', weight: 0.70 }, { type: 'meds', weight: 0.30 }] },
  master_bed:       { findChance: 0.22, doubleChance: 0.00, weights: [{ type: 'parts', weight: 0.55 }, { type: 'meds', weight: 0.45 }] },

  // Salon
  salon_wall_unit:  { findChance: 0.50, doubleChance: 0.00, weights: [{ type: 'meds', weight: 0.40 }, { type: 'parts', weight: 0.40 }, { type: 'food', weight: 0.12 }, { type: 'water', weight: 0.08 }] },
  salon_sofa:       { findChance: 0.24, doubleChance: 0.00, weights: [{ type: 'parts', weight: 1.00 }] },

  // Pokój dziecka
  child_desk:       { findChance: 0.34, doubleChance: 0.00, weights: [{ type: 'parts', weight: 0.75 }, { type: 'meds', weight: 0.25 }] },
  child_toy_chest:  { findChance: 0.34, doubleChance: 0.00, weights: [{ type: 'parts', weight: 0.85 }, { type: 'food', weight: 0.15 }] },
  child_shelf:      { findChance: 0.24, doubleChance: 0.00, weights: [{ type: 'parts', weight: 1.00 }] },
  child_bed:        { findChance: 0.18, doubleChance: 0.00, weights: [{ type: 'parts', weight: 1.00 }] },

  // Poddasze i piwnica
  attic_trunk:      { findChance: 0.46, doubleChance: 0.00, weights: [{ type: 'parts', weight: 1.00 }] },
  attic_boxes:      { findChance: 0.36, doubleChance: 0.00, weights: [{ type: 'parts', weight: 1.00 }] },
  attic_wardrobe:   { findChance: 0.22, doubleChance: 0.00, weights: [{ type: 'parts', weight: 1.00 }] },
  attic_covered:    { findChance: 0.26, doubleChance: 0.00, weights: [{ type: 'parts', weight: 1.00 }] },
  cellar_jars:      { findChance: 0.60, doubleChance: 0.24, weights: [{ type: 'food', weight: 0.85 }, { type: 'water', weight: 0.15 }] },
  cellar_bench:     { findChance: 0.50, doubleChance: 0.12, weights: [{ type: 'parts', weight: 1.00 }] },
  cellar_crates:    { findChance: 0.42, doubleChance: 0.00, weights: [{ type: 'food', weight: 0.45 }, { type: 'parts', weight: 0.55 }] },
  cellar_barrel:    { findChance: 0.34, doubleChance: 0.00, weights: [{ type: 'water', weight: 1.00 }] },

  wall_cabinet:     { findChance: 0.40, doubleChance: 0.00, weights: [{ type: 'food', weight: 0.70 }, { type: 'water', weight: 0.30 }] },

  // Sklepik: jedzenie i picie na półkach, drobiazgi pod ladą
  shop_rack:        { findChance: 0.46, doubleChance: 0.10, weights: [{ type: 'food', weight: 0.80 }, { type: 'water', weight: 0.20 }] },
  shop_rack_2:      { findChance: 0.46, doubleChance: 0.10, weights: [{ type: 'food', weight: 0.60 }, { type: 'parts', weight: 0.40 }] },
  shop_gondola:     { findChance: 0.46, doubleChance: 0.10, weights: [{ type: 'food', weight: 0.75 }, { type: 'water', weight: 0.25 }] },
  shop_gondola_2:   { findChance: 0.42, doubleChance: 0.00, weights: [{ type: 'food', weight: 0.60 }, { type: 'parts', weight: 0.40 }] },
  shop_cooler:      { findChance: 0.50, doubleChance: 0.00, weights: [{ type: 'water', weight: 1.00 }] },
  shop_counter:     { findChance: 0.48, doubleChance: 0.00, weights: [{ type: 'meds', weight: 0.60 }, { type: 'parts', weight: 0.40 }] },
  store_boxes:      { findChance: 0.50, doubleChance: 0.20, weights: [{ type: 'food', weight: 0.70 }, { type: 'water', weight: 0.30 }] },
  store_rack:       { findChance: 0.46, doubleChance: 0.00, weights: [{ type: 'parts', weight: 0.60 }, { type: 'food', weight: 0.40 }] },
  store_table:      { findChance: 0.40, doubleChance: 0.00, weights: [{ type: 'parts', weight: 0.75 }, { type: 'meds', weight: 0.25 }] },
  store_crates:     { findChance: 0.42, doubleChance: 0.00, weights: [{ type: 'water', weight: 0.50 }, { type: 'parts', weight: 0.50 }] },

  // Pokoje spotykane tylko w części domów (generator układów)
  pantry_shelf:     { findChance: 0.55, doubleChance: 0.16, weights: [{ type: 'food', weight: 0.70 }, { type: 'water', weight: 0.30 }] },
  pantry_cupboard:  { findChance: 0.46, doubleChance: 0.00, weights: [{ type: 'food', weight: 0.55 }, { type: 'water', weight: 0.45 }] },
  pantry_chest:     { findChance: 0.40, doubleChance: 0.00, weights: [{ type: 'food', weight: 0.60 }, { type: 'parts', weight: 0.40 }] },
  study_desk:       { findChance: 0.38, doubleChance: 0.00, weights: [{ type: 'parts', weight: 0.75 }, { type: 'meds', weight: 0.25 }] },
  study_shelf:      { findChance: 0.20, doubleChance: 0.00, weights: [{ type: 'parts', weight: 1.00 }] },
  study_dresser:    { findChance: 0.32, doubleChance: 0.00, weights: [{ type: 'meds', weight: 0.35 }, { type: 'parts', weight: 0.65 }] },
  hall_dresser:     { findChance: 0.28, doubleChance: 0.00, weights: [{ type: 'parts', weight: 0.60 }, { type: 'meds', weight: 0.40 }] }
};

// Profil zapasowy dla nieznanego `furnitureId` — nadal ściśle przestrzega reguł pokoju
const ROOM_LOOT_PROFILE = {
  kitchen: {
    findChance: 0.52,
    doubleChance: 0.20,
    weights: [{ type: 'food', weight: 0.58 }, { type: 'water', weight: 0.42 }]
  },
  bathroom: {
    findChance: 0.48,
    doubleChance: 0.00,
    weights: [{ type: 'meds', weight: 0.82 }, { type: 'water', weight: 0.18 }]
  },
  master_bedroom: {
    findChance: 0.36,
    doubleChance: 0.00,
    weights: [{ type: 'meds', weight: 0.55 }, { type: 'parts', weight: 0.45 }]
  },
  salon: {
    findChance: 0.38,
    doubleChance: 0.00,
    weights: [{ type: 'meds', weight: 0.48 }, { type: 'parts', weight: 0.42 }, { type: 'food', weight: 0.06 }, { type: 'water', weight: 0.04 }]
  },
  child_room: {
    findChance: 0.28,
    doubleChance: 0.00,
    weights: [{ type: 'parts', weight: 0.72 }, { type: 'meds', weight: 0.28 }]
  }
};

/**
 * Deterministycznie losuje zawartość przeszukiwalnego mebla na podstawie pokoju,
 * identyfikatora mebla i 32-bitowego seeda.
 * Zwraca `{ empty: boolean, resource?: 'food'|'water'|'meds'|'parts', amount?: number, flavor: string }`.
 */
export function rollFurnitureLoot(roomId, furnitureId, seed) {
  const rnd = mulberry32(seed);
  const profile = FURNITURE_LOOT_TABLE[furnitureId] || ROOM_LOOT_PROFILE[roomId] || {
    findChance: 0.30,
    doubleChance: 0.0,
    weights: [{ type: 'parts', weight: 0.50 }, { type: 'meds', weight: 0.50 }]
  };

  if (rnd() >= profile.findChance) {
    const emptyPool = EMPTY_FLAVORS[furnitureId] || EMPTY_FLAVORS.default;
    return {
      empty: true,
      flavor: pick(emptyPool, rnd)
    };
  }

  const resource = pickWeighted(profile.weights, rnd);
  const amount = rnd() < profile.doubleChance ? 2 : 1;
  const resPool = FOUND_FLAVORS[resource] || FOUND_FLAVORS.parts;
  const textPool = resPool[furnitureId] || resPool.default;
  const desc = pick(textPool, rnd);
  const label = RESOURCE_LABELS[resource];

  return {
    empty: false,
    resource,
    amount,
    flavor: `${desc} (+${amount} ${label})`
  };
}

// ============================================================================
// PRZESZUKIWANIE OBIEKTÓW ZEWNĘTRZNYCH (`shed`, `silo`, `wreck`, `tractor`)
// Zgodne z docs/RESOURCE_ECONOMY_SPEC.md §3 i §4
// ============================================================================

const FUEL_EVENT_BUDGET = Object.freeze([1, 2]);
export const SEARCH_TABLE = Object.freeze({
  shed: Object.freeze({
    empty: 0.43,
    quick: 0.39,
    event: 0.18,
    budget: Object.freeze([1, 2]),
    weights: Object.freeze([
      { type: 'parts',  weight: 0.52 },
      { type: 'food',   weight: 0.22 },
      { type: 'water',  weight: 0.15 },
      { type: 'fuel',   weight: 0.11 }
    ])
  }),
  silo: Object.freeze({
    empty: 0.28,
    quick: 0.41,
    event: 0.31,
    budget: Object.freeze([2, 4]),
    weights: Object.freeze([
      { type: 'food',   weight: 0.65 },
      { type: 'parts',  weight: 0.35 }
    ])
  }),
  wreck: Object.freeze({
    empty: 0.42,
    quick: 0.34,
    event: 0.24,
    budget: Object.freeze([2, 3]),
    weights: Object.freeze([
      { type: 'parts',  weight: 0.50 },
      { type: 'fuel',   weight: 0.24 },
      { type: 'meds',   weight: 0.16 },
      { type: 'water',  weight: 0.10 }
    ])
  }),
  tractor: Object.freeze({
    empty: 0.45,
    quick: 0.38,
    event: 0.17,
    budget: Object.freeze([1, 3]),
    weights: Object.freeze([
      { type: 'parts',  weight: 0.60 },
      { type: 'fuel',   weight: 0.32 },
      { type: 'meds',   weight: 0.08 }
    ])
  })
});

const EXTERIOR_EMPTY_FLAVORS = Object.freeze({
  shed: Object.freeze([
    'W środku tylko sznurek, szmaty i zapach starego drewna.',
    'Zardzewiałe grabie i puste puszki po farbie.'
  ]),
  silo: Object.freeze([
    'Na dnie silosu tylko stęchły pył i stare worki.',
    'Blacha dudni głucho — wszystko dawno wywieziono.'
  ]),
  car: Object.freeze([
    'Bak suchy jak pieprz, a w schowku tylko mapa z 1991 roku.',
    'Rozbita szyba, stęchła tapicerka i puste pudełko po zapałkach.'
  ]),
  truck: Object.freeze([
    'Bak suchy, a w kabinie tylko stary termos i plik listów przewozowych.',
    'Naczepa pusta. Na podłodze zostały pasy i kawałek plandeki.'
  ]),
  crates: Object.freeze([
    'Same trociny i zbutwiała tektura.',
    'Skrzynie puste, ktoś dawno je otworzył.'
  ]),
  container: Object.freeze([
    'Pusty kontener. Kroki dudnią po blasze.',
    'Zardzewiały wózek i zwinięta folia, nic więcej.'
  ]),
  tractor: Object.freeze([
    'Przewody sparciałe, a pod maską gniazdo myszy.',
    'Zbiornik pusty i zapieczone śruby — nic nie da się odkręcić.'
  ])
});

/**
 * Co naprawdę stoi na mapie. `kind` przeszukania (`SEARCH_TABLE`) mówi, co można znaleźć, a miejsce, jakim tekstem to opisać:
 * ciężarówka i sterta skrzyń losują jak wrak, ale nie mają tylnej kanapy.
 */
export function getSearchPlace({ place, kind, poiType }) {
  if (place) return place;
  if (kind === 'wreck') return poiType === 'roadside_truck' ? 'truck' : 'car';
  return { crate_pile: 'crates', junk: 'crates', machinery: 'tractor' }[kind] ?? kind;
}

const CHILD_RISK = Object.freeze({ coldBelow: 40, fatigueAbove: 60, fatigue: 8, warmth: -10 });
const FATHER_RISK = Object.freeze({ fatigueAbove: 65, baseFatigue: 6, extraFatigue: 6 });
/**
 * Dziecko wyciąga wszystko, Ojciec siłą większość, Matka część. Każdy sposób to [przycisk, co z tego wyszło];
 * drugie zdanie tłumaczy, czemu dorośli mają mniej.
 */
function createSearchEvent(title, text, { child, father, mother, usesCrowbar = false }) {
  const make = (id, [label, result], rest) => Object.freeze({ id, role: id, label, result, ...rest });
  return Object.freeze({
    title,
    text,
    options: Object.freeze([
      make('child', child, { reward: 1.0, bonus: 1, timeMin: 10, risk: CHILD_RISK }),
      make('father', father, { reward: 0.75, bonus: 0, timeMin: 12, risk: FATHER_RISK, usesCrowbar }),
      make('mother', mother, { reward: 0.5, bonus: 0, timeMin: 20, risk: null })
    ])
  });
}

/** Zasada tekstów: jedno zdanie mówi, czemu nie wejdzie tam nikt dorosły. */
export const SEARCH_EVENTS = Object.freeze({
  car: createSearchEvent(
    'Zgnieciony bagażnik',
    'Tył auta zgniotło razem z kanapą i klapą bagażnika. W głębi widać pojemnik, ale w szparę między blachami wciśnie się tylko Dziecko.',
    {
      child: ['Dziecko wciska się w szparę', 'Dziecko wyciąga wszystko, co tam było'],
      father: ['Ojciec rozgina blachę łomem', 'Blacha puszcza, ale miażdży część rzeczy'],
      mother: ['Matka sięga ręką', 'Matka dosięga tylko do tego, co leży bliżej'],
      usesCrowbar: true
    }
  ),
  truck: createSearchEvent(
    'Zablokowana naczepa',
    'Ładunek osunął się na drzwi naczepy i trzyma je od środka. Uchyliły się na szerokość Dziecka, a za nimi widać skrzynkę.',
    {
      child: ['Dziecko wślizguje się do naczepy', 'Dziecko podaje wszystko przez szparę'],
      father: ['Ojciec podważa drzwi łomem', 'Drzwi puszczają, a ładunek miażdży część rzeczy'],
      mother: ['Matka sięga ręką przez szparę', 'Matka dosięga tylko do tego, co leży bliżej'],
      usesCrowbar: true
    }
  ),
  crates: createSearchEvent(
    'Skrzynka na samym dole',
    'Ciężkie skrzynie zaklinowały się jedna o drugą. W głębi stosu widać całą, ale przejście między nimi jest na szerokość Dziecka.',
    {
      child: ['Dziecko wciska się między skrzynie', 'Dziecko wyciąga wszystko, co tam było'],
      father: ['Ojciec rozbiera stos', 'Stos się sypie i miażdży część rzeczy'],
      mother: ['Matka sięga ręką', 'Matka dosięga tylko do tego, co leży bliżej']
    }
  ),
  container: createSearchEvent(
    'Zastawiony kontener',
    'Regały w kontenerze przewróciły się i zaklinowały. Dołem zostało przejście na szerokość Dziecka, a na końcu widać skrzynkę.',
    {
      child: ['Dziecko przechodzi dołem', 'Dziecko wyciąga wszystko, co tam było'],
      father: ['Ojciec wyrywa regały', 'Regały lecą na ziemię i miażdżą część rzeczy'],
      mother: ['Matka sięga ręką między półki', 'Matka dosięga tylko do tego, co leży bliżej']
    }
  ),
  shed: createSearchEvent(
    'Zawalony kąt szopy',
    'W kącie zwaliły się ciężkie belki. Za nimi widać metalową skrzynkę, ale prześwit przy ścianie jest na szerokość Dziecka.',
    {
      child: ['Dziecko wślizguje się za belki', 'Dziecko wyciąga wszystko, co tam było'],
      father: ['Ojciec podważa belki', 'Belki się osuwają i miażdżą część rzeczy'],
      mother: ['Matka sięga ręką przy ścianie', 'Matka dosięga tylko do tego, co leży bliżej']
    }
  ),
  silo: createSearchEvent(
    'Wąski właz silosu',
    'Przez właz widać na dnie silosu zawiązany worek. Otwór jest na szerokość Dziecka, a blacha wokół gruba i nitowana. W środku jest zimno.',
    {
      child: ['Dziecko wchodzi do środka', 'Dziecko podaje cały worek'],
      father: ['Ojciec odgina blachę przy włazie', 'Worek rozdziera się o blachę i część przepada'],
      mother: ['Matka sięga kijem', 'Kijem udaje się przyciągnąć tylko część']
    }
  ),
  tractor: createSearchEvent(
    'Zapieczona osłona',
    'Pod osłoną silnika ktoś schował skrzynkę. Zawias zardzewiał na dobre, a od dołu zmieści się tylko ręka Dziecka.',
    {
      child: ['Dziecko sięga od dołu', 'Dziecko wyjmuje wszystko po kolei'],
      father: ['Ojciec odgina osłonę', 'Osłona pęka i miażdży część rzeczy'],
      mother: ['Matka odkręca śruby', 'Puszcza tylko jedna śruba i da się wyjąć część rzeczy']
    }
  )
});

function normalizeExteriorKind(propKind) {
  const k = String(propKind || '').toLowerCase();
  if (k in SEARCH_TABLE) return k;
  if (k.includes('silo')) return 'silo';
  if (k.includes('wreck') || k.includes('car') || k.includes('auto')) return 'wreck';
  if (k.includes('tractor') || k.includes('machine') || k.includes('combine')) return 'tractor';
  return 'shed';
}

/**
 * Deterministycznie rozstrzyga przeszukanie obiektu zewnętrznego (`shed`, `silo`, `wreck`, `tractor`)
 * zgodnie z tabelami i ochroną przed grindem z `docs/RESOURCE_ECONOMY_SPEC.md`.
 *
 * @param {'shed'|'silo'|'wreck'|'tractor'} propKind
 * @param {string} propId
 * @param {number} seed
 * @param {{ dryStreak?: number, lastWasEvent?: boolean }} [state]
 * @param {boolean} [isIntact] miejsce nietknięte od początku: nigdy puste, zwykłe znalezisko to 2 sztuki (Paliwo 1)
 * @param {string} [place] co tam stoi (`getSearchPlace`); zmienia tylko teksty, nie szanse
 * @returns {{ outcome: 'empty'|'quick'|'event', propKind: string, propId: string, resource?: string, amount?: number, budget?: number, flavor?: string, event?: object, nextDryStreak: number, nextLastWasEvent: boolean }}
 */
export function rollExteriorSearch(propKind, propId, seed, state = null, isIntact = false, place = getSearchPlace({ kind: normalizeExteriorKind(propKind) })) {
  const kind = normalizeExteriorKind(propKind);
  const table = SEARCH_TABLE[kind];
  const dryStreak = state && Number.isFinite(state.dryStreak) ? state.dryStreak : 0;
  const lastWasEvent = Boolean(state && state.lastWasEvent);
  const rnd = mulberry32(hashSeed(seed, `${kind}:${propId}`));

  // Gwarancja znaleziska po 3 kolejnych pustych wynikach
  if (dryStreak >= 3 && !isIntact) {
    const resource = pickWeighted(table.weights, rnd);
    const amount = 1;
    const desc = pickFlavor(resource, 'find', rnd);
    return {
      outcome: 'quick',
      propKind: kind,
      propId: String(propId || ''),
      resource,
      amount,
      flavor: `${desc} (+${amount} ${RESOURCE_LABELS[resource]})`,
      nextDryStreak: 0,
      nextLastWasEvent: false
    };
  }

  const roll = rnd();

  if (roll < table.empty && !isIntact) {
    return {
      outcome: 'empty',
      propKind: kind,
      propId: String(propId || ''),
      flavor: pick(EXTERIOR_EMPTY_FLAVORS[place], rnd),
      nextDryStreak: dryStreak + 1,
      nextLastWasEvent: false
    };
  }

  const isEvent = roll >= table.empty + table.quick && !lastWasEvent;
  const resource = pickWeighted(table.weights, rnd);

  if (!isEvent) {
    const isDouble = rnd() < 0.28 || isIntact;
    const amount = isDouble && resource !== 'fuel' ? 2 : 1;
    const desc = pickFlavor(resource, 'find', rnd);
    return {
      outcome: 'quick',
      propKind: kind,
      propId: String(propId || ''),
      resource,
      amount,
      flavor: `${desc} (+${amount} ${RESOURCE_LABELS[resource]})`,
      nextDryStreak: 0,
      nextLastWasEvent: false
    };
  }

  // Paliwo jest deficytowe: nawet większe znalezisko to resztka na dnie kanistra
  const [minB, maxB] = resource === 'fuel' ? FUEL_EVENT_BUDGET : table.budget;
  const budget = minB + Math.floor(rnd() * (maxB - minB + 1));

  return {
    outcome: 'event',
    propKind: kind,
    propId: String(propId || ''),
    resource,
    budget,
    event: SEARCH_EVENTS[place],
    nextDryStreak: 0,
    nextLastWasEvent: true
  };
}

/**
 * Aplikuje wybór roli z mikro-eventu (`child` / `father` / `mother`) do obiektu rodziny i zwraca wynik.
 * Nie rani ani nie wywołuje natychmiastowej choroby — kara to wyłącznie czas, ciepło lub zmęczenie.
 */
export function applySearchOption(option, budget, resource, family) {
  const safeResource = RESOURCE_META[resource] ? resource : 'parts';
  const base = Math.max(1, Math.round((Number(budget) || 1) * (option?.reward ?? 0.5)));
  const amount = base + (option?.bonus ?? 0);
  const appliedPenalty = { note: '', warmth: 0, timeMin: option?.timeMin ?? 10 };

  if (option?.role === 'child' && family?.child && option.risk) {
    const risky =
      (Number.isFinite(family.child.warmth) && family.child.warmth < option.risk.coldBelow) ||
      (Number.isFinite(family.child.fatigue) && family.child.fatigue > option.risk.fatigueAbove);
    if (risky) {
      appliedPenalty.note = addStrain(family.child, 'child', option.risk.fatigue, resource);
      if (Number.isFinite(family.child.warmth)) {
        family.child.warmth = Math.max(0, family.child.warmth + option.risk.warmth);
      }
      appliedPenalty.warmth = option.risk.warmth;
    }
  } else if (option?.role === 'father' && family?.father && option.risk) {
    let deltaF = option.risk.baseFatigue ?? 6;
    if (Number.isFinite(family.father.fatigue) && family.father.fatigue > option.risk.fatigueAbove) {
      deltaF += option.risk.extraFatigue ?? 6;
    }
    appliedPenalty.note = addStrain(family.father, 'father', deltaF, resource);
  }

  return {
    resource: safeResource,
    amount,
    role: option?.role || 'mother',
    penalty: appliedPenalty,
    flavor: `${option?.result ?? ''} (+${amount} ${RESOURCE_LABELS[safeResource]})`.trim()
  };
}
