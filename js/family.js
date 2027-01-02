// family.js — stan 3-osobowej rodziny, ruch orszaku oraz 3 autorskie mikro-warianty sylwetek (Wariant A ~8 px).
// Separacja odpowiedzialności:
// - State: createFamily()
// - Logic: updateFamily(), updateFacing()
// - View:  drawCharacter() (wyłącznie odczyt stanu)

export const PLAYER_R = 1.5;              // promień kolizji lidera (px)
export const FOLLOWER_R = 1.4;            // promień kolizji podążających (px)
export const FAMILY_SPEED = 28;           // prędkość marszu lidera (px/s)
export const FOLLOWER_SPEED_SCALE = 0.96; // lekko niższa prędkość podążających
export const FOLLOWER_CATCHUP_SCALE = 1.22; // przyspieszenie doganiania przy dużym dystansie
export const FOLLOWER_LAG_RATIO = 3.5;    // próg dystansu (krotność desired) włączający doganianie do lidera
export const FOLLOWER_STUCK_RATIO = 0.25; // próg postępu ruchu poniżej którego włącza się omijanie narożnika
export const FOLLOWER_MOVE_EPS = 0.01;    // minimalne przesunięcie uznawane za ruch (px)
export const MOTHER_FOLLOW_DIST = 6;      // dystans podążania Matki (px)
export const CHILD_FOLLOW_DIST = 5;       // dystans podążania Dziecka (px)
export const ADULT_WALK_RATE = 10;        // tempo cyklu kroku dorosłych
export const CHILD_WALK_RATE = 12.5;      // tempo cyklu kroku dziecka

export const FAMILY_VARIANT_COUNT = 3;
export const DEFAULT_FAMILY_VARIANT = 1;

// Parametry śladu lidera i stabilnego omijania przeszkód
const TRAIL_SAMPLE_DIST = 3;            // odstęp zapisu punktów śladu lidera (px)
const TRAIL_MAX_POINTS = 80;            // maksymalna liczba punktów historii ścieżki
const TRAIL_LOOKAHEAD = 5;              // dystans wyprzedzenia wzdłuż śladu (px)
const TRAIL_SEARCH_WINDOW = 14;         // okno wyszukiwania najbliższego segmentu śladu
const TRAIL_REJOIN_DIST = 22;           // dystans od okna wymuszający pełne wyszukanie na śladzie
const FOLLOWER_STOP_TOLERANCE = 1.0;    // tolerancja domknięcia szyku po zatrzymaniu lidera (px)
const FOLLOWER_MOVE_TOLERANCE = 0.4;    // tolerancja pozycji podczas marszu (px)
const FOLLOWER_AVOID_DURATION = 0.35;   // czas podtrzymania kierunku obejścia narożnika (s)
const FOLLOWER_FAR_DIST = 65;           // dystans od lidera uruchamiający awaryjne recovery (px)
const FOLLOWER_STUCK_RECOVERY_SEC = 1.5;// czas utknięcia przed recovery na ślad (s)
const GEOM_EPS = 1e-6;

const VARIANT_LABELS = {
  1: 'Wariant 1',
  2: 'Wariant 2',
  3: 'Wariant 3'
};

// Cienie pod stopami (elipsy 4–5 px szerokości, zgodne z kierunkiem światła)
const SHADOW_SOFT = 'rgba(0,0,0,0.38)';
const SHADOW_CONTACT = 'rgba(0,0,0,0.50)';
const SHADOW_ANGLE = -0.35;
const SHADOW_ADULT_RX = 2.5; // szerokość 5 px
const SHADOW_ADULT_RY = 1.2;
const SHADOW_CHILD_RX = 2.0; // szerokość 4 px
const SHADOW_CHILD_RY = 1.0;

// Wspólne detale palety (zgodne ze STYLE_GUIDE.md)
const OUTLINE_DARK = '#1a1916';
const VISOR_DARK = '#241e16';
const FRAME_METAL = '#9a9484';
const SATCHEL_TAN = '#9c8d6b';
const SATCHEL_STRAP = '#4a3d2d';
const CHILD_BRIGHT_MUSTARD = '#cfa34a';

/** Zwraca etykietę aktywnego wariantu do wyświetlenia obok wersji gry. */
export function getVariantLabel(variant) {
  return VARIANT_LABELS[variant] || VARIANT_LABELS[DEFAULT_FAMILY_VARIANT];
}

/** Tworzy początkowy stan 3-osobowej rodziny (Ojciec, Matka, Dziecko) wokół punktu startowego. */
export function createFamily(startX, startY) {
  return [
    {
      role: 'father', x: startX, y: startY, facing: 'up', walkPhase: 0, isMoving: false,
      trail: [{ x: startX, y: startY }], hasMoved: false,
      jacket: '#4f5a3f', jacketShade: '#39422d', pants: '#2c2f30', boots: '#1b1c1c',
      skin: '#c9a180', hair: '#3a2b20', cap: '#383024',
      pack: '#876d49', packShade: '#5e482e', packTrim: '#754632', scale: 'adult'
    },
    {
      role: 'mother', x: startX - 6, y: startY + 5, facing: 'up', walkPhase: 1.4, isMoving: false,
      trailIndex: 0, avoidSign: 0, avoidTimer: 0, stuckTimer: 0,
      jacket: '#6e4342', jacketShade: '#4e2d2d', pants: '#404b54', boots: '#23201e',
      skin: '#d1ab8c', hair: '#2a201b', hood: '#5a3534',
      pack: '#7c765a', packShade: '#54503c', scale: 'adult'
    },
    {
      role: 'child', x: startX + 6, y: startY + 6, facing: 'up', walkPhase: 2.6, isMoving: false,
      trailIndex: 0, avoidSign: 0, avoidTimer: 0, stuckTimer: 0,
      jacket: '#a8833e', jacketShade: '#7a5d29', pants: '#2d3236', boots: '#1c1d1e',
      skin: '#d6b296', hair: '#261e18',
      pack: '#614d38', packShade: '#423324', scale: 'child'
    }
  ];
}

