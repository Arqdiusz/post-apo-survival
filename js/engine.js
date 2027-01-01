// engine.js — silnik kolizji (koła, OBB, odcinki) z iteracyjnym wypychaniem i ślizgiem po ścianach,
// inteligentny pathfinding A* (click-to-move) z dopasowaniem celu poza przeszkodę
// oraz jednolity renderer bytów z sortowaniem głębi (topologiczny DAG + warstwa koron drzew).
// Separacja odpowiedzialności:
// - Data/Geometry: makeCircle(), makeObb(), makeSegment()
// - Physics/Logic: hitsCollider(), resolveCollision(), isPointBlocked(), snapTargetToWalkable(), findPath()
// - Renderer:      renderWorldEntities() (wyłącznie odczyt stanu)

const MAX_RESOLVE_ITERATIONS = 4;
const EPS = 1e-6;
const EPS_SQ = EPS * EPS;

const BLOCKED_DISPLACEMENT_SQ = 0.75 * 0.75;
const SNAP_MIN_RADIUS = 4;
const SNAP_MAX_RADIUS = 44;
const SNAP_RADIUS_STEP = 4;
const SNAP_ANGLE_STEPS = 16;
const DEFAULT_LOS_STEP = 2;          // krótszy niż grubość płotu, żeby linia go nie przeskoczyła
const DEFAULT_CELL_SIZE = 6;
const DEFAULT_GRID_PADDING = 72;
const DEFAULT_MAX_NODES = 1400;
const MAX_GRID_CELLS = 120000;
const SQRT2 = Math.SQRT2;

const PROP_CULL_MARGIN = 32;
const BUILDING_FRONT_EPS = 0.5;
const BUILDING_SORT_MARGIN_X = 24;
const BUILDING_SORT_MARGIN_Y = 24;
const ROUND_BUILDING_SORT_MARGIN = 24;
const ENTITY_OVERLAP_X = 24;
const ENTITY_OVERLAP_Y = 24;
const CANOPY_OCCLUDE_ALPHA = 0.68;

/** Tworzy kolider kołowy w układzie świata. */
export function makeCircle(x, y, r) {
  return { t: 'c', x, y, r, x0: x - r, y0: y - r, x1: x + r, y1: y + r };
}

/** Tworzy OBB w układzie świata z prostokąta w układzie lokalnym obiektu. */
export function makeObb(x, y, a, l0x, l0y, l1x, l1y) {
  const hw = (l1x - l0x) / 2;
  const hh = (l1y - l0y) / 2;
  const ox = (l0x + l1x) / 2;
  const oy = (l0y + l1y) / 2;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const cx = x + ox * ca - oy * sa;
  const cy = y + ox * sa + oy * ca;
  const ex = Math.abs(hw * ca) + Math.abs(hh * sa);
  const ey = Math.abs(hw * sa) + Math.abs(hh * ca);
  return { t: 'o', cx, cy, hw, hh, ca, sa, x0: cx - ex, y0: cy - ey, x1: cx + ex, y1: cy + ey };
}

/** Tworzy kolider odcinkowy (np. płot) z półszerokością `half`. */
export function makeSegment(x1, y1, x2, y2, half) {
  return {
    t: 's',
    x1,
    y1,
    x2,
    y2,
    half,
    x0: Math.min(x1, x2) - half,
    y0: Math.min(y1, y2) - half,
    x1b: Math.max(x1, x2) + half,
    y1b: Math.max(y1, y2) + half
  };
}

/** Sprawdza, czy okrąg (nx, ny, r) nachodzi na pojedynczy kolider (koło, OBB lub odcinek). */
export function hitsCollider(c, nx, ny, r) {
  if (c.t === 's') {
    if (nx < c.x0 - r || nx > c.x1b + r || ny < c.y0 - r || ny > c.y1b + r) return false;
    const vx = c.x2 - c.x1;
    const vy = c.y2 - c.y1;
    const lenSq = vx * vx + vy * vy;
    const t = lenSq > EPS_SQ ? Math.max(0, Math.min(1, ((nx - c.x1) * vx + (ny - c.y1) * vy) / lenSq)) : 0;
    return Math.hypot(nx - (c.x1 + vx * t), ny - (c.y1 + vy * t)) < c.half + r;
  }

  if (nx < c.x0 - r || nx > c.x1 + r || ny < c.y0 - r || ny > c.y1 + r) return false;

  if (c.t === 'c') {
    return Math.hypot(nx - c.x, ny - c.y) < c.r + r;
  }

  const dx = nx - c.cx;
  const dy = ny - c.cy;
  const lx = dx * c.ca + dy * c.sa;
  const ly = -dx * c.sa + dy * c.ca;
  const qx = Math.max(Math.abs(lx) - c.hw, 0);
  const qy = Math.max(Math.abs(ly) - c.hh, 0);
  return qx * qx + qy * qy < r * r;
}

