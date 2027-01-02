// wallTorches.js — małe pochodnie na ścianach: światło w domu bez prądu, za Opał i Części (pomysł Arka).
// - Dane:    WALL_TORCHES, getTorchSpots() (jedna pochodnia na pokój)
// - Logika:  getTorchCost(), areTorchesLit(), lightTorches()
// - Widok:   drawWallTorches() (wyłącznie odczyt danych)
// Stan (`survivalState.wallTorches[dom] = { floors: { [piętro]: do której godziny } }`). Wpis domu znaczy, że uchwyty już wiszą.

import { getDifficulty } from './difficulty.js';
import { spendResource } from './inventory.js';

export const WALL_TORCHES = Object.freeze({
  burnOutHour: 6,
  minHours: 2, // zapalone tuż przed świtem palą się do następnego
  morale: 6,
  calm: 4 // dodatkowo zdjęte zmęczenie po najbliższej nocy
});

const TORCH_W = 4;
const TORCH_H = 9;

export const areTorchesLit = (survivalState, houseId, level, gameHours) =>
  (survivalState.wallTorches[houseId]?.floors[level] ?? 0) > gameHours;

/** Czy w domu świeci którekolwiek piętro (widać to z drogi). */
export const isHouseTorchlit = (survivalState, houseId, gameHours) =>
  Object.values(survivalState.wallTorches[houseId]?.floors ?? {}).some((until) => until > gameHours);

/** Uchwyty (Części) płaci się raz w danym domu, Opał za każde zapalenie piętra. Ile, zależy od trudności. */
export function getTorchCost(survivalState, houseId) {
  const { torchParts, torchWood } = getDifficulty(survivalState);
  return survivalState.wallTorches[houseId] ? { wood: torchWood } : { parts: torchParts, wood: torchWood };
}

/** Zapala całe piętro do rana. Nastrój poprawia pierwsze światło danego wieczoru. */
export function lightTorches(survivalState, inventory, houseId, level, gameHours) {
  const cost = getTorchCost(survivalState, houseId);
  if (Object.entries(cost).some(([key, n]) => (inventory[key] ?? 0) < n)) return { ok: false, message: 'Za mało Opału albo Części na pochodnie.' };
  for (const [key, n] of Object.entries(cost)) spendResource(inventory, key, n);
  const { burnOutHour, minHours, morale } = WALL_TORCHES;
  let until = Math.floor(gameHours / 24) * 24 + burnOutHour;
  while (until - gameHours < minHours) until += 24;
  const house = (survivalState.wallTorches[houseId] ??= { floors: {} });
  house.floors[level] = until;
  const { together, members } = survivalState;
  if (!together.isLit) {
    together.isLit = true;
    for (const m of Object.values(members)) m.morale = Math.min(100, m.morale + morale);
  }
  const paid = `${cost.parts ? `-${cost.parts} Części, ` : ''}-${cost.wood} Opał`.replace('-1 Części', '-1 Część');
  return { ok: true, message: `${cost.parts ? 'Ojciec zawiesił pochodnie.' : 'Pochodnie znów płoną.'} Do rana będzie jasno i raźniej (${paid}).` };
}

export function sanitizeWallTorches(raw) {
  const out = {};
  for (const [id, rec] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
    if (!rec || typeof rec.floors !== 'object') continue;
    out[id] = { floors: Object.fromEntries(Object.entries(rec.floors ?? {}).filter(([, until]) => Number.isFinite(until))) };
  }
  return out;
}

const spotsCache = new WeakMap();

/**
 * Miejsca pochodni we współrzędnych piętra: na tylnej ścianie między oknami i obrazami, a w pokojach bez niej
 * i przy zastawionej ścianie z boku. `area` to pokój, który oświetla, razem z licem tylnej ściany.
 */
export function getTorchSpots(floor) {
  if (!spotsCache.has(floor)) spotsCache.set(floor, floor.rooms.map((room) => findSpot(floor, room)));
  return spotsCache.get(floor);
}

function findSpot(floor, room) {
  const wallH = room.isTop ? floor.backWallH : 0;
  const area = { x: room.x, y: room.y - wallH, w: room.w, h: room.h + wallH };
  const middle = room.x + (room.w - TORCH_W) / 2;
  if (room.isTop) {
    const isFree = (x) => [...floor.windows, ...floor.wallDecors, ...floor.furniture.filter((f) => f.y < room.y + 14), ...floor.links.filter((l) => l.y < room.y + 14)]
      .every((o) => o.x > x + TORCH_W + 2 || o.x + o.w < x - 2);
    for (let d = 0; d < room.w / 2 - 6; d++) {
      const x = [middle - d, middle + d].map(Math.round).find(isFree);
      if (x !== undefined) return { x, y: room.y - 15, area };
    }
  }
  // Ściana boczna: wysokość, na której nie ma drzwi ani mebla
  const sides = [room.x, room.x + room.w - TORCH_W];
  for (let d = 0; d < room.h / 2 - 8; d += 2) {
    for (const dy of [-d, d]) {
      const y = Math.round(room.y + room.h * 0.4 + dy);
      if (y < room.y + 4 || y + TORCH_H > room.y + room.h - 4) continue;
      const x = sides.find((sx) => [...floor.doors, ...floor.furniture, ...floor.links]
        .every((o) => o.x > sx + TORCH_W + 2 || o.x + o.w < sx - 2 || o.y > y + TORCH_H + 2 || o.y + o.h < y - 2));
      if (x !== undefined) return { x, y, area };
    }
  }
  return { x: room.x, y: Math.round(room.y + room.h * 0.4), area };
}

/** Środek płomienia, od którego idzie światło. */
export const getFlame = (spot) => ({ x: spot.x + TORCH_W / 2, y: spot.y + 2 });

/** Rysuje pochodnie; gdy się nie palą, zostają same uchwyty. */
export function drawWallTorches(c, floor, isLit, timeSec) {
  getTorchSpots(floor).forEach((spot, i) => {
    const { x, y } = spot;
    c.fillStyle = '#2a251e';
    c.fillRect(x, y + 6, TORCH_W, 2);
    c.fillStyle = '#5e3e22';
    c.fillRect(x + 1, y + 3, 2, 6);
    c.fillStyle = '#211a13';
    c.fillRect(x + 1, y + 2, 2, 2);
    if (!isLit) return;
    const flame = getFlame(spot);
    const flicker = 0.9 + 0.1 * Math.sin(timeSec * 7 + i * 2.1) * Math.sin(timeSec * 3.1 + i);
    const glow = c.createRadialGradient(flame.x, flame.y, 1, flame.x, flame.y, Math.max(spot.area.w, spot.area.h) * 0.9);
    glow.addColorStop(0, `rgba(255,186,98,${(0.34 * flicker).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255,160,70,0.03)');
    c.fillStyle = glow;
    c.fillRect(spot.area.x, spot.area.y, spot.area.w, spot.area.h);
    const sway = Math.floor(timeSec * 6 + i * 1.7) % 3;
    c.fillStyle = '#d9792f';
    c.fillRect(x, y, 4, 3);
    c.fillRect(x + 1, y - 2, 2, 2);
    c.fillStyle = '#f6d27a';
    c.fillRect(x + 1, y, 2, 2);
    c.fillRect(x + (sway === 1 ? 2 : 1), y - (sway === 2 ? 3 : 2), 1, 1);
  });
}
