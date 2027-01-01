// interiorPlan.js — generator układu pomieszczeń (W2.4b). Czyste dane, bez Canvas i DOM.
// Ten sam seed i ten sam kształt domu zawsze dają ten sam plan. Rysowaniem i kolizjami zajmuje się interiors.js.
//
// Kolejność: podział na pokoje -> role pokoi -> drzwi -> okna -> meble.
// Generator tworzy kilka propozycji i bierze najlepszą: sypialnie i łazienka nieprzejściowe, komplet podstawowych mebli.

import { SHOP_RISE } from './shopFurniture.js';
import { ENAMEL_KINDS, FURNITURE_FINISHES, FURNITURE_STYLES } from './furniture.js';

const WALL = 4;
const FACE = 4;            // niski front ściany działowej na północy pokoju
const DOOR = 20;
const ENTRY_W = 24;
const MIN_W = 52;
const MIN_H = 48;
const PROPOSALS = 24;

/** Skala przejścia z rzutu domu na mapie na wnętrze. */
const SCALE_X = 5.1;
const SCALE_Y = 6.7;

/** `loot` wskazuje tabelę łupów mebla, a `pass` mówi, jak źle jest przechodzić przez ten pokój. */
const ROLES = {
  attic:          { name: 'Poddasze',           floor: 'wood',     wall: 'attic',   pass: 1 },
  cellar:         { name: 'Piwnica',            floor: 'concrete', wall: 'stone',   pass: 1 },
  shop:           { name: 'Sklep',              floor: 'linoleum', wall: 'kitchen', pass: 1 },
  storeroom:      { name: 'Zaplecze',           floor: 'wood',     wall: 'plaster', pass: 6 },
  hall:           { name: 'Hall',               floor: 'wood',     wall: 'plaster', pass: 0 },
  salon:          { name: 'Salon',              floor: 'wood',     wall: 'plaster', pass: 1 },
  cabin:          { name: 'Izba',               floor: 'wood',     wall: 'plaster', pass: 1 },
  kitchen:        { name: 'Kuchnia',            floor: 'linoleum', wall: 'kitchen', pass: 2 },
  study:          { name: 'Gabinet',            floor: 'wood',     wall: 'plaster', pass: 5 },
  pantry:         { name: 'Spiżarnia',          floor: 'linoleum', wall: 'kitchen', pass: 6 },
  child_room:     { name: 'Pokój dziecka',      floor: 'wood',     wall: 'plaster', pass: 9 },
  master_bedroom: { name: 'Sypialnia rodziców', floor: 'wood',     wall: 'plaster', pass: 9 },
  bathroom:       { name: 'Łazienka',           floor: 'tile',     wall: 'bath',    pass: 20 }
};

// [klucz, rodzaj rysunku, nazwa, szer., głęb., front, do przeszukania, miejsce]
// Miejsce: N = pod północną ścianą, S = przy południowej, E = przy bocznej, C = na środku.
// Przy C można podać dalej punkt, do którego mebel ciągnie: ułamek szerokości (licząc od zaplecza) i głębokości pokoju.
const FURNITURE = {
  attic: [
    ['attic_trunk', 'trunk', 'Stary kufer', 24, 13, 6, true, 'N'],
    ['attic_boxes', 'crate', 'Pudła', 18, 14, 7, true, 'N'],
    ['attic_wardrobe', 'wardrobe', 'Zapomniana szafa', 32, 16, 7, true, 'N'],
    ['attic_covered', 'covered', 'Mebel pod prześcieradłem', 28, 17, 6, true, 'S'],
    ['attic_armchair', 'armchair', 'Fotel', 15, 15, 5, false, 'E']
  ],
  cellar: [
    ['cellar_jars', 'bookshelf', 'Półka ze słoikami', 26, 14, 6, true, 'N'],
    ['cellar_bench', 'workbench', 'Warsztat', 34, 15, 7, true, 'N'],
    ['cellar_boiler', 'boiler', 'Stary piec', 17, 18, 7, false, 'N'],
    ['cellar_crates', 'crate', 'Skrzynie', 18, 14, 7, true, 'S'],
    ['cellar_barrel', 'barrel', 'Beczka', 12, 13, 6, true, 'E']
  ],
  shop: [
    ['shop_cooler', 'shop_cooler', 'Lodówka na napoje', 20, 14, 7, true, 'N'],
    ['shop_rack', 'shop_rack', 'Regał', 44, 14, 7, true, 'N'],
    ['shop_rack_2', 'shop_rack', 'Regał', 38, 14, 7, true, 'N'],
    ['shop_counter', 'shop_counter', 'Lada', 56, 25, 13, true, 'C', 0, 0.3],
    ['shop_gondola', 'shop_gondola', 'Półka z towarem', 58, 26, 19, true, 'C', 1, 0.25],
    ['shop_gondola_2', 'shop_gondola', 'Półka z towarem', 58, 26, 19, true, 'C', 1, 1],
    ['shop_fallen', 'shop_fallen', 'Przewrócona półka', 54, 14, 4, false, 'C', 0.35, 1],
    ['shop_cart', 'shop_cart', 'Wózek', 20, 16, 8, false, 'E']
  ],
  storeroom: [
    ['store_boxes', 'shop_crates', 'Skrzynki', 20, 15, 7, true, 'N'],
    ['store_rack', 'shop_rack', 'Regał magazynowy', 34, 14, 7, true, 'N'],
    ['store_crates', 'crate', 'Karton', 20, 14, 7, true, 'S'],
    ['store_stack', 'shop_crates', 'Skrzynki', 20, 15, 7, false, 'E'],
    ['store_table', 'workbench', 'Stół', 30, 15, 7, true, 'S'],
    ['store_barrel', 'barrel', 'Beczka', 12, 13, 6, false, 'E']
  ],
  hall: [
    ['hall_dresser', 'dresser', 'Komoda', 28, 15, 7, true, 'N']
  ],
  salon: [
    ['salon_wall_unit', 'wall_unit', 'Meblościanka', 48, 15, 7, true, 'N'],
    ['salon_tv_crt', 'tv_crt', 'Telewizor CRT', 18, 14, 7, false, 'N'],
    ['salon_sofa', 'sofa', 'Sofa', 38, 16, 6, true, 'S'],
    ['salon_table', 'coffee_table', 'Ława', 24, 13, 4, false, 'C'],
    ['salon_armchair', 'armchair', 'Fotel', 15, 15, 5, false, 'E']
  ],
  cabin: [
    ['kitchen_stove', 'stove', 'Kuchenka', 18, 15, 6, true, 'N'],
    ['kitchen_cupboard', 'cupboard', 'Kredens', 26, 15, 7, true, 'N'],
    ['kitchen_sink', 'sink', 'Zlew', 18, 14, 5, true, 'N'],
    ['kitchen_table', 'oilcloth_table', 'Stół z ceratą', 30, 20, 6, true, 'C'],
    ['salon_sofa', 'sofa', 'Sofa', 38, 16, 6, true, 'S'],
    ['salon_armchair', 'armchair', 'Fotel', 15, 15, 5, false, 'E']
  ],
  kitchen: [
    ['kitchen_fridge', 'fridge', 'Lodówka', 14, 16, 7, true, 'N'],
    ['kitchen_stove', 'stove', 'Kuchenka', 18, 15, 6, true, 'N'],
    ['kitchen_sink', 'sink', 'Zlew', 18, 14, 5, true, 'N'],
    ['kitchen_cupboard', 'cupboard', 'Kredens', 26, 15, 7, true, 'N'],
    ['kitchen_table', 'oilcloth_table', 'Stół z ceratą', 30, 20, 6, true, 'C']
  ],
  study: [
    ['study_desk', 'desk', 'Biurko', 26, 15, 6, true, 'N'],
    ['study_shelf', 'bookshelf', 'Regał z książkami', 22, 14, 6, true, 'N'],
    ['study_dresser', 'dresser', 'Komoda', 28, 15, 7, true, 'S'],
    ['study_armchair', 'armchair', 'Fotel', 15, 15, 5, false, 'E']
  ],
  pantry: [
    ['pantry_shelf', 'bookshelf', 'Regał na zapasy', 22, 14, 6, true, 'N'],
    ['pantry_cupboard', 'cupboard', 'Szafka gospodarcza', 26, 15, 7, true, 'N'],
    ['pantry_chest', 'toy_chest', 'Skrzynia', 20, 13, 6, true, 'S']
  ],
  child_room: [
    ['child_bed', 'child_bed', 'Łóżko dziecka', 20, 32, 6, true, 'N'],
    ['child_desk', 'desk', 'Biurko', 26, 15, 6, true, 'N'],
    ['child_shelf', 'bookshelf', 'Półka', 22, 14, 6, true, 'N'],
    ['child_toy_chest', 'toy_chest', 'Skrzynia z zabawkami', 20, 13, 6, true, 'S']
  ],
  master_bedroom: [
    ['master_bed', 'double_bed', 'Łóżko małżeńskie', 28, 34, 7, true, 'N'],
    ['master_nightstand', 'nightstand', 'Stolik nocny', 13, 13, 5, true, 'N'],
    ['master_wardrobe', 'wardrobe', 'Szafa', 32, 16, 7, true, 'N'],
    ['master_dresser', 'dresser', 'Komoda', 28, 15, 7, true, 'S']
  ],
  bathroom: [
    ['bath_tub', 'bathtub', 'Wanna', 15, 28, 6, true, 'N'],
    ['bath_sink', 'bath_sink', 'Umywalka', 13, 11, 5, true, 'N'],
    ['bath_toilet', 'toilet', 'Toaleta', 12, 13, 5, false, 'N'],
    ['bath_shelf', 'towel_shelf', 'Półka', 11, 14, 5, true, 'E']
  ]
};