/**
 * Iteracyjnie wypycha okrąg (x, y, r) ze wszystkich nachodzących koliderów.
 * Zapewnia płynne ślizganie się po ukośnych ścianach OBB i płotach oraz
 * bezpieczne wypchnięcie z wnętrza OBB po najkrótszej osi ucieczki.
 */
export function resolveCollision(x, y, r, colliders) {
  let px = x;
  let py = y;
  let collided = false;

  for (let iter = 0; iter < MAX_RESOLVE_ITERATIONS; iter++) {
    let iterHit = false;

    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];

      if (c.t === 'c') {
        if (px < c.x0 - r || px > c.x1 + r || py < c.y0 - r || py > c.y1 + r) continue;
        const dx = px - c.x;
        const dy = py - c.y;
        const minDist = c.r + r;
        const distSq = dx * dx + dy * dy;
        if (distSq < minDist * minDist) {
          if (distSq > EPS_SQ) {
            const dist = Math.sqrt(distSq);
            const push = minDist - dist;
            px += (dx / dist) * push;
            py += (dy / dist) * push;
          } else {
            py += minDist;
          }
          iterHit = true;
          collided = true;
        }
        continue;
      }

      if (c.t === 'o') {
        if (px < c.x0 - r || px > c.x1 + r || py < c.y0 - r || py > c.y1 + r) continue;
        const dx = px - c.cx;
        const dy = py - c.cy;
        const lx = dx * c.ca + dy * c.sa;
        const ly = -dx * c.sa + dy * c.ca;
        const clx = Math.max(-c.hw, Math.min(c.hw, lx));
        const cly = Math.max(-c.hh, Math.min(c.hh, ly));
        const dlx = lx - clx;
        const dly = ly - cly;
        const distSq = dlx * dlx + dly * dly;

        if (distSq > EPS_SQ) {
          if (distSq < r * r) {
            const dist = Math.sqrt(distSq);
            const push = r - dist;
            const plx = (dlx / dist) * push;
            const ply = (dly / dist) * push;
            px += plx * c.ca - ply * c.sa;
            py += plx * c.sa + ply * c.ca;
            iterHit = true;
            collided = true;
          }
        } else {
          // Środek okręgu znajduje się wewnątrz OBB — wypchnij po najkrótszej osi wyjścia
          const penX = c.hw - Math.abs(lx);
          const penY = c.hh - Math.abs(ly);
          let plx = 0;
          let ply = 0;
          if (penX < penY) {
            plx = (lx >= 0 ? 1 : -1) * (penX + r);
          } else {
            ply = (ly >= 0 ? 1 : -1) * (penY + r);
          }
          px += plx * c.ca - ply * c.sa;
          py += plx * c.sa + ply * c.ca;
          iterHit = true;
          collided = true;
        }
        continue;
      }

      if (c.t === 's') {
        if (px < c.x0 - r || px > c.x1b + r || py < c.y0 - r || py > c.y1b + r) continue;
        const vx = c.x2 - c.x1;
        const vy = c.y2 - c.y1;
        const lenSq = vx * vx + vy * vy;
        const t = lenSq > EPS_SQ ? Math.max(0, Math.min(1, ((px - c.x1) * vx + (py - c.y1) * vy) / lenSq)) : 0;
        const qx = c.x1 + vx * t;
        const qy = c.y1 + vy * t;
        const dx = px - qx;
        const dy = py - qy;
        const minDist = c.half + r;
        const distSq = dx * dx + dy * dy;
        if (distSq < minDist * minDist) {
          if (distSq > EPS_SQ) {
            const dist = Math.sqrt(distSq);
            const push = minDist - dist;
            px += (dx / dist) * push;
            py += (dy / dist) * push;
          } else if (lenSq > EPS_SQ) {
            const len = Math.sqrt(lenSq);
            px += (-vy / len) * minDist;
            py += (vx / len) * minDist;
          } else {
            py += minDist;
          }
          iterHit = true;
          collided = true;
        }
      }
    }

    if (!iterHit) break;
  }

  return { x: px, y: py, collided };
}