/** Wyznacza kierunek patrzenia postaci na podstawie wektora ruchu. */
export function updateFacing(ch, dx, dy) {
  if (Math.abs(dx) > Math.abs(dy) * 1.1) ch.facing = dx >= 0 ? 'right' : 'left';
  else ch.facing = dy >= 0 ? 'down' : 'up';
}

/** Upewnia się, że lider ma zainicjalizowaną tablicę śladu. */
function ensureLeadTrail(lead) {
  if (!Array.isArray(lead.trail) || lead.trail.length === 0) {
    lead.trail = [{ x: lead.x, y: lead.y }];
  }
  if (typeof lead.hasMoved !== 'boolean') {
    lead.hasMoved = lead.trail.length > 1;
  }
}

/** Upewnia się, że podążający ma zainicjalizowane pola śledzenia śladu i omijania. */
function ensureFollowerState(follower) {
  if (typeof follower.trailIndex !== 'number') follower.trailIndex = 0;
  if (typeof follower.avoidSign !== 'number') follower.avoidSign = 0;
  if (typeof follower.avoidTimer !== 'number') follower.avoidTimer = 0;
  if (typeof follower.stuckTimer !== 'number') follower.stuckTimer = 0;
}

/** Dopisuje bieżącą pozycję lidera do śladu po przebyciu progu TRAIL_SAMPLE_DIST. */
function appendTrailPoint(lead, family) {
  const trail = lead.trail;
  const last = trail[trail.length - 1];
  if (Math.hypot(lead.x - last.x, lead.y - last.y) < TRAIL_SAMPLE_DIST) return;

  trail.push({ x: lead.x, y: lead.y });
  if (trail.length > TRAIL_MAX_POINTS) {
    trail.shift();
    for (let i = 1; i < family.length; i++) {
      if (family[i].trailIndex > 0) family[i].trailIndex -= 1;
    }
  }
}

/** Buduje polilinię ścieżki wraz ze skumulowanymi długościami odcinków (włącznie z bieżącą pozycją lidera). */
function buildTrailPolyline(lead) {
  const points = lead.trail.slice();
  const last = points[points.length - 1];
  if (Math.hypot(lead.x - last.x, lead.y - last.y) > FOLLOWER_MOVE_EPS) {
    points.push({ x: lead.x, y: lead.y });
  }

  const cumLen = new Array(points.length);
  cumLen[0] = 0;
  for (let i = 1; i < points.length; i++) {
    cumLen[i] = cumLen[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return { points, cumLen, totalLen: cumLen[points.length - 1] };
}

/** Zwraca punkt na polilinii w zadanej odległości łukowej `targetS` od początku śladu. */
function samplePolylineAt(points, cumLen, targetS) {
  const n = points.length;
  if (n <= 1 || targetS <= 0) {
    return { x: points[0].x, y: points[0].y, segIdx: 0 };
  }
  const totalLen = cumLen[n - 1];
  if (targetS >= totalLen) {
    return { x: points[n - 1].x, y: points[n - 1].y, segIdx: n - 2 };
  }

  for (let i = 0; i < n - 1; i++) {
    if (cumLen[i + 1] >= targetS) {
      const segLen = cumLen[i + 1] - cumLen[i];
      const t = segLen > GEOM_EPS ? (targetS - cumLen[i]) / segLen : 0;
      return {
        x: points[i].x + (points[i + 1].x - points[i].x) * t,
        y: points[i].y + (points[i + 1].y - points[i].y) * t,
        segIdx: i
      };
    }
  }
  return { x: points[n - 1].x, y: points[n - 1].y, segIdx: n - 2 };
}

/** Rzutuje punkt (px, py) na segmenty polilinii w zakresie [startSeg, endSeg], preferując nowszy segment przy nakładaniu śladu. */
function projectOnPolyline(points, cumLen, px, py, startSeg, endSeg) {
  const lastSeg = points.length - 2;
  if (lastSeg < 0) {
    return { s: 0, dist: Math.hypot(points[0].x - px, points[0].y - py), segIdx: 0 };
  }
  const from = Math.max(0, Math.min(startSeg, lastSeg));
  const to = Math.max(from, Math.min(endSeg, lastSeg));

  let bestDist = Infinity;
  let bestS = cumLen[from];
  let bestSeg = from;

  for (let i = from; i <= to; i++) {
    const ax = points[i].x;
    const ay = points[i].y;
    const bx = points[i + 1].x;
    const by = points[i + 1].y;
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    const len = Math.sqrt(lenSq);
    const t = lenSq > GEOM_EPS ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq)) : 0;
    const cx = ax + abx * t;
    const cy = ay + aby * t;
    const d = Math.hypot(px - cx, py - cy);
    const s = cumLen[i] + len * t;
    if (d < bestDist - 0.5 || (Math.abs(d - bestDist) <= 0.5 && s > bestS)) {
      bestDist = d;
      bestS = s;
      bestSeg = i;
    }
  }

  return { s: bestS, dist: bestDist, segIdx: bestSeg };
}