/** Bez tych mebli pokój traci sens (np. sypialnia bez łóżka). */
const ESSENTIAL = {
  shop: ['shop_counter', 'shop_gondola', 'shop_rack'],
  cabin: ['kitchen_stove'],
  kitchen: ['kitchen_stove', 'kitchen_cupboard'],
  salon: ['salon_sofa'],
  master_bedroom: ['master_bed'],
  child_room: ['child_bed'],
  bathroom: ['bath_tub', 'bath_toilet'],
  pantry: ['pantry_shelf']
};
const FURNISH_TRIES = 8;

/** Ustawienia sali w sklepiku: [lada, półka, druga półka] jako punkty [szerokość od zaplecza, głębokość]. */
const SHOP_LAYOUTS = [
  [[0, 0.3], [1, 0.25], [1, 1]],
  [[0, 0.2], [0.35, 1], [1, 1]],
  [[0, 0.75], [1, 0.15], [1, 0.8]],
  [[0.1, 0.35], [1, 0.3], [0, 1]]
];

/** O ile piksel mebel może być węższy lub szerszy od podstawowego wymiaru. */
const WIDTH_RANGE = { wall_unit: [-10, 4], sofa: [-8, 2], wardrobe: [-8, 2], dresser: [-6, 2], cupboard: [-4, 6], bookshelf: [-4, 6], oilcloth_table: [-6, 2], coffee_table: [-4, 2] };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const overlaps = (a, b, gap = 0) =>
  a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;

/** Wymiary wnętrza, drzwi i okna frontowe wynikające z bryły domu na mapie. */
export function getInteriorShape(building) {
  if (!building || !building.w || !building.d) return { w: 296, h: 188, doorX: 136, annexCut: null, southWindows: [44, 230] };
  const annex = building.annex || null;
  const isShop = building.use === 'shop';
  const leftW = building.w / 2 + (annex && annex.side === 'left' ? annex.w : 0);
  const totalW = building.w + (annex ? annex.w : 0);
  const w = clamp(Math.round((totalW * SCALE_X) / 4) * 4, 176, 340);
  const h = clamp(Math.round((building.d * SCALE_Y) / 4) * 4, 140, 204);
  const scale = w / totalW;
  const toX = (offsetX) => Math.round((leftW + offsetX) * scale);
  const doorX = clamp(toX(building.door ? building.door.offsetX : 0) - ENTRY_W / 2, 24, w - ENTRY_W - 24);
  let annexCut = null;
  if (annex) annexCut = annex.side === 'left' ? Math.max(WALL + MIN_W, toX(-building.w / 2)) : Math.min(w - WALL * 2 - MIN_W, toX(building.w / 2));
  const southWindows = (building.windows || [])
    .map((win) => toX(win.offsetX) - 11)
    .filter((x) => x > 6 && x + 22 < w - 6 && (x + 26 < doorX || x > doorX + ENTRY_W + 4));
  return { w, h, doorX, annexCut, southWindows, isShop };
}

/** Kształt pozostałych kondygnacji: 1 = piętro, 2 = poddasze, -1 = piwnica. `anchorX` to oś zejścia z parteru. */
export function getLevelShape(ground, level, anchorX) {
  const base = { annexCut: null, southWindows: [], level };
  if (level === 1) {
    const w = clamp(ground.w - (ground.annexCut ? 60 : 0), 176, 340);
    return { ...base, w, h: ground.h, doorX: clamp(anchorX, 24, w - ENTRY_W - 24), southWindows: ground.southWindows.filter((x) => x + 26 < w) };
  }
  const w = clamp(Math.round((ground.w * (level === 2 ? 0.72 : 0.62)) / 4) * 4, 136, 232);
  return { ...base, w, h: level === 2 ? 116 : 112, doorX: clamp(anchorX - Math.round((ground.w - w) / 2), 24, w - ENTRY_W - 24) };
}

