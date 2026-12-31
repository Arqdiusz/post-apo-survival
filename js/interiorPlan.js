// interiorPlan.js — generator układu pomieszczeń (W2.4b). Czyste dane, bez Canvas i DOM.
// Ten sam seed i ten sam kształt domu zawsze dają ten sam plan. Rysowaniem i kolizjami zajmuje się interiors.js.
//
// Kolejność: podział na pokoje -> role pokoi -> drzwi -> okna -> meble.
// Generator tworzy kilka propozycji i bierze najlepszą: sypialnie i łazienka nieprzejściowe, komplet podstawowych mebli.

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
const SHED_SCALE = 0.8;

/** `loot` wskazuje tabelę łupów mebla, a `pass` mówi, jak źle jest przechodzić przez ten pokój. */
const ROLES = {
  shed:           { name: 'Szopa',              floor: 'concrete', wall: 'attic',   pass: 1 },
  attic:          { name: 'Poddasze',           floor: 'wood',     wall: 'attic',   pass: 1 },
  cellar:         { name: 'Piwnica',            floor: 'concrete', wall: 'stone',   pass: 1 },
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
const FURNITURE = {
  shed: [
    ['cellar_bench', 'workbench', 'Warsztat', 34, 15, 7, true, 'N'],
    ['cellar_crates', 'crate', 'Skrzynie', 18, 14, 7, true, 'N'],
    ['cellar_barrel', 'barrel', 'Beczka', 12, 13, 6, true, 'E'],
    ['attic_trunk', 'trunk', 'Stary kufer', 24, 13, 6, true, 'S']
  ],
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
  cabin: ['kitchen_stove'],
  kitchen: ['kitchen_stove', 'kitchen_cupboard'],
  salon: ['salon_sofa'],
  master_bedroom: ['master_bed'],
  child_room: ['child_bed'],
  bathroom: ['bath_tub', 'bath_toilet'],
  pantry: ['pantry_shelf']
};
const FURNISH_TRIES = 8;

/** O ile piksel mebel może być węższy lub szerszy od podstawowego wymiaru. */
const WIDTH_RANGE = { wall_unit: [-10, 4], sofa: [-8, 2], wardrobe: [-8, 2], dresser: [-6, 2], cupboard: [-4, 6], bookshelf: [-4, 6], oilcloth_table: [-6, 2], coffee_table: [-4, 2] };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const overlaps = (a, b, gap = 0) =>
  a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;

/** Wymiary wnętrza, drzwi i okna frontowe wynikające z bryły domu na mapie. */
export function getInteriorShape(building) {
  if (!building || !building.w || !building.d) return { w: 296, h: 188, doorX: 136, annexCut: null, southWindows: [44, 230] };
  if (building.interiorKind === 'shed') {
    // Szopa, warsztat, stodoła: jedna izba bez ścian działowych
    const w = clamp(Math.round((building.w * SCALE_X * SHED_SCALE) / 4) * 4, 112, 232);
    const h = clamp(Math.round((building.d * SCALE_Y * SHED_SCALE) / 4) * 4, 104, 148);
    const doorX = clamp(Math.round((building.w / 2 + building.door.offsetX) * (w / building.w)) - ENTRY_W / 2, 24, w - ENTRY_W - 24);
    return { w, h, doorX, annexCut: null, southWindows: [], single: 'shed' };
  }
  const annex = building.annex || null;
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
  return { w, h, doorX, annexCut, southWindows };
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

function divideHouse(shape, rnd) {
  const walls = [];
  let rooms = [{ x: WALL, y: WALL, w: shape.w - WALL * 2, h: shape.h - WALL * 2 }];
  let hall = null;

  // Przybudówka ma własną ścianę w tym samym miejscu co na zewnątrz
  if (shape.annexCut) rooms = splitVertical(rooms[0], shape.annexCut, walls);

  const isMain = (r) => r.x <= shape.doorX && r.x + r.w >= shape.doorX + ENTRY_W;
  const main = rooms.find(isMain);
  if (!shape.single && main.w >= 230 && rnd() < 0.55) {
    // Dom z korytarzem od drzwi w głąb
    const hallW = 40 + Math.floor(rnd() * 5) * 4;
    const hx = clamp(shape.doorX - Math.round((hallW - ENTRY_W) * (0.25 + rnd() * 0.5)), main.x + MIN_W + WALL, main.x + main.w - MIN_W - WALL - hallW);
    if (hx <= shape.doorX - 4 && hx + hallW >= shape.doorX + ENTRY_W + 4) {
      const [left, rest] = splitVertical(main, hx - WALL, walls);
      const [middle, right] = splitVertical(rest, hx + hallW, walls);
      rooms = rooms.filter((r) => r !== main).concat(left, right);
      hall = middle;
      if (hallW >= MIN_W && rnd() < 0.7) {
        const [top, bottom] = splitHorizontal(middle, middle.y + MIN_H + Math.floor(rnd() * 5) * 3, walls);
        rooms.push(top);
        hall = bottom;
      }
      rooms.push(hall);
    }
  }

  const area = (shape.w - 8) * (shape.h - 8);
  const target = shape.single ? 1 : shape.level === 2 || shape.level === -1
    ? 1 + (shape.w > 150 && rnd() < 0.5 ? 1 : 0)
    : clamp(Math.round(area / 9400 + (rnd() - 0.4) * 2.4), 2, 9);
  for (let guard = 0; rooms.length < target && guard < 14; guard++) {
    // Zwykle dzielimy największy pokój; czasem inny, żeby plany się nie powtarzały
    const order = rooms.filter((r) => r !== hall).sort((a, b) => b.w * b.h - a.w * a.h);
    const pickIdx = rnd() < 0.75 ? 0 : Math.min(1, order.length - 1);
    const parts = order[pickIdx] && trySplit(order[pickIdx], rnd, shape, walls);
    if (parts) rooms = rooms.filter((r) => r !== order[pickIdx]).concat(parts);
  }

  const entry = rooms.find((r) => isMain(r) && r.y + r.h >= shape.h - WALL);
  if (!entry) return null;
  for (const r of rooms) {
    r.level = shape.level || 0;
    r.isTop = r.y === WALL;
    r.northFaceH = r.isTop ? 0 : FACE;
  }
  return { rooms, walls, hall, entry };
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

function assignRoles(plan, rnd, shape) {
  const { rooms, entry, hall } = plan;
  if (shape.single) {
    entry.role = shape.single;
    nameRooms(rooms);
    return;
  }
  if (shape.level === 2 || shape.level === -1) {
    for (const r of rooms) r.role = shape.level === 2 ? 'attic' : 'cellar';
    nameRooms(rooms);
    return;
  }
  const others = rooms.filter((r) => r !== entry).sort((a, b) => a.w * a.h - b.w * b.h);
  entry.role = shape.level === 1 || entry === hall || (others.length >= 4 && entry.w * entry.h < 5600) ? 'hall' : others.length <= 2 ? 'cabin' : 'salon';

  const wanted = [];
  if (shape.level !== 1) {
    if (entry.role === 'hall') wanted.push('salon');
    if (entry.role !== 'cabin') wanted.push('kitchen');
  }
  // W domu z dostępnym piętrem sypialnie są na górze
  if (!shape.bedroomsUpstairs) wanted.push('master_bedroom');
  if (others.length > wanted.length) wanted.push(entry.role === 'cabin' && rnd() < 0.6 ? 'child_room' : 'bathroom'); // w chatce wychodek bywał na dworze
  const extras = shape.level === 1 ? ['child_room', 'study', 'child_room', 'study'] : shape.bedroomsUpstairs ? ['pantry', 'study', 'study', 'pantry'] : ['child_room', 'pantry', 'study', 'child_room'];
  if (rnd() < 0.35) extras.splice(0, 2, extras[1], extras[0]);
  if (rnd() < 0.3) extras.splice(1, 2, extras[2], extras[1]);
  while (wanted.length < others.length) wanted.push(extras.shift() || 'study');
  wanted.length = others.length;

  // Najmniejsze pokoje dla łazienki i spiżarni, reszta losowo
  for (const role of ['bathroom', 'pantry']) {
    const i = wanted.indexOf(role);
    if (i < 0) continue;
    wanted.splice(i, 1);
    others.shift().role = role;
  }
  for (const room of others) room.role = wanted.splice(Math.floor(rnd() * wanted.length), 1)[0];

  nameRooms(rooms);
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

/** Łączy pokoje drzwiami tak, żeby jak najrzadziej przechodzić przez sypialnie i łazienkę. */
function connectRooms(plan, rnd) {
  const { rooms, entry } = plan;
  const links = findConnections(rooms);
  const cost = rooms.map((r) => (r === entry ? 0 : Infinity));
  const via = rooms.map(() => null);
  const open = new Set(rooms.keys());
  while (open.size) {
    let cur = -1;
    for (const i of open) if (cur < 0 || cost[i] < cost[cur]) cur = i;
    if (cost[cur] === Infinity) return null;
    open.delete(cur);
    const step = 1 + ROLES[rooms[cur].role].pass;
    for (const link of links) {
      const next = link.a === cur ? link.b : link.b === cur ? link.a : -1;
      if (next < 0 || !open.has(next) || cost[cur] + step >= cost[next]) continue;
      cost[next] = cost[cur] + step;
      via[next] = link;
    }
  }
  const chosen = new Set(via.filter(Boolean));
  const isPublic = (i) => ROLES[rooms[i].role].pass <= 2;
  for (const link of links) if (!chosen.has(link) && isPublic(link.a) && isPublic(link.b) && rnd() < 0.4) chosen.add(link);

  const doors = [...chosen].map((link, i) => {
    const at = link.lo + Math.floor(rnd() * (link.hi - link.lo + 1));
    const ids = [rooms[link.a].id, rooms[link.b].id];
    return link.orientation === 'vertical'
      ? { id: `D${i + 1}`, orientation: 'vertical', x: link.x, y: at, w: WALL, h: DOOR, rooms: ids }
      : { id: `D${i + 1}`, orientation: 'horizontal', x: at, y: link.y, w: DOOR, h: WALL, rooms: ids };
  });
  // Kara za przechodnie sypialnie i łazienki oraz za wielką łazienkę, spiżarnię albo pustą salę
  let penalty = cost.reduce((sum, c) => sum + (c >= 10 ? c : 0), 0);
  for (const room of rooms) {
    const area = room.w * room.h;
    const limit = room.role === 'bathroom' || room.role === 'pantry' ? 5000 : room.role === 'cabin' ? 17000 : 13500;
    if (area > limit) penalty += (area - limit) / 400;
  }
  return { doors, penalty };
}

function placeWindowsAndDecor(rooms, rnd, ladders) {
  const besideLadder = (item) => !ladders.some((l) => item.x < l.x + l.w + 4 && item.x + item.w > l.x - 4);
  const windows = [];
  const wallDecors = [];
  for (const r of rooms) {
    if (!r.isTop || r.role === 'cellar') continue;
    const bath = r.role === 'bathroom';
    const plain = r.wallStyle === 'attic'; // surowe deski: małe okienka, bez obrazków
    const small = bath || plain || r.w < 70;
    const count = r.w >= 140 ? 2 : 1;
    const slot = r.w / count;
    const taken = [];
    for (let i = 0; i < count; i++) {
      const w = small ? 14 : 32;
      const x = Math.round(r.x + slot * i + 6 + rnd() * (slot - w - 12));
      const win = { x, y: small ? -13 : -14, w, h: small ? 11 : 13, beamLen: small ? 22 : 44, floorY: 4, roomYMax: r.y + r.h - 2, hasCurtains: !small, roomId: r.id };
      windows.push(win);
      taken.push(win);
    }
    if (plain) continue;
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
        const d = Math.abs(x - preferX) + (crowded ? 1000 : 0);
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

  const items = FURNITURE[room.role].filter((i) => i[1] !== 'boiler' || room.id === 'cellar').map((item) => {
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
    const box = span > 0 && scan(span, (i) => ({ x: room.x + 4 + i, y: bottom - h - 3, w, h }), 12);
    if (box) put(item, box.x, box.y);
  }
  for (const item of inOrder('C')) {
    const [, , , w, h] = item;
    const spanX = room.w - w - 32;
    const spanY = bottom - top - h - 28;
    if (spanX <= 0 || spanY <= 0) continue;
    const cx = Math.floor(spanX / 2);
    // Najbliżej środka pokoju, z wolnym obejściem dookoła
    let best = null;
    for (let iy = 0; iy < spanY; iy += 2) {
      for (let ix = 0; ix < spanX; ix += 3) {
        const box = { x: room.x + 16 + ix, y: top + 14 + iy, w, h };
        const d = Math.abs(ix - cx) + Math.abs(iy - spanY * 0.55);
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
    } else {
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
  const proposals = [];
  let good = 0;
  for (let n = 0; n < PROPOSALS; n++) {
    const rnd = createRandom(n);
    const base = divideHouse(shape, rnd);
    if (!base) continue;
    assignRoles(base, rnd, shape);
    const links = connectRooms(base, rnd);
    if (!links) continue;
    proposals.push({ base, links, rnd, n });
    if (links.penalty === 0 && ++good >= 4) break;
  }
  proposals.sort((a, b) => a.links.penalty - b.links.penalty || a.n - b.n);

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
      ...placeWindowsAndDecor(base.rooms, rnd, base.links.filter((l) => l.kind === 'ladder_up')),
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