/** Wyznacza bezpieczny punkt na śladzie lidera dla awaryjnego recovery bardzo oddalonego podążającego. */
function findSafeTrailRecovery(points, goalPt, resolvePos) {
  const candidates = [goalPt];
  for (let i = Math.min(goalPt.segIdx, points.length - 1); i >= 0; i--) {
    candidates.push({ x: points[i].x, y: points[i].y, segIdx: i });
  }
  for (const pt of candidates) {
    const resolved = resolvePos(pt.x, pt.y, FOLLOWER_R);
    if (!resolved.collided) {
      return { x: resolved.x, y: resolved.y, segIdx: pt.segIdx };
    }
  }
  const fallback = resolvePos(goalPt.x, goalPt.y, FOLLOWER_R);
  return { x: fallback.x, y: fallback.y, segIdx: goalPt.segIdx };
}

/**
 * Aktualizuje ruch lidera oraz orszaku rodziny po śladzie lidera z kolizjami i stabilnym omijaniem przeszkód.
 * @param {number} pace w biegu ponad 1, żeby reszta nadążyła za prowadzącym
 */
export function updateFamily(family, mx, my, dt, resolvePos, pace = 1) {
  const moving = mx !== 0 || my !== 0;
  const lead = family[0];
  ensureLeadTrail(lead);

  if (moving) {
    const prevX = lead.x;
    const prevY = lead.y;
    const nx = lead.x + mx * FAMILY_SPEED * dt;
    const ny = lead.y + my * FAMILY_SPEED * dt;
    const resolvedLead = resolvePos(nx, ny, PLAYER_R);
    lead.x = resolvedLead.x;
    lead.y = resolvedLead.y;

    if (Math.hypot(lead.x - prevX, lead.y - prevY) > FOLLOWER_MOVE_EPS) {
      lead.hasMoved = true;
      appendTrailPoint(lead, family);
    }

    lead.isMoving = true;
    lead.walkPhase += dt * ADULT_WALK_RATE;
    updateFacing(lead, mx, my);
  } else {
    lead.isMoving = false;
    if (!lead.hasMoved) {
      for (let i = 1; i < family.length; i++) family[i].isMoving = false;
      return false;
    }
  }

  const { points, cumLen, totalLen } = buildTrailPolyline(lead);
  const lastSeg = Math.max(0, points.length - 2);
  let anyMoving = lead.isMoving;

  for (let i = 1; i < family.length; i++) {
    const follower = family[i];
    ensureFollowerState(follower);

    const desired = i === 1 ? MOTHER_FOLLOW_DIST : CHILD_FOLLOW_DIST;
    const backDist = i === 1 ? MOTHER_FOLLOW_DIST : MOTHER_FOLLOW_DIST + CHILD_FOLLOW_DIST;
    const goalS = Math.max(0, totalLen - backDist);
    const remainingDist = Math.max(0, backDist - totalLen);
    const goalPt = samplePolylineAt(points, cumLen, goalS);

    const distToGoal = Math.hypot(goalPt.x - follower.x, goalPt.y - follower.y);
    const stopThreshold = remainingDist + (moving ? FOLLOWER_MOVE_TOLERANCE : FOLLOWER_STOP_TOLERANCE);

    if (distToGoal <= stopThreshold) {
      follower.isMoving = false;
      follower.stuckTimer = 0;
      follower.avoidTimer = 0;
      follower.avoidSign = 0;
      follower.trailIndex = Math.min(goalPt.segIdx, lastSeg);
      continue;
    }

    // Rzut pozycji podążającego na lokalne okno śladu (zapobiega ścinaniu przeszkód na pętlach)
    let proj = projectOnPolyline(
      points,
      cumLen,
      follower.x,
      follower.y,
      follower.trailIndex - 2,
      follower.trailIndex + TRAIL_SEARCH_WINDOW
    );
    if (proj.dist > TRAIL_REJOIN_DIST && points.length > 1) {
      proj = projectOnPolyline(points, cumLen, follower.x, follower.y, 0, lastSeg);
    }
    follower.trailIndex = Math.min(proj.segIdx, lastSeg);

    // Wyznacz pośredni punkt na śladzie (carrot-on-a-stick) lub końcowy cel szyku
    const usingCarrot = points.length > 1 && goalS - proj.s > TRAIL_LOOKAHEAD;
    const steerTarget = usingCarrot
      ? samplePolylineAt(points, cumLen, Math.min(goalS, proj.s + TRAIL_LOOKAHEAD))
      : goalPt;

    const dx = steerTarget.x - follower.x;
    const dy = steerTarget.y - follower.y;
    const steerDist = Math.hypot(dx, dy);
    if (steerDist <= FOLLOWER_MOVE_EPS) {
      follower.isMoving = false;
      continue;
    }

    const vx = dx / steerDist;
    const vy = dy / steerDist;

    const distToLead = Math.hypot(lead.x - follower.x, lead.y - follower.y);
    const pathRemaining = Math.max(distToGoal - remainingDist, Math.max(0, goalS - proj.s));
    const lagging = pathRemaining > desired * FOLLOWER_LAG_RATIO || distToLead > backDist + desired * FOLLOWER_LAG_RATIO;
    const speedScale = lagging ? FOLLOWER_CATCHUP_SCALE : FOLLOWER_SPEED_SCALE;
    const maxStep = FAMILY_SPEED * speedScale * pace * dt;
    const step = usingCarrot ? maxStep : Math.min(Math.max(0, distToGoal - remainingDist), maxStep);

    if (step <= FOLLOWER_MOVE_EPS) {
      follower.isMoving = false;
      continue;
    }

    // Aktualizacja timera zapamiętanego kierunku obejścia narożnika
    if (follower.avoidTimer > 0) {
      follower.avoidTimer = Math.max(0, follower.avoidTimer - dt);
      if (follower.avoidTimer === 0) follower.avoidSign = 0;
    }

    let res = resolvePos(follower.x + vx * step, follower.y + vy * step, FOLLOWER_R);
    let moved = Math.hypot(res.x - follower.x, res.y - follower.y);

    // Jeśli aktywny jest kierunek obejścia i tor prosty wciąż lekko haczy, trzymaj wybrany bok bez oscylacji
    if (follower.avoidTimer > 0 && follower.avoidSign !== 0 && moved < step * 0.85) {
      const tx = -vy * follower.avoidSign;
      const ty = vx * follower.avoidSign;
      const bx = vx * 0.35 + tx * 0.65;
      const by = vy * 0.35 + ty * 0.65;
      const bmag = Math.hypot(bx, by);
      if (bmag > GEOM_EPS) {
        const resAvoid = resolvePos(follower.x + (bx / bmag) * step, follower.y + (by / bmag) * step, FOLLOWER_R);
        const avoidMoved = Math.hypot(resAvoid.x - follower.x, resAvoid.y - follower.y);
        if (avoidMoved > moved) {
          res = resAvoid;
          moved = avoidMoved;
        }
      }
    }

    // Gdy podążający zahaczy o narożnik, wybierz i zapamiętaj kierunek obejścia na krótki czas
    if (moved < step * FOLLOWER_STUCK_RATIO) {
      const resLeft = resolvePos(follower.x - vy * step, follower.y + vx * step, FOLLOWER_R);
      const resRight = resolvePos(follower.x + vy * step, follower.y - vx * step, FOLLOWER_R);
      const movedLeft = Math.hypot(resLeft.x - follower.x, resLeft.y - follower.y);
      const movedRight = Math.hypot(resRight.x - follower.x, resRight.y - follower.y);
      const distLeft = Math.hypot(steerTarget.x - resLeft.x, steerTarget.y - resLeft.y);
      const distRight = Math.hypot(steerTarget.x - resRight.x, steerTarget.y - resRight.y);

      let chosenSign = 0;
      let best = res;
      let bestMoved = moved;

      const preferLeft =
        movedLeft > movedRight + 0.05 ||
        (Math.abs(movedLeft - movedRight) <= 0.05 && distLeft <= distRight);

      if (preferLeft && movedLeft > moved) {
        chosenSign = 1;
        best = resLeft;
        bestMoved = movedLeft;
      } else if (!preferLeft && movedRight > moved) {
        chosenSign = -1;
        best = resRight;
        bestMoved = movedRight;
      }

      if (chosenSign !== 0) {
        res = best;
        moved = bestMoved;
        follower.avoidSign = chosenSign;
        follower.avoidTimer = FOLLOWER_AVOID_DURATION;
      }
    }

    // Detekcja długotrwałego utknięcia (brak postępu w stronę celu) i bezpieczne recovery na ślad lidera
    const distAfter = Math.hypot(steerTarget.x - res.x, steerTarget.y - res.y);
    const progress = steerDist - distAfter;
    if (moved < step * FOLLOWER_STUCK_RATIO || progress < step * FOLLOWER_STUCK_RATIO) {
      follower.stuckTimer += dt;
      if (follower.stuckTimer >= FOLLOWER_STUCK_RECOVERY_SEC) {
        if (distToLead > FOLLOWER_FAR_DIST) {
          const safePt = findSafeTrailRecovery(points, goalPt, resolvePos);
          res = { x: safePt.x, y: safePt.y };
          moved = Math.hypot(res.x - follower.x, res.y - follower.y);
          follower.trailIndex = Math.min(safePt.segIdx, lastSeg);
          follower.stuckTimer = 0;
          follower.avoidTimer = 0;
          follower.avoidSign = 0;
        } else {
          // Przekieruj na najbliższy wcześniejszy punkt na całym śladzie
          const fullProj = projectOnPolyline(points, cumLen, follower.x, follower.y, 0, lastSeg);
          follower.trailIndex = Math.max(0, fullProj.segIdx - 1);
          follower.stuckTimer = 0;
          follower.avoidSign = follower.avoidSign === 0 ? 1 : -follower.avoidSign;
          follower.avoidTimer = FOLLOWER_AVOID_DURATION;
        }
      }
    } else {
      follower.stuckTimer = Math.max(0, follower.stuckTimer - dt * 2);
    }

    const mdx = res.x - follower.x;
    const mdy = res.y - follower.y;
    follower.x = res.x;
    follower.y = res.y;
    follower.isMoving = moved > FOLLOWER_MOVE_EPS;
    if (follower.isMoving) {
      anyMoving = true;
      follower.walkPhase += dt * (i === 2 ? CHILD_WALK_RATE : ADULT_WALK_RATE);
      updateFacing(follower, mdx, mdy);
    }
  }

  return anyMoving;
}