/** Dzieli ściany na odcinki z przerwami na drzwi. */
export function cutWallsByDoors(walls, doors) {
  const out = [];
  for (const wall of walls) {
    const vertical = wall.vertical;
    const start = vertical ? wall.y : wall.x;
    const end = start + (vertical ? wall.h : wall.w);
    const gaps = doors
      .filter((d) => (d.orientation === 'vertical') === vertical && (vertical ? d.x === wall.x && d.y >= start && d.y < end : d.y === wall.y && d.x >= start && d.x < end))
      .map((d) => (vertical ? [d.y, d.y + d.h] : [d.x, d.x + d.w]))
      .sort((a, b) => a[0] - b[0]);
    let from = start;
    for (const [a, b] of [...gaps, [end, end]]) {
      if (a > from) out.push(vertical ? { x: wall.x, y: from, w: WALL, h: a - from, vertical } : { x: from, y: wall.y, w: a - from, h: WALL, vertical });
      from = b;
    }
  }
  return out;
}

function splitVertical(room, x, walls) {
  walls.push({ x, y: room.y, w: WALL, h: room.h, vertical: true });
  return [
    { x: room.x, y: room.y, w: x - room.x, h: room.h },
    { x: x + WALL, y: room.y, w: room.x + room.w - x - WALL, h: room.h }
  ];
}

function splitHorizontal(room, y, walls) {
  walls.push({ x: room.x, y, w: room.w, h: WALL, vertical: false });
  return [
    { x: room.x, y: room.y, w: room.w, h: y - room.y },
    { x: room.x, y: y + WALL, w: room.w, h: room.y + room.h - y - WALL }
  ];
}

/** Dzieli jeden pokój na dwa albo zwraca `null`, gdy byłyby za małe lub ściana trafiłaby w drzwi wejściowe. */
function trySplit(room, rnd, shape, walls) {
  const canV = room.w >= MIN_W * 2 + WALL;
  const canH = room.h >= MIN_H * 2 + WALL;
  if (!canV && !canH) return null;
  const ratio = room.w / room.h;
  const vertical = canV && (!canH || (ratio > 1.35 ? rnd() < 0.85 : ratio < 0.8 ? rnd() < 0.1 : rnd() < 0.5));
  const share = 0.34 + rnd() * 0.32;
  if (!vertical) return splitHorizontal(room, clamp(Math.round(room.y + room.h * share), room.y + MIN_H, room.y + room.h - MIN_H - WALL), walls);

  let x = clamp(Math.round(room.x + room.w * share), room.x + MIN_W, room.x + room.w - MIN_W - WALL);
  const touchesEntry = room.y + room.h >= shape.h - WALL && room.x <= shape.doorX && room.x + room.w >= shape.doorX + ENTRY_W;
  if (touchesEntry && x > shape.doorX - 14 && x < shape.doorX + ENTRY_W + 10) {
    const left = shape.doorX - 14;
    const right = shape.doorX + ENTRY_W + 10;
    const fits = [left, right].filter((v) => v >= room.x + MIN_W && v <= room.x + room.w - MIN_W - WALL);
    if (!fits.length) return null;
    x = fits[Math.floor(rnd() * fits.length)];
  }
  return splitVertical(room, x, walls);
}

/**
 * Układy parteru i piętra. Każdy dzieli dom na strefę dzienną i nocną, a role pokoi zna od początku.
 * Wejście jest po lewej stronie: dom z drzwiami po prawej powstaje jako lustrzane odbicie.
 * Układ zwraca `null`, gdy nie mieści się w bryle.
 */
const HALL_W = 34;         // tu mieszczą się też schody
const STAIRS_END = 52;     // koniec korytarza bez drzwi, na schody
const STRIP_H = 36;        // korytarz w poprzek domu
const BATH_W = [54, 60];
const BATH_H = [50, 56];
const SIDE_W = 72;         // najwęższa kolumna pokoi obok korytarza
const PANTRY_W = 36;
const SMALL_W = 228;       // chatka

const between = (rnd, [lo, hi]) => lo + Math.floor(rnd() * (hi - lo + 1));
const give = (room, role) => Object.assign(room, { role });

/** Pokoje prywatne parteru, od najważniejszego. Przy otwartym piętrze sypialnie są na górze. */
function getBedrooms(shape, rnd) {
  if (shape.bedroomsUpstairs) return ['study', 'child_room', 'pantry'];
  return ['master_bedroom', 'child_room', rnd() < 0.5 ? 'study' : 'child_room'];
}

/** Łazienka przy korytarzu, a za nią spiżarnia z wejściem z kuchni. Zwraca pas pokoi. */
function splitWetStrip(strip, hallOnLeft, outerRole, rnd, walls) {
  const bathW = between(rnd, BATH_W);
  if (strip.w < bathW + WALL + (outerRole === 'study' ? 56 : PANTRY_W)) return [give(strip, 'bathroom')];
  const x = hallOnLeft ? strip.x + bathW : strip.x + strip.w - bathW - WALL;
  const [left, right] = splitVertical(strip, x, walls);
  return hallOnLeft ? [give(left, 'bathroom'), give(right, outerRole)] : [give(left, outerRole), give(right, 'bathroom')];
}

/** Korytarz od drzwi w głąb domu, pokoje po obu stronach. */
function planCentralHall(shape, house, rnd, walls) {
  const upstairs = shape.level === 1;
  const hallW = HALL_W + Math.floor(rnd() * 4) * 2;
  const lo = Math.max(house.x + SIDE_W + WALL, shape.doorX + ENTRY_W + 3 - hallW);
  const hi = Math.min(house.x + house.w - SIDE_W - WALL - hallW, shape.doorX - 3);
  // Na piętrze korytarz tylko zbliża się do schodów z parteru
  if (lo > hi && !upstairs) return null;
  const hx = lo > hi ? clamp(shape.doorX, house.x + SIDE_W + WALL, house.x + house.w - SIDE_W - WALL - hallW) : between(rnd, [lo, hi]);
  const [left, rest] = splitVertical(house, hx - WALL, walls);
  const [hall, right] = splitVertical(rest, hx + hallW, walls);
  give(hall, 'hall');

  // Salon dostaje szerszą stronę domu
  const wetRight = left.w === right.w ? rnd() < 0.5 : left.w > right.w;
  const [dry, wet] = wetRight ? [left, right] : [right, left];
  const rooms = [hall];
  const bedrooms = getBedrooms(shape, rnd);
  const shareTop = 0.38 + rnd() * 0.12;
  const [top, bottom] = splitHorizontal(dry, Math.round(dry.y + dry.h * shareTop), walls);
  const salonNorth = !upstairs && rnd() < 0.25;
  const [big, small] = salonNorth ? [bottom, top] : [top, bottom];
  if (upstairs) rooms.push(give(top, 'master_bedroom'), give(bottom, rnd() < 0.7 ? 'child_room' : 'study'));
  // Gdy kuchnia wyszłaby większa od salonu, pokoje zamieniają się stronami
  const swapped = !upstairs && rnd() < 0.4;
  if (!upstairs) rooms.push(give(big, bedrooms[0]), give(small, swapped ? 'kitchen' : 'salon'));

  const main = upstairs ? 'child_room' : swapped ? 'salon' : 'kitchen';
  const bathH = between(rnd, BATH_H);
  // Północny koniec korytarza zostaje wolny na schody
  const wetNorth = !upstairs && !shape.bedroomsUpstairs && rnd() < 0.6;
  const [north, south] = splitHorizontal(wet, wetNorth ? wet.y + bathH : wet.y + wet.h - bathH - WALL, walls);
  const [strip, room] = wetNorth ? [north, south] : [south, north];
  rooms.push(give(room, main));
  // Na piętrze nie ma kuchni, więc za łazienką nie byłoby jak wejść do spiżarni
  if (upstairs) rooms.push(give(strip, strip.w <= 76 ? 'bathroom' : 'study'));
  else rooms.push(...splitWetStrip(strip, wetRight, swapped ? 'study' : 'pantry', rnd, walls));
  return { rooms, hall };
}