/**
 * Zwraca `true`, jeśli `resolvePos(x, y, radius)` przesuwa punkt o więcej niż `0.75 px`.
 */
export function isPointBlocked(x, y, radius, resolvePos) {
  if (typeof resolvePos !== 'function') return false;
  const res = resolvePos(x, y, radius);
  if (!res) return false;
  const dx = res.x - x;
  const dy = res.y - y;
  return dx * dx + dy * dy > BLOCKED_DISPLACEMENT_SQ;
}

/**
 * Jeśli `(goalX, goalY)` jest wolne, zwraca `{ x: goalX, y: goalY, snapped: false }`.
 * Jeśli kliknięto wewnątrz przeszkody, szuka najbliższego przejezdnego punktu na zewnątrz
 * (promienie 4–44 px, zaczynając w kierunku powrotnym do `(fromX, fromY)` i dookoła przeszkody).
 * Zwraca `{ x, y, snapped: true }` lub `null`, jeśli nigdzie w zasięgu nie ma miejsca.
 */
export function snapTargetToWalkable(goalX, goalY, fromX, fromY, radius, resolvePos) {
  if (!isPointBlocked(goalX, goalY, radius, resolvePos)) {
    return { x: goalX, y: goalY, snapped: false };
  }

  const dx = fromX - goalX;
  const dy = fromY - goalY;
  const baseAngle = dx * dx + dy * dy > EPS_SQ ? Math.atan2(dy, dx) : 0;
  const angleStep = (Math.PI * 2) / SNAP_ANGLE_STEPS;
  const halfSteps = Math.floor(SNAP_ANGLE_STEPS / 2);

  for (let dist = SNAP_MIN_RADIUS; dist <= SNAP_MAX_RADIUS; dist += SNAP_RADIUS_STEP) {
    // Najpierw bezpośrednio w kierunku postaci (od strony gracza)
    const cx0 = goalX + Math.cos(baseAngle) * dist;
    const cy0 = goalY + Math.sin(baseAngle) * dist;
    if (!isPointBlocked(cx0, cy0, radius, resolvePos)) {
      return { x: cx0, y: cy0, snapped: true };
    }

    // Następnie symetrycznie na boki dookoła przeszkody
    for (let k = 1; k <= halfSteps; k++) {
      const aPlus = baseAngle + k * angleStep;
      const px1 = goalX + Math.cos(aPlus) * dist;
      const py1 = goalY + Math.sin(aPlus) * dist;
      if (!isPointBlocked(px1, py1, radius, resolvePos)) {
        return { x: px1, y: py1, snapped: true };
      }

      if (k < halfSteps || SNAP_ANGLE_STEPS % 2 !== 0) {
        const aMinus = baseAngle - k * angleStep;
        const px2 = goalX + Math.cos(aMinus) * dist;
        const py2 = goalY + Math.sin(aMinus) * dist;
        if (!isPointBlocked(px2, py2, radius, resolvePos)) {
          return { x: px2, y: py2, snapped: true };
        }
      }
    }
  }

  return null;
}

/**
 * Sprawdza prostą linię wzroku między `(x0, y0)` a `(x1, y1)` próbkując co `step` px.
 */
function hasLineOfSight(x0, y0, x1, y1, radius, resolvePos, step = DEFAULT_LOS_STEP) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  if (dist <= EPS) {
    return !isPointBlocked(x1, y1, radius, resolvePos);
  }
  const steps = Math.max(1, Math.ceil(dist / step));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (isPointBlocked(x0 + dx * t, y0 + dy * t, radius, resolvePos)) {
      return false;
    }
  }
  return true;
}

const NEIGHBOR_DIRS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, 1, SQRT2],
  [-1, -1, SQRT2],
];

