// engine.js — silnik kolizji (koła, OBB, odcinki) z iteracyjnym wypychaniem i ślizgiem po ścianach
// oraz jednolity renderer bytów z sortowaniem głębi (topologiczny DAG + warstwa koron drzew).
// Separacja odpowiedzialności:
// - Data/Geometry: makeCircle(), makeObb(), makeSegment()
// - Physics/Logic: hitsCollider(), resolveCollision()
// - Renderer:      renderWorldEntities() (wyłącznie odczyt stanu)

const MAX_RESOLVE_ITERATIONS = 4;
const EPS = 1e-6;
const EPS_SQ = EPS * EPS;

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
    drawCharacter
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
      visibleTrees.push(t);
      entities.push({ type: 'trunk', t, x: t.x, y: t.y, sortY: t.y });
    }
  }

  for (let i = 0; i < family.length; i++) {
    const ch = family[i];
    entities.push({ type: 'family', ch, x: ch.x, y: ch.y, sortY: ch.y });
  }

  const sorted = sortEntitiesByDepth(entities);

  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i];
    if (item.type === 'building') {
      drawBuilding(ctx, item.b, 0, 0);
    } else if (item.type === 'prop') {
      item.p.draw(ctx);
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
}
