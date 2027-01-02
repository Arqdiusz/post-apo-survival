// roomLight.js — dokąd w domu dochodzi światło niesione przez rodzinę. Ściany je zatrzymują, drzwi przepuszczają.
// Wynik to wielokąt w układzie piętra; js/weather.js wycina mrok tylko w jego środku.

/** O tyle dłuższa jest ściana, która dochodzi do innej: bez tego światło przeciekałoby narożnikiem. */
const CORNER = 4;
const EDGE = 0.0004;

/** Odcinki zatrzymujące światło. Pozioma ściana blokuje górną krawędzią, więc od południa widać całe jej lico. */
function getBlockers({ w, h, backWallH, walls, wallSegments }) {
  const top = -backWallH;
  const lines = [[0, top, w, top], [w, top, w, h], [w, h, 0, h], [0, h, 0, top]];
  for (const s of wallSegments) {
    if (s.vertical) {
      const x = s.x + s.w / 2;
      const isStart = walls.some((o) => o.vertical && o.x === s.x && o.y === s.y);
      const isEnd = walls.some((o) => o.vertical && o.x === s.x && o.y + o.h === s.y + s.h);
      // Ściana działowa zaczyna się pod licem tylnej ściany i zasłania je aż do góry
      const from = isStart ? (s.y <= CORNER ? top : s.y - CORNER) : s.y;
      lines.push([x, from, x, s.y + s.h + (isEnd ? CORNER : 0)]);
    } else {
      const isStart = walls.some((o) => !o.vertical && o.y === s.y && o.x === s.x);
      const isEnd = walls.some((o) => !o.vertical && o.y === s.y && o.x + o.w === s.x + s.w);
      lines.push([s.x - (isStart ? CORNER : 0), s.y, s.x + s.w + (isEnd ? CORNER : 0), s.y]);
    }
  }
  return lines;
}

const blockersByFloor = new WeakMap();

/** Obszar widoczny z punktu `from`: kolejne wierzchołki wielokąta. */
export function getLitArea(floor, from) {
  let lines = blockersByFloor.get(floor);
  if (!lines) blockersByFloor.set(floor, (lines = getBlockers(floor)));
  const x = Math.max(1, Math.min(floor.w - 1, from.x));
  const y = Math.max(1 - floor.backWallH, Math.min(floor.h - 1, from.y));
  const angles = [];
  for (const [x1, y1, x2, y2] of lines) {
    for (const a of [Math.atan2(y1 - y, x1 - x), Math.atan2(y2 - y, x2 - x)]) angles.push(a - EDGE, a, a + EDGE);
  }
  angles.sort((a, b) => a - b);
  return angles.map((a) => {
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let near = Infinity;
    for (const [x1, y1, x2, y2] of lines) {
      const ex = x2 - x1;
      const ey = y2 - y1;
      const cross = dx * ey - dy * ex;
      if (Math.abs(cross) < 1e-9) continue;
      const along = ((x1 - x) * ey - (y1 - y) * ex) / cross;
      const part = ((x1 - x) * dy - (y1 - y) * dx) / cross;
      if (along > 0 && along < near && part >= -1e-6 && part <= 1 + 1e-6) near = along;
    }
    return Number.isFinite(near) ? { x: x + dx * near, y: y + dy * near } : { x, y };
  });
}