/**
 * Wyznacza ścieżkę dla click-to-move z `(startX, startY)` do `(goalX, goalY)`.
 * 1) Szybki test linii wzroku (co 4 px): jeśli droga jest czysta, zwraca `[{ x: goalX, y: goalY }]`.
 * 2) Lekki A* na lokalnej siatce 8-kierunkowej (bez ścinania narożników) + wygładzanie line-of-sight.
 * 3) Jeśli cel jest odcięty lub zablokowany, zwraca `[]`.
 */
export function findPath(startX, startY, goalX, goalY, radius, resolvePos, options = {}) {
  const losStep = options.losStep > 0 ? options.losStep : DEFAULT_LOS_STEP;

  // Cel zablokowany — brak ścieżki
  if (isPointBlocked(goalX, goalY, radius, resolvePos)) {
    return [];
  }

  // Szybka ścieżka bez przeszkód (~0 ms)
  if (hasLineOfSight(startX, startY, goalX, goalY, radius, resolvePos, losStep)) {
    return [{ x: goalX, y: goalY }];
  }

  const cellSize = options.cellSize > 0 ? options.cellSize : DEFAULT_CELL_SIZE;
  const padding = options.padding >= 0 ? options.padding : DEFAULT_GRID_PADDING;
  const maxNodes = options.maxNodes > 0 ? options.maxNodes : DEFAULT_MAX_NODES;

  // Wyrównaj siatkę tak, aby (goalX, goalY) leżało dokładnie na węźle (goalCol, goalRow)
  const rawMinX = Math.min(startX, goalX) - padding;
  const rawMinY = Math.min(startY, goalY) - padding;
  const rawMaxX = Math.max(startX, goalX) + padding;
  const rawMaxY = Math.max(startY, goalY) + padding;

  const goalCol = Math.max(0, Math.ceil((goalX - rawMinX) / cellSize));
  const goalRow = Math.max(0, Math.ceil((goalY - rawMinY) / cellSize));
  const originX = goalX - goalCol * cellSize;
  const originY = goalY - goalRow * cellSize;

  const cols = Math.max(goalCol + 1, Math.ceil((rawMaxX - originX) / cellSize) + 1);
  const rows = Math.max(goalRow + 1, Math.ceil((rawMaxY - originY) / cellSize) + 1);
  const totalCells = cols * rows;
  if (totalCells <= 0 || totalCells > MAX_GRID_CELLS) {
    return [];
  }

  const clampCol = (c) => (c < 0 ? 0 : c >= cols ? cols - 1 : c);
  const clampRow = (r) => (r < 0 ? 0 : r >= rows ? rows - 1 : r);

  const startCol = clampCol(Math.round((startX - originX) / cellSize));
  const startRow = clampRow(Math.round((startY - originY) / cellSize));
  const startIdx = startRow * cols + startCol;
  const goalIdx = goalRow * cols + goalCol;

  if (startIdx === goalIdx) {
    return [{ x: goalX, y: goalY }];
  }

  // Leniwa pamięć podręczna na siatce o połowę gęstszej: węzły i środki krawędzi między nimi.
  // Bez środków krawędzi ścieżka przeskakiwała cienkie przeszkody (płot jest węższy niż komórka).
  // 0 = nieznane, 1 = wolne, -1 = zablokowane
  const fineCols = cols * 2 - 1;
  const fineRows = rows * 2 - 1;
  const half = cellSize / 2;
  const walkable = new Int8Array(fineCols * fineRows);
  const isFree = (fc, fr) => {
    if (fc < 0 || fc >= fineCols || fr < 0 || fr >= fineRows) return false;
    const idx = fr * fineCols + fc;
    if (walkable[idx] === 0) {
      walkable[idx] = isPointBlocked(originX + fc * half, originY + fr * half, radius, resolvePos) ? -1 : 1;
    }
    return walkable[idx] === 1;
  };
  const canStep = (c, r, dc, dr) => isFree(c * 2 + dc, r * 2 + dr) && isFree((c + dc) * 2, (r + dr) * 2);

  const gScore = new Float32Array(totalCells);
  gScore.fill(Infinity);
  const cameFrom = new Int32Array(totalCells);
  cameFrom.fill(-1);
  const closed = new Uint8Array(totalCells);

  // Binarny min-heap dla kolejki priorytetowej A*
  const heapIdx = [];
  const heapF = [];

  const heapPush = (idx, f) => {
    let i = heapIdx.length;
    heapIdx.push(idx);
    heapF.push(f);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heapF[parent] <= f) break;
      heapIdx[i] = heapIdx[parent];
      heapF[i] = heapF[parent];
      i = parent;
    }
    heapIdx[i] = idx;
    heapF[i] = f;
  };

  const heapPop = () => {
    const top = heapIdx[0];
    const lastIdx = heapIdx.pop();
    const lastF = heapF.pop();
    const len = heapIdx.length;
    if (len > 0) {
      let i = 0;
      while (true) {
        const left = (i << 1) + 1;
        const right = left + 1;
        let smallest = i;
        let smallestF = lastF;
        if (left < len && heapF[left] < smallestF) {
          smallest = left;
          smallestF = heapF[left];
        }
        if (right < len && heapF[right] < smallestF) {
          smallest = right;
        }
        if (smallest === i) break;
        heapIdx[i] = heapIdx[smallest];
        heapF[i] = heapF[smallest];
        i = smallest;
      }
      heapIdx[i] = lastIdx;
      heapF[i] = lastF;
    }
    return top;
  };

  const heuristic = (c, r) => {
    const dx = Math.abs(c - goalCol);
    const dy = Math.abs(r - goalRow);
    return (dx > dy ? dx : dy) + (SQRT2 - 1) * (dx < dy ? dx : dy);
  };

  // Start: tylko węzły, do których z miejsca postaci da się dojść w linii prostej
  for (let ring = 0; ring <= 2 && heapIdx.length === 0; ring++) {
    for (let dr = -ring; dr <= ring; dr++) {
      for (let dc = -ring; dc <= ring; dc++) {
        const c = startCol + dc;
        const r = startRow + dr;
        if (c < 0 || c >= cols || r < 0 || r >= rows || !isFree(c * 2, r * 2)) continue;
        const nx = originX + c * cellSize;
        const ny = originY + r * cellSize;
        if (!hasLineOfSight(startX, startY, nx, ny, radius, resolvePos, losStep)) continue;
        const idx = r * cols + c;
        gScore[idx] = Math.hypot(nx - startX, ny - startY) / cellSize;
        heapPush(idx, gScore[idx] + heuristic(c, r));
      }
    }
  }

  let expanded = 0;
  let found = false;
  let nearestIdx = -1;
  let nearestH = Infinity;

  while (heapIdx.length > 0 && expanded < maxNodes) {
    const current = heapPop();
    if (closed[current]) continue;
    if (current === goalIdx) {
      found = true;
      break;
    }

    closed[current] = 1;
    expanded++;

    const curRow = Math.floor(current / cols);
    const curCol = current - curRow * cols;
    const curG = gScore[current];
    const curH = heuristic(curCol, curRow);
    if (curH < nearestH) {
      nearestH = curH;
      nearestIdx = current;
    }

    for (let d = 0; d < 8; d++) {
      const dc = NEIGHBOR_DIRS[d][0];
      const dr = NEIGHBOR_DIRS[d][1];
      const nc = curCol + dc;
      const nr = curRow + dr;

      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const nIdx = nr * cols + nc;
      if (closed[nIdx]) continue;

      if (dc === 0 || dr === 0) {
        if (!canStep(curCol, curRow, dc, dr)) continue;
      } else if (
        // Na ukos tylko wtedy, gdy wolne są obie drogi dookoła: bez ścinania rogów i przechodzenia przez płot
        !canStep(curCol, curRow, dc, 0) || !canStep(curCol, curRow, 0, dr) ||
        !canStep(nc, curRow, 0, dr) || !canStep(curCol, nr, dc, 0)
      ) {
        continue;
      }

      const tentativeG = curG + NEIGHBOR_DIRS[d][2];
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentativeG;
        heapPush(nIdx, tentativeG + heuristic(nc, nr));
      }
    }
  }

  // Bez pełnej drogi: na życzenie prowadź do najbliższego osiągalnego miejsca, o ile to coś daje
  let endIdx = goalIdx;
  if (!found) {
    if (!options.allowPartial || nearestIdx < 0 || nearestH > heuristic(startCol, startRow) - 2) return [];
    endIdx = nearestIdx;
  }

  // Odtworzenie surowej ścieżki od startu do celu
  const rev = [];
  let cur = endIdx;
  while (cur !== -1) {
    if (cur === goalIdx) {
      rev.push({ x: goalX, y: goalY });
    } else {
      const r = Math.floor(cur / cols);
      const c = cur - r * cols;
      rev.push({ x: originX + c * cellSize, y: originY + r * cellSize });
    }
    cur = cameFrom[cur];
  }
  rev.reverse();

  // Wygładzanie ścieżki przez line-of-sight (usuwanie zbędnych punktów pośrednich)
  const raw = [{ x: startX, y: startY }, ...rev];
  const smoothed = [];
  let anchorIdx = 0;

  while (anchorIdx < raw.length - 1) {
    const anchor = raw[anchorIdx];
    let nextIdx = anchorIdx + 1;
    for (let j = raw.length - 1; j > anchorIdx + 1; j--) {
      if (hasLineOfSight(anchor.x, anchor.y, raw[j].x, raw[j].y, radius, resolvePos, losStep)) {
        nextIdx = j;
        break;
      }
    }
    smoothed.push(raw[nextIdx]);
    anchorIdx = nextIdx;
  }

  return smoothed;
}