let figureSun = null;

/** Słońce, które wydłuża cienie postaci (js/sunShadow.js); `null` pod dachem i w nocy. */
export function setFigureSun(sun) {
  figureSun = sun;
}

/** Wąski cień postaci w kierunku słońca, rzędami pikseli. */
function drawFigureShadow(c, px, py, height) {
  const dx = figureSun.x * height;
  const dy = figureSun.y * height;
  const steps = Math.max(2, Math.round(Math.max(Math.abs(dx), dy)));
  c.fillStyle = `rgba(0,0,0,${figureSun.alpha.toFixed(3)})`;
  c.beginPath();
  for (let i = 1; i <= steps; i++) c.rect(Math.round(px + (dx * i) / steps) - 1, Math.round(py + (dy * i) / steps), 3, 1);
  c.fill();
}

/** Rysuje dopasowany mikro-cień pod stopami postaci (elipsa 4–5 px). */
function drawFootShadow(c, px, py, isChild) {
  if (figureSun) drawFigureShadow(c, px, py, isChild ? 7 : 10);
  c.fillStyle = SHADOW_SOFT;
  c.beginPath();
  if (isChild) {
    c.ellipse(px - 1.5, py + 0.5, SHADOW_CHILD_RX, SHADOW_CHILD_RY, SHADOW_ANGLE, 0, Math.PI * 2);
  } else {
    c.ellipse(px - 2, py + 0.5, SHADOW_ADULT_RX, SHADOW_ADULT_RY, SHADOW_ANGLE, 0, Math.PI * 2);
  }
  c.fill();
  c.fillStyle = SHADOW_CONTACT;
  c.fillRect(px - (isChild ? 1 : 2), py, isChild ? 3 : 4, 1);
}