/** Szeroka sień z łazienką na końcu, po jednej stronie pokoje dzienne, po drugiej sypialnie. */
function planHallWithBath(shape, house, rnd, walls) {
  const hallW = between(rnd, [54, 58]);
  const lo = Math.max(house.x + SIDE_W + WALL, shape.doorX + ENTRY_W + 3 - hallW);
  const hi = Math.min(house.x + house.w - SIDE_W - WALL - hallW, shape.doorX - 3);
  if (lo > hi) return null;
  const hx = between(rnd, [lo, hi]);
  const [left, rest] = splitVertical(house, hx - WALL, walls);
  const [middle, right] = splitVertical(rest, hx + hallW, walls);
  const [bath, hall] = splitHorizontal(middle, middle.y + BATH_H[0], walls);
  // Pokoje północne sięgają poniżej łazienki, żeby mieć drzwi na korytarz
  const reach = bath.h + WALL + DOOR + 16;
  const day = left.w === right.w ? rnd() < 0.5 : left.w > right.w;
  const [dayside, night] = day ? [left, right] : [right, left];
  const salonH = Math.max(reach, Math.round(dayside.h * (0.54 + rnd() * 0.06)));
  const nightH = Math.max(reach, Math.round(night.h * (0.46 + rnd() * 0.06)));
  if (dayside.h - salonH - WALL < MIN_H || night.h - nightH - WALL < MIN_H) return null;
  const [salon, kitchen] = splitHorizontal(dayside, dayside.y + salonH, walls);
  const [north, south] = splitHorizontal(night, night.y + nightH, walls);
  const bedrooms = getBedrooms(shape, rnd);
  const order = rnd() < 0.5 ? [north, south] : [south, north];
  const rooms = [give(hall, 'hall'), give(bath, 'bathroom'), give(salon, 'salon'), give(kitchen, 'kitchen'), give(order[0], bedrooms[0]), give(order[1], bedrooms[1])];
  return { rooms, hall };
}

/** Dzienna połowa z wejściem do salonu, a za nią krótki korytarz do sypialni i łazienki. */
function planRanch(shape, house, rnd, walls) {
  const rooms = [];
  let main = house;
  let annex = null;
  if (shape.annexCut && shape.annexCut < house.x + house.w / 2) [annex, main] = splitVertical(house, shape.annexCut, walls);
  const needed = shape.doorX + ENTRY_W + 8 - main.x;
  const dayMin = Math.max(needed, 84, Math.round(main.w * 0.36));
  const dayMax = Math.min(Math.round(main.w * 0.5), main.w - WALL - BATH_W[1] - WALL - 56);
  if (dayMin > dayMax || shape.doorX < main.x + 4) return null;
  const [day, night] = splitVertical(main, main.x + between(rnd, [dayMin, dayMax]), walls);

  const spare = night.h - STRIP_H - WALL * 2;
  const northH = clamp(Math.round(spare * (0.47 + rnd() * 0.1)), BATH_H[0], Math.max(BATH_H[0], spare - MIN_H));
  const [north, lower] = splitHorizontal(night, night.y + northH, walls);
  const [hall, south] = splitHorizontal(lower, lower.y + STRIP_H, walls);
  if (south.h < MIN_H) return null;
  give(hall, 'hall');
  rooms.push(hall);

  const bedrooms = getBedrooms(shape, rnd);
  const splitSouth = () => {
    if (south.w < 148) return rooms.push(give(south, bedrooms[1]));
    const [a, b] = splitVertical(south, south.x + Math.round(south.w * (0.44 + rnd() * 0.12)), walls);
    return rooms.push(give(a, bedrooms[1]), give(b, bedrooms[2]));
  };

  const open = day.w * day.h < house.w * house.h * 0.34 && night.w >= 210;
  if (open) {
    // Salon na przestrzał, kuchnia za ścianą
    rooms.push(give(day, 'salon'));
    const kitchenW = Math.round(between(rnd, [74, 90]));
    const [kitchen, rest] = splitVertical(north, north.x + kitchenW, walls);
    const [bath, bedroom] = splitVertical(rest, rest.x + between(rnd, BATH_W), walls);
    if (bedroom.w < 60) return null;
    rooms.push(give(kitchen, 'kitchen'), give(bath, 'bathroom'), give(bedroom, bedrooms[0]));
  } else {
    // Korytarz musi mieć wspólną ścianę z salonem
    const kitchenH = Math.min(northH + 2, Math.round(day.h * (0.36 + rnd() * 0.08)));
    const [kitchen, salon] = splitHorizontal(day, day.y + Math.max(MIN_H, kitchenH), walls);
    rooms.push(give(kitchen, 'kitchen'), give(salon, 'salon'));
    const [bath, bedroom] = splitVertical(north, north.x + between(rnd, BATH_W), walls);
    if (bedroom.w < 56) return null;
    rooms.push(give(bath, 'bathroom'), give(bedroom, bedrooms[0]));
    if (annex) {
      const [pantry, study] = splitHorizontal(annex, clamp(kitchen.y + kitchen.h - Math.floor(rnd() * 12), annex.y + MIN_H, annex.y + annex.h - MIN_H - WALL), walls);
      rooms.push(give(pantry, 'pantry'), give(study, 'study'));
      if (shape.bedroomsUpstairs) rooms.find((r) => r !== study && r.role === 'study').role = 'child_room';
      annex = null;
    }
  }
  if (annex) return null;
  splitSouth();
  return { rooms, hall };
}