/**
 * Wyznacza relację głębi między budynkiem `b` a bytem niebędącym budynkiem `e`.
 * Zwraca: -1 jeśli budynek przed bytem, +1 jeśli byt przed budynkiem, 0 jeśli brak nakładania.
 */
function compareBuildingAndEntity(b, e) {
  if (b.kind === 'rect') {
    const dx = e.x - b.x;
    const dy = e.y - b.y;
    const ca = Math.cos(b.angle);
    const sa = Math.sin(b.angle);
    const lx = dx * ca + dy * sa;
    const ly = -dx * sa + dy * ca;
    const hw = Math.floor(b.w / 2);
    const hd = Math.floor(b.d / 2);

    if (Math.abs(lx) > hw + BUILDING_SORT_MARGIN_X || Math.abs(ly) > hd + BUILDING_SORT_MARGIN_Y) {
      return 0;
    }
    return ly >= hd - BUILDING_FRONT_EPS ? -1 : 1;
  }

  const radius = b.r || b.colliderR || 0;
  if (Math.abs(e.x - b.x) > radius + ROUND_BUILDING_SORT_MARGIN || Math.abs(e.y - b.y) > radius + ROUND_BUILDING_SORT_MARGIN) {
    return 0;
  }
  return e.y >= b.y ? -1 : 1;
}