/**
 * Wariant 1 — Czysty pikselowy minimalizm (~8 px):
 * Wyraziste plamy barwne, zwarty obrys, duży czytelny plecak.
 * Wysokości: Ojciec 9 px, Matka 8 px, Dziecko 6 px.
 */
function drawVariant1(c, ch, px, py, stepL, stepR, bob) {
  const by = py + bob;
  const isChild = ch.scale === 'child';
  const isFather = ch.role === 'father';

  if (isChild) {
    // Nogi i buty (2 px)
    c.fillStyle = ch.pants;
    c.fillRect(px - 1, by - 2 + stepL, 1, 1);
    c.fillRect(px + 1, by - 2 + stepR, 1, 1);
    c.fillStyle = ch.boots;
    c.fillRect(px - 1, by - 1 + stepL, 1, 1);
    c.fillRect(px + 1, by - 1 + stepR, 1, 1);

    // Tułów (3×2 px) + czytelny plecak
    c.fillStyle = OUTLINE_DARK;
    c.fillRect(px - 2, by - 4, 5, 2);
    c.fillStyle = ch.jacket;
    c.fillRect(px - 1, by - 4, 3, 2);
    if (ch.facing === 'up') {
      c.fillStyle = ch.pack;
      c.fillRect(px - 1, by - 4, 2, 2);
      c.fillStyle = ch.hair;
      c.fillRect(px - 1, by - 6, 3, 2);
    } else if (ch.facing === 'down') {
      c.fillStyle = ch.skin;
      c.fillRect(px - 1, by - 5, 3, 1);
      c.fillStyle = ch.hair;
      c.fillRect(px - 1, by - 6, 3, 1);
    } else {
      const dir = ch.facing === 'right' ? 1 : -1;
      c.fillStyle = ch.pack;
      c.fillRect(px - dir * 2, by - 4, 1, 2);
      c.fillStyle = ch.skin;
      c.fillRect(px + (dir > 0 ? 0 : -1), by - 5, 2, 1);
      c.fillStyle = ch.hair;
      c.fillRect(px - 1, by - 6, 3, 1);
    }
    return;
  }

  const torsoH = isFather ? 4 : 3;
  const torsoTop = by - 2 - torsoH;
  const headTop = torsoTop - 2;

  // Nogi i buty (2 px)
  c.fillStyle = ch.pants;
  c.fillRect(px - 1, by - 2 + stepL, 1, 1);
  c.fillRect(px + 1, by - 2 + stepR, 1, 1);
  c.fillStyle = ch.boots;
  c.fillRect(px - 1, by - 1 + stepL, 1, 1);
  c.fillRect(px + 1, by - 1 + stepR, 1, 1);

  // Zwarty obrys + plama kurtki
  c.fillStyle = OUTLINE_DARK;
  c.fillRect(px - 2, torsoTop, 5, torsoH);
  c.fillStyle = ch.jacket;
  c.fillRect(px - 2, torsoTop, 4, torsoH);
  c.fillStyle = ch.jacketShade;
  c.fillRect(px + 1, torsoTop, 1, torsoH);

  if (ch.facing === 'up') {
    // Duży czytelny plecak
    c.fillStyle = ch.packShade;
    c.fillRect(px - 2, torsoTop, 4, torsoH);
    c.fillStyle = ch.pack;
    c.fillRect(px - 1, torsoTop, 3, torsoH - 1);
    if (isFather) {
      c.fillStyle = ch.packTrim;
      c.fillRect(px - 2, torsoTop - 1, 4, 1);
    }
    c.fillStyle = ch.hair;
    c.fillRect(px - 1, headTop, 3, 2);
    c.fillStyle = isFather ? ch.cap : ch.hood;
    c.fillRect(px - 1, headTop - (isFather ? 1 : 0), 3, 1);
  } else if (ch.facing === 'down') {
    c.fillStyle = ch.packShade;
    c.fillRect(px - 1, torsoTop, 1, 2);
    c.fillRect(px + 1, torsoTop, 1, 2);
    c.fillStyle = ch.skin;
    c.fillRect(px - 1, headTop + 1, 3, 1);
    c.fillStyle = isFather ? ch.cap : ch.hair;
    c.fillRect(px - 1, headTop - (isFather ? 1 : 0), 3, isFather ? 2 : 1);
  } else {
    const dir = ch.facing === 'right' ? 1 : -1;
    // Plecak z profilu
    c.fillStyle = ch.packShade;
    c.fillRect(px + (dir > 0 ? -3 : 2), torsoTop, 2, torsoH);
    c.fillStyle = ch.pack;
    c.fillRect(px + (dir > 0 ? -3 : 2), torsoTop, 1, torsoH - 1);
    c.fillStyle = ch.skin;
    c.fillRect(px + (dir > 0 ? 0 : -1), headTop + 1, 2, 1);
    c.fillStyle = isFather ? ch.cap : ch.hair;
    c.fillRect(px - 1, headTop - (isFather ? 1 : 0), 3, isFather ? 2 : 1);
  }
}

