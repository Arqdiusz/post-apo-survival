// guitar.js — gitara, która stoi przy ścianie w salonie na ranczu, dopóki Ojciec jej nie weźmie. Granie: js/together.js, dźwięk: js/song.js.
import { resolveCollision } from './engine.js';

export const GUITAR_RANGE = 16;
const HOME = 'interior:ranch_main_house';
/** Miejsce liczy się raz na piętro, bo pyta o nie każda klatka. */
const spots = new WeakMap();

/** Wolny kawałek tylnej ściany w salonie, z dala od drzwi i od gazety na podłodze. */
function findSpot(floor, paper) {
  const room = floor.rooms.find((r) => r.id === 'salon');
  if (!room) return null;
  const doors = [...floor.links, ...floor.doors ?? []];
  const isFree = (x, y) => {
    const free = resolveCollision(x, y, 6, floor.colliders);
    return Math.hypot(free.x - x, free.y - y) < 0.01
      && doors.every((d) => Math.hypot(x - (d.x + d.w / 2), y - (d.y + d.h / 2)) > 22)
      && (!paper || Math.hypot(paper.x - x, paper.y - y) > 2 * GUITAR_RANGE);
  };
  // Najpierw pod samą ścianą, a gdy zastawiają ją meble, coraz bliżej środka pokoju
  for (let y = room.y + 7; y < room.y + room.h - 10; y += 3) {
    for (let dx = 0; dx < room.w / 2 - 10; dx += 3) {
      for (const x of [room.x + 10 + dx, room.x + room.w - 10 - dx]) if (isFree(x, y)) return { x: Math.round(x), y: Math.round(y) };
    }
  }
  return null;
}

/** Gitara do wzięcia na tym piętrze albo `null`. `paper` to gazeta leżąca w tym samym domu. */
export function getGuitarSpot(together, interior, paper) {
  const floor = interior?.floors?.[0];
  if (together.hasGuitar || !floor || interior.locationId !== HOME || interior.currentFloor !== 0) return null;
  if (!spots.has(floor)) spots.set(floor, findSpot(floor, paper));
  return spots.get(floor);
}

export function takeGuitar(together) {
  together.hasGuitar = true;
}

/** Gitara oparta o ścianę, gryfem do góry. */
export function drawStandingGuitar(ctx, { x, y }, { isNear, timeSec }) {
  const box = (color, dx, dy, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + dx, y + dy, w, h);
  };
  box('rgba(11,11,9,0.42)', -4, 1, 11, 3);
  box('#3a2617', 0, -19, 2, 12);
  box('#6d4526', -1, -22, 4, 4);
  box('#c9a15c', -2, -21, 1, 1);
  box('#c9a15c', 3, -19, 1, 1);
  box('#7a4620', -3, -9, 8, 11);
  box('#a8672c', -2, -9, 6, 10);
  box('#a8672c', -3, -3, 8, 4);
  box('#c98a45', -2, -9, 1, 9);
  box('#7a4620', -3, -5, 1, 2);
  box('#7a4620', 4, -5, 1, 2);
  box('#2b1a0e', 0, -6, 2, 2);
  box('#3a2617', -1, -1, 4, 1);
  box('#d8c9a0', 1, -18, 1, 12);
  if (Math.sin(timeSec * 1.7) > 0.86) {
    box('#fff8de', 5, -12, 1, 3);
    box('#fff8de', 4, -11, 3, 1);
  }
  if (!isNear) return;
  ctx.strokeStyle = 'rgba(232,212,162,0.8)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 6.5, y - 24.5, 15, 30);
}