/** Sortuje byty topologicznie (algorytm Kahna z priorytetem sortY i bezpiecznym rozbijaniem cykli). */
function sortEntitiesByDepth(entities) {
  const n = entities.length;
  if (n <= 1) return entities;

  // Wstępne deterministyczne sortowanie po sortY jako baza dla kolejki priorytetowej
  entities.sort((a, b) => a.sortY - b.sortY);

  const adj = Array.from({ length: n }, () => []);
  const inDegree = new Int32Array(n);

  const addEdge = (from, to) => {
    adj[from].push(to);
    inDegree[to]++;
  };

  for (let i = 0; i < n; i++) {
    const a = entities[i];
    for (let j = i + 1; j < n; j++) {
      const b = entities[j];

      if (a.type === 'building' && b.type === 'building') {
        if (a.b.y <= b.b.y) addEdge(i, j);
        else addEdge(j, i);
      } else if (a.type === 'building') {
        const cmp = compareBuildingAndEntity(a.b, b);
        if (cmp < 0) addEdge(i, j);
        else if (cmp > 0) addEdge(j, i);
      } else if (b.type === 'building') {
        const cmp = compareBuildingAndEntity(b.b, a);
        if (cmp < 0) addEdge(j, i);
        else if (cmp > 0) addEdge(i, j);
      } else if (Math.abs(a.x - b.x) <= ENTITY_OVERLAP_X && Math.abs(a.y - b.y) <= ENTITY_OVERLAP_Y) {
        addEdge(i, j);
      }
    }
  }

  const visited = new Uint8Array(n);
  const ordered = new Array(n);

  for (let outIdx = 0; outIdx < n; outIdx++) {
    // Wybierz pierwszy nieodwiedzony węzeł o inDegree === 0 (entities są już posortowane po sortY)
    let pick = -1;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && inDegree[i] === 0) {
        pick = i;
        break;
      }
    }

    // Fallback w razie cyklu: wybierz nieodwiedzony węzeł o najmniejszym sortY
    if (pick === -1) {
      for (let i = 0; i < n; i++) {
        if (!visited[i]) {
          pick = i;
          break;
        }
      }
    }

    visited[pick] = 1;
    ordered[outIdx] = entities[pick];

    const neighbors = adj[pick];
    for (let k = 0; k < neighbors.length; k++) {
      inDegree[neighbors[k]]--;
    }
  }

  return ordered;
}