/** Chatka: jedna izba, obok sypialnia i czasem spiżarnia. Wychodek stał na dworze. */
function planCabin(shape, house, rnd, walls) {
  const annexRight = shape.annexCut && shape.annexCut > house.x + house.w / 2;
  const across = !annexRight && rnd() < 0.45;
  let izba;
  let side;
  if (across) {
    [side, izba] = splitHorizontal(house, house.y + between(rnd, [MIN_H + 4, Math.round(house.h * 0.42)]), walls);
  } else {
    const min = Math.max(shape.doorX + ENTRY_W + 8, house.x + Math.round(house.w * 0.56));
    const max = house.x + house.w - WALL - 58;
    if (min > max && !annexRight) return null;
    [izba, side] = splitVertical(house, annexRight ? shape.annexCut : between(rnd, [min, max]), walls);
  }
  const rooms = [give(izba, 'cabin')];
  const second = rnd() < 0.7 ? 'pantry' : 'child_room';
  const bedFirst = rnd() < 0.5;
  const bedroom = shape.bedroomsUpstairs ? 'study' : 'master_bedroom';
  if (across ? side.w >= 130 : side.h >= 62 + WALL + MIN_H) {
    const size = second === 'pantry' ? between(rnd, [PANTRY_W, 56]) : Math.round((across ? side.w : side.h) * 0.45);
    const total = across ? side.w : side.h;
    const cut = bedFirst ? total - size - WALL : size;
    const [a, b] = across ? splitVertical(side, side.x + cut, walls) : splitHorizontal(side, side.y + cut, walls);
    rooms.push(give(bedFirst ? a : b, bedroom), give(bedFirst ? b : a, second));
  } else rooms.push(give(side, bedroom));
  return { rooms, hall: null };
}

/** Sklepik: sala z ladą i półkami, za ścianą zaplecze. */
function planShop(shape, house, rnd, walls) {
  const min = Math.max(shape.doorX + ENTRY_W + 8, house.x + Math.round(house.w * 0.62));
  const max = house.x + house.w - WALL - MIN_W;
  if (min > max) return null;
  const [shop, store] = splitVertical(house, between(rnd, [min, max]), walls);
  return { rooms: [give(shop, 'shop'), give(store, 'storeroom')], hall: null };
}

const mirrorRect = (r, w) => { r.x = w - r.x - r.w; };

