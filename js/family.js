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
      jacket: '#4f5a3f', jacketShade: '#39422d', pants: '#2c2f30', boots: '#1b1c1c',
      skin: '#c9a180', hair: '#3a2b20', cap: '#383024',
      pack: '#876d49', packShade: '#5e482e', packTrim: '#754632', scale: 'adult'
    },
    {
      role: 'mother', x: startX - 6, y: startY + 5, facing: 'up', walkPhase: 1.4, isMoving: false,
      jacket: '#6e4342', jacketShade: '#4e2d2d', pants: '#404b54', boots: '#23201e',
      skin: '#d1ab8c', hair: '#2a201b', hood: '#5a3534',
      pack: '#7c765a', packShade: '#54503c', scale: 'adult'
    },
    {
      role: 'child', x: startX + 6, y: startY + 6, facing: 'up', walkPhase: 2.6, isMoving: false,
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

/** Aktualizuje ruch lidera oraz orszaku rodziny z rozwiązywaniem kolizji i płynnym ślizgiem po przeszkodach. */
export function updateFamily(family, mx, my, dt, resolvePos) {
  const moving = mx !== 0 || my !== 0;
  const lead = family[0];

  if (!moving) {
    for (const ch of family) ch.isMoving = false;
    return false;
  }

  const nx = lead.x + mx * FAMILY_SPEED * dt;
  const ny = lead.y + my * FAMILY_SPEED * dt;
  const resolvedLead = resolvePos(nx, ny, PLAYER_R);
  lead.x = resolvedLead.x;
  lead.y = resolvedLead.y;

  lead.isMoving = true;
  lead.walkPhase += dt * ADULT_WALK_RATE;
  updateFacing(lead, mx, my);

  for (let i = 1; i < family.length; i++) {
    const target = family[i - 1];
    const follower = family[i];
    const dx = target.x - follower.x;
    const dy = target.y - follower.y;
    const dist = Math.hypot(dx, dy);
    const desired = i === 1 ? MOTHER_FOLLOW_DIST : CHILD_FOLLOW_DIST;

    if (dist > desired) {
      const lagging = dist > desired * FOLLOWER_LAG_RATIO;
      const speedScale = lagging ? FOLLOWER_CATCHUP_SCALE : FOLLOWER_SPEED_SCALE;
      const step = Math.min(dist - desired, FAMILY_SPEED * speedScale * dt);

      let vx = dx / dist;
      let vy = dy / dist;

      // Gdy podążający zostanie w tyle, płynnie kieruj go również w stronę lidera bez teleportacji
      if (lagging && i > 1) {
        const ldx = lead.x - follower.x;
        const ldy = lead.y - follower.y;
        const ldist = Math.hypot(ldx, ldy);
        if (ldist > FOLLOWER_MOVE_EPS) {
          const bx = vx + ldx / ldist;
          const by = vy + ldy / ldist;
          const bmag = Math.hypot(bx, by);
          if (bmag > FOLLOWER_MOVE_EPS) {
            vx = bx / bmag;
            vy = by / bmag;
          }
        }
      }

      let res = resolvePos(follower.x + vx * step, follower.y + vy * step, FOLLOWER_R);
      let moved = Math.hypot(res.x - follower.x, res.y - follower.y);

      // Jeśli podążający utknął na narożniku i zostaje daleko w tyle, spróbuj ominąć przeszkodę stycznie
      if (lagging && moved < step * FOLLOWER_STUCK_RATIO) {
        const resLeft = resolvePos(follower.x - vy * step, follower.y + vx * step, FOLLOWER_R);
        const resRight = resolvePos(follower.x + vy * step, follower.y - vx * step, FOLLOWER_R);
        const distLeft = Math.hypot(lead.x - resLeft.x, lead.y - resLeft.y);
        const distRight = Math.hypot(lead.x - resRight.x, lead.y - resRight.y);
        const best = distLeft <= distRight ? resLeft : resRight;
        const bestMoved = Math.hypot(best.x - follower.x, best.y - follower.y);
        if (bestMoved > moved) {
          res = best;
          moved = bestMoved;
        }
      }

      const mdx = res.x - follower.x;
      const mdy = res.y - follower.y;
      follower.x = res.x;
      follower.y = res.y;
      follower.isMoving = moved > FOLLOWER_MOVE_EPS;
      if (follower.isMoving) {
        follower.walkPhase += dt * (i === 2 ? CHILD_WALK_RATE : ADULT_WALK_RATE);
        updateFacing(follower, mdx, mdy);
      }
    } else {
      follower.isMoving = false;
    }
  }
  return true;
}

/** Rysuje dopasowany mikro-cień pod stopami postaci (elipsa 4–5 px). */
function drawFootShadow(c, px, py, isChild) {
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
  const swing = ch.isMoving ? Math.sin(ch.walkPhase) : 0;
  const stepL = ch.isMoving ? (swing > 0.25 ? 1 : (swing < -0.25 ? -1 : 0)) : 0;
  const stepR = -stepL;
  const bob = ch.isMoving && Math.abs(swing) > 0.5 ? -1 : 0;

  drawFootShadow(c, px, py, isChild);

  if (variant === 2) drawVariant2(c, ch, px, py, swing, stepL, stepR);
  else if (variant === 3) drawVariant3(c, ch, px, py, stepL, stepR, bob);
  else drawVariant1(c, ch, px, py, stepL, stepR, bob);
}
