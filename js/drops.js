/** Rzeczy wyrzucone z bagażu leżą na ziemi i można je podnieść; po dwóch dobach przepadają. */
import { RESOURCE_TYPES } from './inventory.js';

export const DROP_HOURS = 48;
const REACH = 18;
const MERGE = 14;
const MAX_PILES = 40;

export function sanitizeDrops(raw) {
  return (Array.isArray(raw) ? raw : [])
    .filter((d) => d && typeof d.space === 'string' && [d.x, d.y, d.at].every(Number.isFinite))
    .map(({ space, x, y, at, items }) => ({
      space, x, y, at,
      items: Object.fromEntries(RESOURCE_TYPES.map((k) => [k, Math.floor(Number(items?.[k]) || 0)]).filter(([, n]) => n > 0))
    }))
    .filter((d) => Object.keys(d.items).length)
    .slice(-MAX_PILES);
}

/** Leżące jeszcze rzeczy w jednym miejscu: `ext` albo piętro domu. */
export const getDrops = (drops, gameHours, space) => drops.filter((d) => d.space === space && gameHours - d.at < DROP_HOURS);

const getNearest = (drops, x, y, reach) => {
  const getDistance = (d) => Math.hypot(d.x - x, d.y - y);
  return drops.filter((d) => getDistance(d) <= reach).sort((a, b) => getDistance(a) - getDistance(b))[0] ?? null;
};

export const getDropInReach = (drops, gameHours, space, x, y) => getNearest(getDrops(drops, gameHours, space), x, y, REACH);

/** Dokłada sztukę do paczki obok albo zaczyna nową; zwraca nową listę. */
export function addDrop(drops, { space, x, y, key, gameHours }) {
  const alive = drops.filter((d) => gameHours - d.at < DROP_HOURS);
  let pile = getNearest(alive.filter((d) => d.space === space), x, y, MERGE);
  if (!pile) {
    pile = { space, x, y, at: gameHours, items: {} };
    alive.push(pile);
  }
  pile.items[key] = (pile.items[key] || 0) + 1;
  pile.at = gameHours;
  return alive.slice(-MAX_PILES);
}

/** Płócienny tobołek przewiązany sznurkiem. */
export function drawDrop(ctx, x, y) {
  const px = Math.round(x);
  const py = Math.round(y);
  const box = (color, dx, dy, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(px + dx, py + dy, w, h);
  };
  box('rgba(11,11,9,0.4)', -4, 1, 10, 2);
  box('#6e6248', -4, -3, 8, 5);
  box('#8a7c5c', -3, -4, 6, 2);
  box('#a2946f', -2, -3, 3, 1);
  box('#3d3526', -4, -1, 8, 1);
  box('#6e6248', -1, -6, 2, 2);
}