/** Które układy pasują do domu, w kolejności wylosowanej dla tego adresu. */
function getLayoutTypes(shape, rnd) {
  if (shape.isShop) return [planShop];
  if (shape.level === 1) return [planCentralHall];
  const mainW = shape.w - (shape.annexCut ? Math.min(shape.annexCut, shape.w - shape.annexCut) : 0);
  if (mainW <= SMALL_W) return [planCabin];
  // Izba jest wyjściem awaryjnym dla bryły, w której korytarz się nie mieści
  const types = [planCentralHall, planRanch, planHallWithBath];
  const order = types.map((t) => [rnd(), t]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  return [...order, planCabin];
}

function layOutHouse(shape, layout, rnd) {
  const centered = Math.abs(shape.doorX + ENTRY_W / 2 - shape.w / 2) < 24;
  const flip = centered ? rnd() < 0.5 : shape.doorX + ENTRY_W / 2 > shape.w / 2;
  const view = flip
    ? { ...shape, doorX: shape.w - shape.doorX - ENTRY_W, annexCut: shape.annexCut ? shape.w - shape.annexCut - WALL : null }
    : shape;
  const walls = [];
  const plan = layout(view, { x: WALL, y: WALL, w: shape.w - WALL * 2, h: shape.h - WALL * 2 }, rnd, walls);
  if (!plan) return null;
  for (const r of plan.rooms) r.isFlipped = flip;
  if (flip) for (const r of [...plan.rooms, ...walls]) mirrorRect(r, shape.w);
  return finishRooms({ ...plan, walls }, shape);
}

/** Wysokości ścian i pokój z wejściem. */
function finishRooms(plan, shape) {
  const holdsDoor = (r) => r.x <= shape.doorX && r.x + r.w >= shape.doorX + ENTRY_W && r.y + r.h >= shape.h - WALL;
  const entry = shape.level === 1 ? plan.hall : plan.rooms.find(holdsDoor);
  if (!entry) return null;
  for (const r of plan.rooms) {
    r.level = shape.level || 0;
    r.isTop = r.y === WALL;
    r.northFaceH = r.isTop ? 0 : FACE;
  }
  return { ...plan, entry };
}

/** Poddasze i piwnica: jedno lub dwa pomieszczenia. */
function divideStorage(shape, rnd) {
  const walls = [];
  let rooms = [{ x: WALL, y: WALL, w: shape.w - WALL * 2, h: shape.h - WALL * 2 }];
  if (shape.w > 150 && rnd() < 0.5) rooms = trySplit(rooms[0], rnd, shape, walls) || rooms;
  for (const r of rooms) r.role = shape.level === 2 ? 'attic' : 'cellar';
  return finishRooms({ rooms, walls, hall: null }, shape);
}

/** Wspólne odcinki ścian, w których zmieszczą się drzwi. */
function findConnections(rooms) {
  const links = [];
  const margin = 5;
  for (let a = 0; a < rooms.length; a++) {
    for (let b = 0; b < rooms.length; b++) {
      const p = rooms[a];
      const q = rooms[b];
      if (p.x + p.w + WALL === q.x) {
        const lo = Math.max(p.y + p.northFaceH, q.y + q.northFaceH) + margin;
        const hi = Math.min(p.y + p.h, q.y + q.h) - margin - DOOR;
        if (hi >= lo) links.push({ a, b, orientation: 'vertical', x: q.x - WALL, lo, hi });
      } else if (p.y + p.h + WALL === q.y) {
        const lo = Math.max(p.x, q.x) + margin;
        const hi = Math.min(p.x + p.w, q.x + q.w) - margin - DOOR;
        if (hi >= lo) links.push({ a, b, orientation: 'horizontal', y: q.y - WALL, lo, hi });
      }
    }
  }
  return links;
}

function nameRooms(rooms) {
  const used = {};
  for (const r of rooms) {
    used[r.role] = (used[r.role] || 0) + 1;
    r.id = used[r.role] > 1 ? `${r.role}_${used[r.role]}` : r.role;
    r.name = ROLES[r.role].name;
    r.floorType = ROLES[r.role].floor;
    r.wallStyle = ROLES[r.role].wall;
  }
}

/** Pary pokoi, między którymi wolno zrobić drzwi. Z korytarza i z izby wchodzi się wszędzie. */
const DOOR_PAIRS = new Set(['kitchen-salon', 'kitchen-pantry', 'salon-study', 'shop-storeroom', 'attic-attic', 'cellar-cellar']);
const canHaveDoor = (a, b) =>
  a === 'hall' || b === 'hall' || a === 'cabin' || b === 'cabin' || DOOR_PAIRS.has([a, b].sort().join('-'));

/** Udział pokoju w domu, w procentach: od, do. Spoza zakresu układ dostaje karę. */
const SHARES = {
  shop: [60, 82], storeroom: [18, 40], hall: [6, 15], salon: [18, 31], cabin: [45, 82], kitchen: [11, 20], pantry: [2, 8], cabin_pantry: [2, 14],
  master_bedroom: [11, 21], child_room: [8, 19], study: [6, 19], bathroom: [4, 10]
};
const BATH_MAX = 12;

/** Łączy pokoje drzwiami. Zwraca `null`, gdy do któregoś nie da się wejść tak, jak w prawdziwym domu. */
function connectRooms(plan, shape, rnd) {
  const { rooms, entry } = plan;
  const links = findConnections(rooms).filter((l) => canHaveDoor(rooms[l.a].role, rooms[l.b].role));
  const reached = new Set([rooms.indexOf(entry)]);
  const chosen = new Set();
  for (const cur of reached) {
    // Spiżarnia woli wejście z kuchni, więc korytarz nie zajmuje go pierwszy
    for (const link of links) {
      const next = link.a === cur ? link.b : link.b === cur ? link.a : -1;
      if (next < 0 || reached.has(next)) continue;
      const fromKitchen = rooms[next].role === 'pantry' && rooms[cur].role === 'hall'
        && links.some((l) => (l.a === next && rooms[l.b].role === 'kitchen') || (l.b === next && rooms[l.a].role === 'kitchen'));
      if (fromKitchen) continue;
      reached.add(next);
      chosen.add(link);
    }
  }
  if (reached.size < rooms.length) return null;
  const isPublic = (i) => ROLES[rooms[i].role].pass <= 2;
  for (const link of links) if (!chosen.has(link) && isPublic(link.a) && isPublic(link.b) && rnd() < 0.4) chosen.add(link);

  const doors = [...chosen].map((link, i) => {
    const bath = rooms[link.a].role === 'bathroom' || rooms[link.b].role === 'bathroom';
    // W małej łazience drzwi są nisko, naprzeciw wolnej podłogi, a nie wanny
    let lo = bath && link.orientation === 'vertical' ? Math.max(link.lo, link.hi - 5) : link.lo;
    const hall = [link.a, link.b].map((r) => rooms[r]).find((r) => r.role === 'hall');
    if (hall && hall.h > hall.w && hall.y + STAIRS_END <= link.hi) lo = Math.max(lo, hall.y + STAIRS_END);
    const at = lo + Math.floor(rnd() * (link.hi - lo + 1));
    const ids = [rooms[link.a].id, rooms[link.b].id];
    return link.orientation === 'vertical'
      ? { id: `D${i + 1}`, orientation: 'vertical', x: link.x, y: at, w: WALL, h: DOOR, rooms: ids }
      : { id: `D${i + 1}`, orientation: 'horizontal', x: at, y: link.y, w: DOOR, h: WALL, rooms: ids };
  });
  return { doors, penalty: shape.level === 2 || shape.level === -1 ? 0 : rateShares(rooms) };
}

/** Kara za pokoje za duże albo za małe. Na parterze największy jest salon (w chatce izba). */
function rateShares(rooms) {
  const total = rooms.reduce((sum, r) => sum + r.w * r.h, 0);
  const share = (r) => (r.w * r.h * 100) / total;
  const small = rooms.some((r) => r.role === 'cabin');
  let penalty = 0;
  for (const r of rooms) {
    const [lo, hi] = SHARES[small && r.role === 'pantry' ? 'cabin_pantry' : r.role];
    penalty += Math.max(0, lo - share(r), share(r) - hi);
    if (r.role === 'bathroom') penalty += share(r) > BATH_MAX ? 100 : Math.max(0, share(r) - hi) * 4;
  }
  const heart = rooms.find((r) => r.role === 'salon' || r.role === 'cabin' || r.role === 'shop');
  if (heart) for (const r of rooms) if (r !== heart && share(r) >= share(heart)) penalty += 20;
  return penalty;
}

function placeWindowsAndDecor(rooms, rnd, ladders) {
  const besideLadder = (item) => !ladders.some((l) => item.x < l.x + l.w + 4 && item.x + item.w > l.x - 4);
  const windows = [];
  const wallDecors = [];
  for (const r of rooms) {
    if (!r.isTop || r.role === 'cellar') continue;
    const bath = r.role === 'bathroom';
    const isTrade = r.role === 'shop' || r.role === 'storeroom';
    const small = bath || r.role === 'attic' || r.w < 70;
    const count = r.w >= 140 ? 2 : 1;
    const slot = r.w / count;
    const taken = [];
    for (let i = 0; i < count; i++) {
      const w = small ? 14 : 32;
      const x = Math.round(r.x + slot * i + 6 + rnd() * (slot - w - 12));
      const win = { x, y: small ? -13 : -14, w, h: small ? 11 : 13, beamLen: small ? 22 : 44, floorY: 4, roomYMax: r.y + r.h - 2, hasCurtains: !small && !isTrade, roomId: r.id };
      windows.push(win);
      taken.push(win);
    }
    if (r.role === 'attic' || isTrade) continue;
    const kind = bath ? 'mirror' : r.role === 'child_room' ? 'poster' : r.wallStyle === 'kitchen' ? 'kitchen_cabinet' : 'picture';
    const [w, h, y] = { mirror: [14, 12, -14], poster: [20, 12, -14], kitchen_cabinet: [22, 11, -15], picture: [18, 12, -14] }[kind];
    const copies = kind === 'kitchen_cabinet' ? 2 : 1;
    for (let i = 0, tries = 0; i < copies && tries < 12; tries++) {
      const item = { kind, x: Math.round(r.x + 5 + rnd() * (r.w - w - 10)), y, w, h, roomId: r.id };
      if (taken.some((t) => overlaps(item, t, 5))) continue;
      wallDecors.push(item);
      taken.push(item);
      i++;
    }
  }
  return { windows: windows.filter(besideLadder), wallDecors: wallDecors.filter(besideLadder) };
}

/** Miejsca, które muszą zostać puste: przejścia przy drzwiach i wejście do domu. */
function getClearZones(doors, shape) {
  const zones = doors.map((d) =>
    d.orientation === 'vertical'
      ? { x: d.x - 13, y: d.y - 1, w: WALL + 26, h: d.h + 2 }
      : { x: d.x - 1, y: d.y - 13, w: d.w + 2, h: WALL + FACE + 26 }
  );
  if (!shape.level) zones.push({ x: shape.doorX - 6, y: shape.h - WALL - 32, w: ENTRY_W + 12, h: 32 });
  return zones;
}

/** Bliżej niż tyle px dwa przejścia myliły się przy klikaniu. */
const LINK_SPACING = 48;

/** Wymiary przejść między kondygnacjami. `flat` = właz w podłodze, po którym da się chodzić. */
const LINK_KINDS = {
  stairs_up:   { w: 28, h: 32, flat: false },
  stairs_down: { w: 28, h: 30, flat: false },
  ladder_up:   { w: 16, h: 13, flat: false },
  hatch_down:  { w: 26, h: 18, flat: true },
  cellar_hatch: { w: 42, h: 24, flat: false }
};

/** Wstawia schody, drabiny i włazy, zanim pokój dostanie meble. Zwraca `false`, gdy któregoś nie da się zmieścić. */
function placeLinks(plan, wanted, zones, shape, rnd) {
  plan.links = [];
  const order = ['hall', 'salon', 'cabin', 'kitchen', 'pantry', 'attic', 'cellar', 'study'];
  for (const link of wanted) {
    const { w, h, flat } = LINK_KINDS[link.kind];
    // Drabina stoi pod wysoką północną ścianą, żeby nie zasłaniać innego pokoju
    const isLadder = link.kind === 'ladder_up';
    const rank = (r) => (order.includes(r.role) ? order.indexOf(r.role) : order.length);
    const rooms = plan.rooms
      .filter((r) => (isLadder ? r.isTop : shape.level ? r === plan.entry : order.includes(r.role)))
      .sort((a, b) => rank(a) - rank(b));
    // Właz do piwnicy najchętniej w kuchni lub spiżarni
    if (link.kind === 'cellar_hatch') rooms.sort((a, b) => (b.wallStyle === 'kitchen') - (a.wallStyle === 'kitchen'));
    // Każde przejście w innym pokoju, o ile się da
    const taken = new Set(plan.links.map((l) => l.roomId));
    rooms.sort((a, b) => taken.has(a.id) - taken.has(b.id));
    let best = null;
    for (const room of rooms) {
      const top = room.y + room.northFaceH;
      const bottom = room.y + room.h;
      const right = room.x + room.w;
      const spots = [];
      for (let x = room.x + 3; x + w <= right - 3; x += 2) spots.push([x, top + 1]);
      if (!isLadder) for (let y = top + 5; y + h + 18 <= bottom; y += 3) spots.push([room.x + 2, y], [right - w - 2, y]);
      const preferX = shape.level ? shape.doorX : room.x + rnd() * (room.w - w);
      for (const [x, y] of spots) {
        const box = { x, y, w, h };
        const front = { x: x - 1, y: y + h, w: w + 2, h: 17 };
        if (front.y + front.h > bottom || zones.some((z) => overlaps(box, z) || (!flat && overlaps(front, z) && z.solid))) continue;
        const crowded = plan.links.some((l) => Math.hypot(l.x + l.w / 2 - x - w / 2, l.y + l.h / 2 - y - h / 2) < LINK_SPACING);
        // W wąskim korytarzu schody stoją na końcu, a nie na środku przejścia
        const d = Math.abs(x - preferX) + (crowded ? 1000 : 0) + (room.w < 60 ? y - top : 0);
        if (!best || d < best.d) best = { box, front, d, room };
      }
      if (best) break;
    }
    if (!best) return false;
    plan.links.push({ ...link, ...best.box, flat, id: `link_${link.to}`, roomId: best.room.id, sortY: best.box.y + h });
    zones.push({ ...best.box, x: best.box.x - 2, w: w + 4, solid: true }, best.front);
  }
  return true;
}

function furnishRoom(room, zones, rnd, out) {
  const needed = ESSENTIAL[room.role] || [];
  let best = null;
  for (let i = 0; i < FURNISH_TRIES; i++) {
    const draft = { furniture: [], floorProps: [] };
    placeFurniture(room, zones, rnd, draft);
    const missing = needed.filter((key) => !draft.furniture.some((f) => f.lootKey === key)).length;
    const score = draft.furniture.length - missing * 10;
    if (!best || score > best.score) best = { ...draft, score, missing };
    if (!missing && i >= 2) break;
  }
  out.furniture.push(...best.furniture);
  out.floorProps.push(...best.floorProps);
  return best.missing;
}

/** Komplet w pokoju ma zwykle jedno wykończenie; pojedyncze meble bywają z innej bajki. */
function pickFinish(room, kind, rnd) {
  const slot = ENAMEL_KINDS.has(kind) ? 'enamelFinish' : 'woodFinish';
  if (room[slot] === undefined) room[slot] = Math.floor(rnd() * FURNITURE_FINISHES);
  return slot === 'woodFinish' && rnd() < 0.25 ? Math.floor(rnd() * FURNITURE_FINISHES) : room[slot];
}

function placeFurniture(room, zones, rnd, out) {
  const top = room.y + room.northFaceH;
  const bottom = room.y + room.h;
  const right = room.x + room.w;
  const placed = [];
  const free = (box, gap) => !zones.some((z) => overlaps(box, z)) && !placed.some((p) => overlaps(box, p, gap));
  const put = (item, x, y) => {
    const [key, kind, label, w, h, faceH, searchable] = item;
    const suffix = room.id.slice(room.role.length) + (room.level ? `@${room.level}` : '');
    const f = { id: `${key}${suffix}`, lootKey: key, roomId: room.id, role: room.role, kind, label, x, y, w, h, faceH, searchable, finish: pickFinish(room, kind, rnd), style: key === 'cellar_jars' ? 1 : Math.floor(rnd() * FURNITURE_STYLES) };
    placed.push(f);
    out.furniture.push(f);
    return f;
  };

  const shopLayout = room.role === 'shop' ? SHOP_LAYOUTS[Math.floor(rnd() * SHOP_LAYOUTS.length)] : null;
  const isFallen = rnd() < 0.55;
  const items = FURNITURE[room.role].filter((i) => (i[1] !== 'boiler' || room.id === 'cellar') && (i[1] !== 'shop_fallen' || isFallen)).map((item) => {
    const at = shopLayout && shopLayout[['shop_counter', 'shop_gondola', 'shop_gondola_2'].indexOf(item[0])];
    if (at) return [...item.slice(0, 8), ...at];
    const range = WIDTH_RANGE[item[1]];
    if (!range) return item;
    const sized = [...item];
    sized[3] += range[0] + Math.floor(rnd() * ((range[1] - range[0]) / 2 + 1)) * 2;
    return sized;
  });
  const inOrder = (place) => items.filter((i) => i[7] === place);

  // Północna ściana: losowa kolejność i odstępy, meble stoją w rzędzie
  const north = inOrder('N').map((i) => [rnd(), i]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  const spare = Math.max(0, room.w - 8 - north.reduce((s, i) => s + i[3] + 3, 0));
  let x = room.x + 4 + Math.floor(rnd() * Math.min(12, spare + 1));
  for (const item of north) {
    if (room.role === 'hall' && room.w < 80) break;
    for (let px = x; px + item[3] <= right - 3; px += 2) {
      if (!free({ x: px, y: top + 1, w: item[3], h: item[4] }, 1)) continue;
      put(item, px, top + 1);
      x = px + item[3] + 3 + Math.floor(rnd() * Math.min(9, spare / north.length + 1));
      break;
    }
  }

  const scan = (count, make, gap) => {
    const start = Math.floor(rnd() * count);
    for (let i = 0; i < count; i++) {
      const box = make((start + i) % count);
      if (free(box, gap)) return box;
    }
    return null;
  };

  for (const item of inOrder('S')) {
    const [, , , w, h] = item;
    const span = room.w - w - 8;
    // Do północnych mebli musi zostać przejście
    const box = span > 0 && scan(span, (i) => ({ x: room.x + 4 + i, y: bottom - h - 1, w, h }), 12);
    if (box) put(item, box.x, box.y);
  }
  for (const item of inOrder('C')) {
    const [, , , w, h, , , , towards = 0.5, depth = 0.55] = item;
    const spanX = room.w - w - 32;
    const spanY = bottom - top - h - 28;
    if (spanX <= 0 || spanY <= 0) continue;
    const cx = Math.floor(spanX * (towards === 0.5 || room.isFlipped ? towards : 1 - towards));
    // Najbliżej swojego miejsca (zwykle środka pokoju), z wolnym obejściem dookoła
    let best = null;
    for (let iy = 0; iy < spanY; iy += 2) {
      for (let ix = 0; ix < spanX; ix += 3) {
        const box = { x: room.x + 16 + ix, y: top + 14 + iy, w, h };
        const d = Math.abs(ix - cx) + Math.abs(iy - spanY * depth);
        if ((!best || d < best.d) && free(box, 11)) best = { ...box, d };
      }
    }
    if (!best) continue;
    const table = put(item, best.x, best.y);
    if (item[1] === 'oilcloth_table') {
      for (const [side, cxs] of [['l', table.x - 12], ['r', table.x + w + 3]]) {
        const chair = { x: cxs, y: table.y + 5, w: 9, h: 10 };
        if (chair.x > room.x + 9 && chair.x + 9 < right - 9 && !zones.some((z) => overlaps(chair, z)) && !placed.some((p) => p !== table && overlaps(chair, p, 9))) {
          put([`kitchen_chair_${side}`, 'chair', 'Krzesło', 9, 10, 4, false], chair.x, chair.y);
        }
      }
    } else if (item[1] === 'coffee_table') {
      out.floorProps.push({ kind: 'rug_salon', x: table.x - 12, y: table.y - 9, w: w + 24, h: h + 18 });
    }
  }
  for (const item of inOrder('E')) {
    const [, , , w, h] = item;
    const span = bottom - top - h - 8;
    const atLeft = rnd() < 0.5;
    for (const left of [atLeft, !atLeft]) {
      const box = span > 0 && scan(span, (i) => ({ x: left ? room.x + 3 : right - w - 3, y: top + 4 + i, w, h }), 9);
      if (!box) continue;
      put(item, box.x, box.y);
      break;
    }
  }

  // Papiery, puszki i kartony zbierają się przy meblach, a środek przejścia jest wydeptany
  if (room.role === 'shop' || room.role === 'storeroom') {
    const near = placed.filter((f) => f.kind !== 'shop_cooler');
    for (let i = 0; i < (room.role === 'shop' ? 14 : 7); i++) {
      const style = rnd() < 0.15 ? 3 : Math.floor(rnd() * 3);
      const [w, h] = style === 3 ? [15, 9] : [6, 4];
      const by = near[Math.floor(rnd() * near.length)];
      const p = { kind: 'shop_litter', style, x: Math.round(by.x - 14 + rnd() * (by.w + 28 - w)), y: Math.round(by.y + by.h + 3 + rnd() * 14), w, h };
      const isInside = p.x > room.x + 2 && p.x + w < right - 2 && p.y + h < bottom - 2;
      if (isInside && !placed.some((f) => overlaps(p, f, 2)) && !out.floorProps.some((o) => overlaps(p, o, 2))) out.floorProps.push(p);
    }
  }

  // Krzesło przy biurku i dywany w sypialniach
  const desk = placed.find((f) => f.kind === 'desk');
  if (desk) {
    const chair = { x: desk.x + 8, y: desk.y + 17, w: 9, h: 10 };
    if (chair.y + 22 < bottom && free(chair, 0)) put([`${room.role === 'study' ? 'study' : 'child'}_chair`, 'chair', 'Krzesło', 9, 10, 4, false], chair.x, chair.y);
  }
  const rug = { master_bedroom: 'rug_master', child_room: 'rug_child' }[room.role];
  if (rug && room.w >= 70 && bottom - top >= 70) {
    const w = Math.min(38, room.w - 34);
    out.floorProps.push({ kind: rug, x: Math.round(room.x + (room.w - w) / 2 - rnd() * 8), y: Math.round(top + (bottom - top) * 0.5), w, h: 22 });
  }
  if (room.role === 'hall' && room.w < 80 && room.h > 84) {
if (rnd() < 0.65) {
      // Chodnik nie sięga ani drzwi wejściowych, ani końca korytarza
      const len = Math.round((bottom - top - 44) * (0.45 + rnd() * 0.4));
      out.floorProps.push({ kind: 'hall_runner', x: Math.round(room.x + room.w / 2 - 7 + (rnd() - 0.5) * 4), y: top + 10 + Math.floor(rnd() * (bottom - top - 44 - len)), w: 14, h: len, style: Math.floor(rnd() * 3) });
    }
  }
}

/**
 * Buduje plan parteru. `accept(plan)` to końcowy sprawdzian przechodniości z interiors.js.
 * Zwraca `null` tylko wtedy, gdy żadna propozycja nie przeszła (wtedy dom dostaje stały układ).
 */
export function generateInteriorPlan(shape, createRandom, accept, wantedLinks = []) {
  const storage = shape.level === 2 || shape.level === -1;
  const layouts = storage ? [null] : getLayoutTypes(shape, createRandom(PROPOSALS * 9));
  const proposals = [];
  for (const [order, layout] of layouts.entries()) {
    let good = 0;
    for (let n = 0; n < PROPOSALS && good < 4; n++) {
      const rnd = createRandom(order * PROPOSALS + n);
      const base = storage ? divideStorage(shape, rnd) : layOutHouse(shape, layout, rnd);
      if (!base) continue;
      nameRooms(base.rooms);
      const links = connectRooms(base, shape, rnd);
      if (!links) continue;
      // Drugi typ domu wchodzi dopiero wtedy, gdy pierwszy wyraźnie nie pasuje do bryły
      proposals.push({ base, links, rnd, n: proposals.length, rank: links.penalty + order * 6 + (layouts.length > 1 && layout === planCabin ? 1000 : 0) });
      if (links.penalty === 0) good++;
    }
  }
  proposals.sort((a, b) => a.rank - b.rank || a.n - b.n);

  let spare = null;
  for (const { base, links, rnd } of proposals) {
    const out = { furniture: [], floorProps: [] };
    const zones = getClearZones(links.doors, shape);
    if (!placeLinks(base, wantedLinks, zones, shape, rnd)) continue;
    let missing = 0;
    for (const room of base.rooms) missing += furnishRoom(room, zones, rnd, out);
    if (!shape.level) out.floorProps.push({ kind: 'doormat', x: shape.doorX, y: shape.h - 14, w: ENTRY_W, h: 8 });
    out.floorProps = out.floorProps.filter((p) => !base.links.some((l) => overlaps(p, l, 1)));
    const plan = {
      ...shape,
      ...out,
      ...placeWindowsAndDecor(base.rooms, rnd, [...base.links.filter((l) => l.kind === 'ladder_up'), ...out.furniture.filter((f) => f.kind in SHOP_RISE)]),
      rooms: base.rooms,
      entryRoomId: base.entry.id,
      walls: base.walls,
      links: base.links,
      doors: links.doors
    };
    const result = accept(plan);
    if (result && !missing) return result;
    if (result && (!spare || missing < spare.missing)) spare = { result, missing };
  }
  return spare && spare.result;
}