/**
 * Wariant 2 — Realistyczny rzut ~80° (~8 px):
 * Nacisk na czubek głowy i ramiona, subtelniejsze stopy, dynamiczny bobbing kroku.
 * Wysokości: Ojciec 8 px, Matka 7 px, Dziecko 5–6 px.
 */
function drawVariant2(c, ch, px, py, swing, stepL, stepR) {
  const isChild = ch.scale === 'child';
  const isFather = ch.role === 'father';
  // Dynamiczny bobbing kroku (~80°: wyraziste kołysanie przy marszu)
  const bob = ch.isMoving ? (Math.abs(swing) > 0.35 ? -1 : 0) : 0;
  const sway = ch.isMoving ? (swing > 0.4 ? 1 : (swing < -0.4 ? -1 : 0)) : 0;
  const by = py + bob;

  // Subtelne stopy pod sylwetką (1 px)
  c.fillStyle = ch.boots;
  c.fillRect(px - 1, py - 1 + (stepL > 0 ? 1 : 0), 1, 1);
  c.fillRect(px + 1, py - 1 + (stepR > 0 ? 1 : 0), 1, 1);

  if (isChild) {
    // Kompaktowe ramiona widziane z góry (3×2 px)
    c.fillStyle = ch.jacketShade;
    c.fillRect(px - 1, by - 3, 3, 2);
    c.fillStyle = ch.jacket;
    c.fillRect(px - 1, by - 3, 2, 2);
    if (ch.facing === 'up') {
      c.fillStyle = ch.pack;
      c.fillRect(px, by - 2, 2, 1);
    }
    // Wyraźny czubek głowy (3×2 px)
    c.fillStyle = ch.hair;
    c.fillRect(px - 1, by - 5, 3, 2);
    if (ch.facing === 'down') {
      c.fillStyle = ch.skin;
      c.fillRect(px, by - 4, 2, 1);
    } else if (ch.facing === 'left' || ch.facing === 'right') {
      c.fillStyle = ch.skin;
      c.fillRect(px + (ch.facing === 'right' ? 1 : -1), by - 4, 1, 1);
    }
    return;
  }

  const shW = isFather ? 5 : 4;
  const shX = px - Math.floor(shW / 2);
  const shTop = isFather ? by - 5 : by - 4;
  const headTop = shTop - 3;

  // Szerokie ramiona w rzucie ~80° z delikatnym ruchem barków
  c.fillStyle = ch.jacketShade;
  c.fillRect(shX, shTop, shW, 3);
  c.fillStyle = ch.jacket;
  c.fillRect(shX, shTop, shW - 1, 2);
  // Kołysanie ramion przy marszu
  c.fillStyle = ch.jacket;
  c.fillRect(shX, shTop + (sway > 0 ? 1 : 0), 1, 2);
  c.fillRect(shX + shW - 1, shTop + (sway < 0 ? 1 : 0), 1, 2);

  if (ch.facing === 'up') {
    c.fillStyle = ch.packShade;
    c.fillRect(px - 1, shTop + 1, 3, 2);
    c.fillStyle = ch.pack;
    c.fillRect(px - 1, shTop + 1, 2, 2);
    // Czubek głowy z góry (3×3 px)
    c.fillStyle = isFather ? ch.cap : ch.hair;
    c.fillRect(px - 1, headTop, 3, 3);
    c.fillStyle = isFather ? ch.hair : ch.hood;
    c.fillRect(px - 1, headTop + 2, 3, 1);
  } else if (ch.facing === 'down') {
    c.fillStyle = isFather ? ch.cap : ch.hair;
    c.fillRect(px - 1, headTop, 3, 2);
    c.fillStyle = ch.skin;
    c.fillRect(px - 1, headTop + 2, 3, 1);
    if (isFather) {
      c.fillStyle = VISOR_DARK;
      c.fillRect(px - 1, headTop + 1, 3, 1);
    }
  } else {
    const dir = ch.facing === 'right' ? 1 : -1;
    c.fillStyle = ch.pack;
    c.fillRect(px + (dir > 0 ? -3 : 2), shTop, 2, 2);
    c.fillStyle = isFather ? ch.cap : ch.hair;
    c.fillRect(px - 1, headTop, 3, 2);
    c.fillStyle = ch.skin;
    c.fillRect(px + (dir > 0 ? 0 : -1), headTop + 2, 2, 1);
    if (isFather) {
      c.fillStyle = VISOR_DARK;
      c.fillRect(px + (dir > 0 ? 1 : -2), headTop + 1, 2, 1);
    }
  }
}

