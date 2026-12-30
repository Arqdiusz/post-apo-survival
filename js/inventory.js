// inventory.js — prosty model ekwipunku ogólnych zasobów rodziny (Jedzenie, Woda, Leki)
// oraz deterministyczny generator znalezisk z krótkimi opisami w klimacie lat 90.
// Separacja warstw: wyłącznie State + Logic (brak zależności od DOM / Canvas).

export const RESOURCE_TYPES = Object.freeze(['food', 'water', 'meds']);

export const RESOURCE_LABELS = Object.freeze({
  food: 'Jedzenie',
  water: 'Woda',
  meds: 'Leki'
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

/** Wybiera deterministycznie jeden element z tablicy. */
function pick(list, rnd) {
  return list[Math.floor(rnd() * list.length)];
}

/** Tworzy początkowy, skromny zapas rodziny w drodze. */
export function createInventory() {
  return {
    food: 2,
    water: 2,
    meds: 1
  };
}

/**
 * Dodaje zasób do ogólnej puli ekwipunku (`food`, `water` lub `meds`).
 * Zwraca zaktualizowaną ilość danego zasobu (lub 0 dla nieprawidłowego typu).
 */
export function addResource(inventory, type, amount) {
  if (!inventory || typeof inventory !== 'object') return 0;
  if (!(type in RESOURCE_LABELS)) return 0;
  const delta = Math.floor(Number(amount) || 0);
  if (delta <= 0) return inventory[type] || 0;
  inventory[type] = (inventory[type] || 0) + delta;
  return inventory[type];
}

/** Formatuje zwięzły pasek stanu zasobów do dyskretnego HUD-u. */
export function formatInventorySummary(inventory) {
  const food = inventory && Number.isFinite(inventory.food) ? inventory.food : 0;
  const water = inventory && Number.isFinite(inventory.water) ? inventory.water : 0;
  const meds = inventory && Number.isFinite(inventory.meds) ? inventory.meds : 0;
  return `JEDZ ${food} · WODA ${water} · LEKI ${meds}`;
}

// Krótkie, klimatyczne opisy znalezisk w realiach polskiego domu z lat 90. (bez patosu).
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
      'puszka pasztetu pod ceratą'
    ],
    child_toy_chest: [
      'schowane herbatniki między klockami',
      'mała puszka brzoskwiń na dnie skrzyni'
    ],
    salon_wall_unit: [
      'puszka szprotek za starymi szklankami',
      'paczka sucharów w głębi barku'
    ],
    default: [
      'puszka konserw z zeszłej zimy',
      'zapakowane suchary i słoik dżemu',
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
      'dwie szklane butelki z wodą'
    ],
    kitchen_fridge: [
      'butelka niegazowanej na drzwiach lodówki',
      'nienaruszona woda na dolnej półce'
    ],
    bath_sink: [
      'butelka przegotowanej wody w szafce',
      'mała butelka wody za proszkiem do prania'
    ],
    bath_tub: [
      'zakręcony baniak z czystą wodą obok wanny',
      'butelka wody zostawiona w rogu'
    ],
    default: [
      'zakurzona butelka wody',
      'nienaruszona butelka niegazowanej',
      'mała manierka z czystą wodą'
    ]
  },
  meds: {
    bath_sink: [
      'bandaże i stare tabletki przeciwbólowe',
      'woda utleniona i rolka plastra'
    ],
    bath_shelf: [
      'zwinięte bandaże między ręcznikami',
      'stara apteczka z gazą i jodyną'
    ],
    bath_tub: [
      'pudełko plastrów i woda utleniona',
      'opakowanie tabletek w metalowej puszce'
    ],
    master_nightstand: [
      'listek tabletek przeciwbólowych w szufladzie',
      'mały bandaż i krople w szafce nocnej'
    ],
    master_dresser: [
      'zapasowe bandaże między pościelą',
      'pudełko gazy i stara maść'
    ],
    salon_wall_unit: [
      'domowa apteczka w górnej szufladzie',
      'rolka bandaża i paracetamol'
    ],
    default: [
      'bandaże i stare tabletki',
      'rolka gazy i woda utleniona',
      'napoczęta apteczka z plastrami'
    ]
  }
};

// Opisy pustych mebli (realistyczny klimat porzuconego domu z lat 90.)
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
    'ktoś wyczyścił lodówkę dawno temu.'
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
    'stare płaszcze i zapach naftaliny.',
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
    'wyblakłe obrusy i stare pocztówki.',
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
    'pusto — ktoś już tu zaglądał.'
  ]
};

// Profil prawdopodobieństw lootu według pokoju (realistyczny, bez przesady)
const ROOM_LOOT_PROFILE = {
  kitchen: {
    findChance: 0.56,
    weights: [
      { type: 'food', weight: 0.55 },
      { type: 'water', weight: 0.45 }
    ],
    doubleChance: 0.24
  },
  bathroom: {
    findChance: 0.50,
    weights: [
      { type: 'meds', weight: 0.72 },
      { type: 'water', weight: 0.28 }
    ],
    doubleChance: 0.0
  },
  salon: {
    findChance: 0.40,
    weights: [
      { type: 'food', weight: 0.45 },
      { type: 'meds', weight: 0.30 },
      { type: 'water', weight: 0.25 }
    ],
    doubleChance: 0.12
  },
  master_bedroom: {
    findChance: 0.38,
    weights: [
      { type: 'meds', weight: 0.42 },
      { type: 'water', weight: 0.30 },
      { type: 'food', weight: 0.28 }
    ],
    doubleChance: 0.0
  },
  child_room: {
    findChance: 0.36,
    weights: [
      { type: 'food', weight: 0.55 },
      { type: 'water', weight: 0.35 },
      { type: 'meds', weight: 0.10 }
    ],
    doubleChance: 0.0
  }
};

/**
 * Deterministycznie losuje zawartość przeszukiwalnego mebla na podstawie pokoju,
 * identyfikatora mebla i 32-bitowego seeda.
 * Zwraca `{ empty: boolean, resource?: 'food'|'water'|'meds', amount?: number, flavor: string }`.
 */
export function rollFurnitureLoot(roomId, furnitureId, seed) {
  const rnd = mulberry32(seed);
  const profile = ROOM_LOOT_PROFILE[roomId] || {
    findChance: 0.35,
    weights: [
      { type: 'food', weight: 0.40 },
      { type: 'water', weight: 0.35 },
      { type: 'meds', weight: 0.25 }
    ],
    doubleChance: 0.0
  };

  if (rnd() >= profile.findChance) {
    const emptyPool = EMPTY_FLAVORS[furnitureId] || EMPTY_FLAVORS.default;
    return {
      empty: true,
      flavor: pick(emptyPool, rnd)
    };
  }

  // Wybór rodzaju zasobu z wag pokoju
  const roll = rnd();
  let acc = 0;
  let resource = profile.weights[0].type;
  for (let i = 0; i < profile.weights.length; i++) {
    acc += profile.weights[i].weight;
    if (roll <= acc) {
      resource = profile.weights[i].type;
      break;
    }
  }

  const amount = rnd() < profile.doubleChance ? 2 : 1;
  const resPool = FOUND_FLAVORS[resource] || FOUND_FLAVORS.food;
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