/**
 * Renderuje wszystkie widoczne byty świata w poprawnej kolejności głębi:
 * 1) Warstwa naziemna (budynki, obiekty podwórza, pnie drzew, rodzina) — sortowana topologicznie.
 * 2) Warstwa koron drzew nad głowami postaci — z prześwitywaniem, gdy rodzina przechodzi pod koroną.
 */
export function renderWorldEntities(ctx, scene, camX, camY, viewW, viewH) {
  const {
    buildings = [],
    props = [],
    trees = [],
    family = [],
    variant,
    isBuildingVisible,
    drawBuilding,
    isTreeVisible,
    drawTreeTrunk,
    drawTreeCrown,
    isUnderTreeCrown,
    drawCharacter,
    drawProp = (c, p) => p.draw(c),
    drawCanopy = null
  } = scene;

  const entities = [];
  const visibleTrees = [];

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (isBuildingVisible(b, camX, camY, viewW, viewH)) {
      entities.push({ type: 'building', b, x: b.x, y: b.y, sortY: b.y });
    }
  }

  const minPropX = camX - PROP_CULL_MARGIN;
  const maxPropX = camX + viewW + PROP_CULL_MARGIN;
  const minPropY = camY - PROP_CULL_MARGIN;
  const maxPropY = camY + viewH + PROP_CULL_MARGIN;

  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (p.x > minPropX && p.x < maxPropX && p.y > minPropY && p.y < maxPropY) {
      entities.push({ type: 'prop', p, x: p.x, y: p.y, sortY: p.sortY !== undefined ? p.sortY : p.y });
    }
  }

  for (let i = 0; i < trees.length; i++) {
    const t = trees[i];
    if (isTreeVisible(t, camX, camY, viewW, viewH)) {
      if (!t.baked) visibleTrees.push(t); // korony drzew leśnych są w gotowym buforze chunka
      entities.push({ type: 'trunk', t, x: t.x, y: t.y, sortY: t.y });
    }
  }

  for (let i = 0; i < family.length; i++) {
    const ch = family[i];
    if (ch.isHidden) continue; // Dziecko w środku auta albo szopy
    entities.push({ type: 'family', ch, x: ch.x, y: ch.y, sortY: ch.y });
  }

  const sorted = sortEntitiesByDepth(entities);

  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i];
    if (item.type === 'building') {
      drawBuilding(ctx, item.b, 0, 0);
    } else if (item.type === 'prop') {
      drawProp(ctx, item.p);
    } else if (item.type === 'trunk') {
      drawTreeTrunk(ctx, item.t);
    } else {
      drawCharacter(ctx, item.ch, variant);
    }
  }

  // Warstwa koron drzew nad głowami (posortowana po t.y)
  visibleTrees.sort((a, b) => a.y - b.y);
  for (let i = 0; i < visibleTrees.length; i++) {
    const t = visibleTrees[i];
    let underCrown = false;
    for (let f = 0; f < family.length; f++) {
      if (isUnderTreeCrown(t, family[f].x, family[f].y)) {
        underCrown = true;
        break;
      }
    }
    drawTreeCrown(ctx, t, underCrown ? CANOPY_OCCLUDE_ALPHA : 1);
  }
  if (drawCanopy) drawCanopy(ctx);
}