/**
 * Wariant 3 — Wzbogacony detal survivalowy (~8 px):
 * Widoczny stelaż plecaka Ojca, chlebak Matki, jasna plama musztardowej kurtki Dziecka.
 * Wysokości: Ojciec 9 px, Matka 8 px, Dziecko 6 px.
 */
function drawVariant3(c, ch, px, py, stepL, stepR, bob) {
  const by = py + bob;
  const isChild = ch.scale === 'child';
  const isFather = ch.role === 'father';

  // Nogi i buty
  c.fillStyle = ch.pants;
  c.fillRect(px - 1, by - 2 + stepL, 1, 1);
  c.fillRect(px + 1, by - 2 + stepR, 1, 1);
  c.fillStyle = ch.boots;
  c.fillRect(px - 1, by - 1 + stepL, 1, 1);
  c.fillRect(px + 1, by - 1 + stepR, 1, 1);

  if (isChild) {
    // Wyraźna, jasna plama musztardowej kurtki Dziecka
    c.fillStyle = ch.jacketShade;
    c.fillRect(px - 2, by - 4, 4, 2);
    c.fillStyle = ch.jacket;
    c.fillRect(px - 1, by - 4, 3, 2);
    c.fillStyle = CHILD_BRIGHT_MUSTARD;
    c.fillRect(px - 1, by - 4, 2, 1);

    if (ch.facing === 'up') {
      c.fillStyle = ch.pack;
      c.fillRect(px, by - 3, 2, 1);
      c.fillStyle = ch.hair;
      c.fillRect(px - 1, by - 6, 3, 2);
    } else if (ch.facing === 'down') {
      c.fillStyle = ch.skin;
      c.fillRect(px - 1, by - 5, 2, 1);
      c.fillStyle = ch.hair;
      c.fillRect(px - 1, by - 6, 3, 1);
    } else {
      const dir = ch.facing === 'right' ? 1 : -1;
      c.fillStyle = ch.pack;
      c.fillRect(px - dir * 2, by - 4, 1, 2);
      c.fillStyle = ch.skin;
      c.fillRect(px + (dir > 0 ? 0 : -1), by - 5, 2, 1);
      c.fillStyle = ch.hair;
      c.fillRect(px - 1, by - 6, 3, 1);
    }
    return;
  }

  if (isFather) {
    // Ojciec (9 px): kurtka + plecak ze stelażem i rolką śpiwora
    c.fillStyle = ch.jacketShade;
    c.fillRect(px - 2, by - 6, 5, 4);
    c.fillStyle = ch.jacket;
    c.fillRect(px - 2, by - 6, 4, 3);

    if (ch.facing === 'up') {
      // Stelaż plecaka wystający ponad ramiona + korpus plecaka + rolka
      c.fillStyle = FRAME_METAL;
      c.fillRect(px - 2, by - 7, 1, 4);
      c.fillRect(px + 2, by - 7, 1, 4);
      c.fillStyle = ch.packShade;
      c.fillRect(px - 1, by - 6, 3, 4);
      c.fillStyle = ch.pack;
      c.fillRect(px - 1, by - 6, 2, 3);
      c.fillStyle = ch.packTrim;
      c.fillRect(px - 2, by - 7, 5, 1);
      c.fillStyle = ch.hair;
      c.fillRect(px - 1, by - 8, 3, 2);
      c.fillStyle = ch.cap;
      c.fillRect(px - 1, by - 9, 3, 1);
    } else if (ch.facing === 'down') {
      // Czubki stelaża widoczne zza ramion + szelki
      c.fillStyle = FRAME_METAL;
      c.fillRect(px - 2, by - 7, 1, 1);
      c.fillRect(px + 2, by - 7, 1, 1);
      c.fillStyle = ch.packShade;
      c.fillRect(px - 1, by - 6, 1, 3);
      c.fillRect(px + 1, by - 6, 1, 3);
      c.fillStyle = ch.skin;
      c.fillRect(px - 1, by - 7, 3, 1);
      c.fillStyle = ch.cap;
      c.fillRect(px - 1, by - 9, 3, 2);
      c.fillStyle = VISOR_DARK;
      c.fillRect(px - 1, by - 8, 3, 1);
    } else {
      const dir = ch.facing === 'right' ? 1 : -1;
      const packX = px + (dir > 0 ? -3 : 2);
      c.fillStyle = FRAME_METAL;
      c.fillRect(packX + (dir > 0 ? 1 : 0), by - 7, 1, 5);
      c.fillStyle = ch.pack;
      c.fillRect(packX, by - 6, 2, 4);
      c.fillStyle = ch.packTrim;
      c.fillRect(packX, by - 7, 2, 1);
      c.fillStyle = ch.skin;
      c.fillRect(px + (dir > 0 ? 0 : -1), by - 7, 2, 1);
      c.fillStyle = ch.cap;
      c.fillRect(px - 1, by - 9, 3, 2);
      c.fillStyle = VISOR_DARK;
      c.fillRect(px + (dir > 0 ? 1 : -2), by - 8, 2, 1);
    }
    return;
  }

  // Matka (8 px): bordowa kurtka z kapturem + chlebak na boku z paskiem
  c.fillStyle = ch.jacketShade;
  c.fillRect(px - 2, by - 5, 4, 3);
  c.fillStyle = ch.jacket;
  c.fillRect(px - 2, by - 5, 3, 3);

  if (ch.facing === 'up') {
    // Pasek i chlebak na prawym biodrze + mały plecak
    c.fillStyle = ch.packShade;
    c.fillRect(px - 1, by - 5, 2, 3);
    c.fillStyle = SATCHEL_TAN;
    c.fillRect(px + 1, by - 3, 2, 2);
    c.fillStyle = ch.hood;
    c.fillRect(px - 2, by - 6, 4, 1);
    c.fillStyle = ch.hair;
    c.fillRect(px - 1, by - 8, 3, 2);
  } else if (ch.facing === 'down') {
    // Przewieszony pasek i chlebak Matki przy biodrze
    c.fillStyle = SATCHEL_STRAP;
    c.fillRect(px - 1, by - 5, 1, 1);
    c.fillRect(px, by - 4, 1, 1);
    c.fillStyle = SATCHEL_TAN;
    c.fillRect(px + 1, by - 3, 2, 2);
    c.fillStyle = ch.skin;
    c.fillRect(px - 1, by - 6, 2, 1);
    c.fillStyle = ch.hair;
    c.fillRect(px - 1, by - 8, 3, 2);
  } else {
    const dir = ch.facing === 'right' ? 1 : -1;
    // Chlebak na boku + pasek
    c.fillStyle = ch.pack;
    c.fillRect(px + (dir > 0 ? -2 : 2), by - 5, 1, 2);
    c.fillStyle = SATCHEL_TAN;
    c.fillRect(px + (dir > 0 ? -1 : 0), by - 3, 2, 2);
    c.fillStyle = SATCHEL_STRAP;
    c.fillRect(px, by - 5, 1, 2);
    c.fillStyle = ch.skin;
    c.fillRect(px + (dir > 0 ? 0 : -1), by - 6, 2, 1);
    c.fillStyle = ch.hair;
    c.fillRect(px - 1, by - 8, 3, 2);
  }
}

/** Rysuje pojedynczego członka rodziny w wybranym mikro-wariancie (1, 2 lub 3). Tylko odczyt stanu. */
export function drawCharacter(c, ch, variant = DEFAULT_FAMILY_VARIANT) {
  const px = Math.round(ch.x);
  const py = Math.round(ch.y);
  const isChild = ch.scale === 'child';
  if (ch.isCrouched && !ch.isMoving) {
    // Skulona: nogi chowają się pod tułowiem
    c.save();
    c.beginPath();
    c.rect(px - 9, py - 22, 18, 23);
    c.clip();
    c.translate(0, isChild ? 2 : 3);
    drawCharacter(c, { ...ch, isCrouched: false }, variant);
    c.restore();
    return;
  }
  const swing = ch.isMoving ? Math.sin(ch.walkPhase) : 0;
  const stepL = ch.isMoving ? (swing > 0.25 ? 1 : (swing < -0.25 ? -1 : 0)) : 0;
  const stepR = -stepL;
  const bob = ch.isMoving && Math.abs(swing) > 0.5 ? -1 : 0;

  drawFootShadow(c, px, py, isChild);

  if (variant === 2) drawVariant2(c, ch, px, py, swing, stepL, stepR);
  else if (variant === 3) drawVariant3(c, ch, px, py, stepL, stepR, bob);
  else drawVariant1(c, ch, px, py, stepL, stepR, bob);

  // Dziura albo łata: lewy rękaw (z prawej strony go nie widać), prawa nogawka i lewy but
  const { sleeve, trousers, shoes } = ch.marks ?? {};
  if (sleeve && ch.facing !== 'right') {
    c.fillStyle = sleeve;
    c.fillRect(px + ({ up: -2, left: 0 }[ch.facing] ?? 1), py + bob - 3, 1, 1);
  }
  if (trousers) {
    c.fillStyle = trousers;
    c.fillRect(px + 1, py + bob - 2 + stepR, 1, 1);
  }
  if (shoes) {
    c.fillStyle = shoes;
    c.fillRect(px - 1, py + bob - 1 + stepL, 1, 1);
  }
}
