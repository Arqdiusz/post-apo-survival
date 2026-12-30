// buildings.js — modułowy system budynków Rancza w rzucie ~80° dopasowany do skali mikro A1 (~8 px).
// Separacja odpowiedzialności:
// - State/Data: createRanchBuildings()
// - Logic:      getBuildingColliders(), getBuildingDoorWorldRect(), isBuildingVisible()
// - View:       drawBuildingShadow(), drawBuilding(ctx, b, camX, camY) (wyłącznie odczyt danych)

export const FLOOR_WALL_H = 11;          // standardowa wysokość rzutu ściany 1 kondygnacji (10–12 px)
export const DOOR_RECESS_DEPTH = 4;      // głębokość wnęki drzwiowej w kolizji fundamentu (px)
export const BUILDING_CULL_MARGIN = 48;  // zapas poza ekranem przy odrzucaniu budynków (px)

const SHADOW_COLOR = 'rgba(0,0,0,0.42)';
const SHADOW_SOFT = 'rgba(0,0,0,0.28)';
const SHADOW_DX = -6;
const SHADOW_DY = 5;

const DOOR_FRAME = '#2e241c';
const DOOR_DARK = '#191512';
const DOOR_WOOD = '#4a3829';
const WINDOW_FRAME = '#2b2620';
const WINDOW_GLASS = '#22282b';
const WINDOW_GLINT = '#4d585c';
const PORCH_DECK = '#6e5842';
const PORCH_PLANK = '#544231';
const PORCH_POST = '#3d2f23';
const CELLAR_WOOD = '#574332';
const CELLAR_DARK = '#36291e';
const CELLAR_IRON = '#292624';
const RUST_COLOR = '#754632';
const HOLE_COLOR = '#1f1a16';
const CHIMNEY_BRICK = '#5c463d';
const CHIMNEY_FLUE = '#211b18';

/** Tworzy deterministyczny zestaw budynków Rancza dopasowany do osi dróg i skali mikro A1. */
export function createRanchBuildings(ox, oy, crossAngle) {
  return [
    {
      id: 'ranch_main_house',
      kind: 'rect',
      name: 'Dom Główny',
      x: ox + 324,
      y: oy + 106,
      w: 58,
      d: 26,
      angle: crossAngle,
      floors: 1,
      wallH: 11,
      wall: '#8f8b7d',
      wallShade: '#726e62',
      roofTop: '#5e6b73',
      roofBot: '#434d54',
      ridge: '#8c979e',
      roofStyle: 'gable',
      overhang: 2,
      hasChimney: true,
      porch: { w: 34, d: 6, offsetX: 0 },
      door: { offsetX: 0, w: 6, h: 9, style: 'house' },
      windows: [{ offsetX: -16, yOff: 3, w: 6, h: 4 }, { offsetX: 16, yOff: 3, w: 6, h: 4 }],
      cellarHatch: { side: 'right', offsetY: 2, w: 9, d: 10 },
      holes: [[12, 5, 6, 4]]
    },
    {
      id: 'ranch_barn',
      kind: 'rect',
      name: 'Stodoła / Warsztat',
      x: ox + 378,
      y: oy + 58,
      w: 60,
      d: 24,
      angle: crossAngle,
      floors: 2,
      wallH: 10,
      wall: '#78685a',
      wallShade: '#5c4f44',
      roofTop: '#6e655a',
      roofBot: '#4f4840',
      ridge: '#8f8578',
      roofStyle: 'gable',
      overhang: 2,
      hasChimney: false,
      door: { offsetX: 0, w: 14, h: 10, style: 'barn' },
      windows: [
        { offsetX: -20, yOff: 4, w: 5, h: 4 },
        { offsetX: 20, yOff: 4, w: 5, h: 4 },
        { offsetX: 0, yOff: 12, w: 8, h: 5 } // okno poddasza (strych)
      ],
      holes: [[38, 13, 7, 5]]
    },
    {
      id: 'ranch_tool_shed',
      kind: 'rect',
      name: 'Wiata narzędziowa',
      x: ox + 422,
      y: oy + 132,
      w: 46,
      d: 20,
      angle: crossAngle,
      floors: 1,
      wallH: 10,
      wall: '#635347',
      wallShade: '#4a3d34',
      roofTop: '#704230',
      roofBot: '#522e20',
      ridge: '#915b45',
      roofStyle: 'corrugated',
      overhang: 1,
      hasChimney: false,
      door: { offsetX: -6, w: 8, h: 9, style: 'shed' },
      windows: [{ offsetX: 12, yOff: 3, w: 6, h: 4 }],
      holes: [[16, 4, 7, 3]]
    },
    {
      id: 'ranch_silo',
      kind: 'silo',
      name: 'Silos',
      x: ox + 434,
      y: oy + 80,
      r: 11,
      colliderR: 11,
      wallH: 22,
      wall: '#777c80',
      wallShade: '#575b5e',
      roofBase: '#626669',
      roofMid: '#8b9194',
      roofTop: '#b4b9bc'
    },
    {
      id: 'ranch_water_tower',
      kind: 'water_tower',
      name: 'Wieża ciśnień',
      x: ox + 362,
      y: oy + 150,
      r: 7,
      colliderR: 6,
      wallH: 18,
      legColor: '#4f3f30',
      tankBase: '#5e5042',
      tankMid: '#7d6b59',
      tankTop: '#9c8670'
    }
  ];
}

/** Zwraca współrzędną Y podstawy budynku używaną do Y-sortingu z postaciami i drzewami. */
export function getBuildingSortY(b) {
  if (b.kind === 'rect') {
    const hd = Math.floor(b.d / 2);
    return b.y + hd * Math.cos(b.angle) - 1;
  }
  return b.y + (b.colliderR || b.r) * 0.5;
}

/** Czy budynek jest potencjalnie widoczny w oknie kamery. */
export function isBuildingVisible(b, camX, camY, viewW, viewH) {
  const span = b.kind === 'rect' ? Math.max(b.w, b.d) : b.r * 2;
  const totalH = (b.floors || 1) * (b.wallH || FLOOR_WALL_H);
  const m = span + totalH + BUILDING_CULL_MARGIN;
  return b.x > camX - m && b.x < camX + viewW + m && b.y > camY - m && b.y < camY + viewH + m;
}

/** Tworzy OBB w układzie świata z prostokąta w układzie lokalnym budynku. */
function makeObb(x, y, a, l0x, l0y, l1x, l1y) {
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

/** Tworzy kolider kołowy w układzie świata. */
function makeCircle(x, y, r) {
  return { t: 'c', x, y, r, x0: x - r, y0: y - r, x1: x + r, y1: y + r };
}

/**
 * Zwraca listę koliderów obejmujących WYŁĄCZNIE rzeczywisty fundament (styk ścian z gruntem),
 * bez zwisającego okapu dachu i bez cienia. Drzwi wejściowe tworzą przerwę w kolizji ściany południowej.
 */
export function getBuildingColliders(buildings) {
  const colliders = [];
  for (const b of buildings) {
    if (b.kind !== 'rect') {
      colliders.push(makeCircle(b.x, b.y, b.colliderR || b.r));
      continue;
    }
    const hw = Math.floor(b.w / 2);
    const hd = Math.floor(b.d / 2);

    if (b.door) {
      const doorL = b.door.offsetX - b.door.w / 2;
      const doorR = b.door.offsetX + b.door.w / 2;
      const recessY = hd - DOOR_RECESS_DEPTH;
      // Główny fundament za wnęką drzwiową
      colliders.push(makeObb(b.x, b.y, b.angle, -hw, -hd, hw, recessY));
      // Ściana południowa po lewej stronie drzwi
      if (doorL > -hw) colliders.push(makeObb(b.x, b.y, b.angle, -hw, recessY, doorL, hd));
      // Ściana południowa po prawej stronie drzwi
      if (doorR < hw) colliders.push(makeObb(b.x, b.y, b.angle, doorR, recessY, hw, hd));
    } else {
      colliders.push(makeObb(b.x, b.y, b.angle, -hw, -hd, hw, hd));
    }

    // Zewnętrzny skośny właz do piwnicy przy ścianie szczytowej
    if (b.cellarHatch) {
      const h = b.cellarHatch;
      const hx0 = h.side === 'right' ? hw : -hw - h.w;
      const hx1 = hx0 + h.w;
      const hy0 = h.offsetY - h.d / 2;
      const hy1 = h.offsetY + h.d / 2;
      colliders.push(makeObb(b.x, b.y, b.angle, hx0, hy0, hx1, hy1));
    }
  }
  return colliders;
}

/** Zwraca punkt środka progu drzwi w układzie świata (pomocniczo pod wyzwalacz T1). */
export function getBuildingDoorPoint(b) {
  if (!b || b.kind !== 'rect' || !b.door) return null;
  const hd = Math.floor(b.d / 2);
  const lx = b.door.offsetX;
  const ly = hd;
  const ca = Math.cos(b.angle);
  const sa = Math.sin(b.angle);
  return {
    x: b.x + lx * ca - ly * sa,
    y: b.y + lx * sa + ly * ca,
    w: b.door.w
  };
}

/** Rysuje cień budynku na warstwie terenu (zawsze pod postaciami). */
export function drawBuildingShadow(ctx, b) {
  if (b.kind === 'silo') {
    ctx.fillStyle = SHADOW_COLOR;
    ctx.beginPath();
    ctx.ellipse(b.x - 6, b.y + 4, b.r + 3, b.r * 0.8, -0.25, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (b.kind === 'water_tower') {
    ctx.fillStyle = SHADOW_SOFT;
    ctx.beginPath();
    ctx.ellipse(b.x - 7, b.y + 4, b.r + 2, b.r * 0.65, -0.25, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const hw = Math.floor(b.w / 2);
  const hd = Math.floor(b.d / 2);
  const totalH = (b.floors || 1) * b.wallH;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  ctx.fillStyle = SHADOW_COLOR;
  ctx.fillRect(-hw + SHADOW_DX, -hd - Math.floor(totalH * 0.45) + SHADOW_DY, b.w + 2, b.d + Math.floor(totalH * 0.45));
  if (b.porch) {
    ctx.fillStyle = SHADOW_SOFT;
    ctx.fillRect(b.porch.offsetX - Math.floor(b.porch.w / 2) - 2, hd + 1, b.porch.w + 2, b.porch.d);
  }
  ctx.restore();
}

/** Rysuje drewniany ganek przed południową ścianą domu (chodnik bez kolizji). */
function drawPorch(c, b, hd) {
  const p = b.porch;
  const px = p.offsetX - Math.floor(p.w / 2);
  c.fillStyle = PORCH_DECK;
  c.fillRect(px, hd, p.w, p.d);
  c.fillStyle = PORCH_PLANK;
  for (let py = hd + 1; py < hd + p.d; py += 2) c.fillRect(px, py, p.w, 1);
  // Stopień wejściowy przed drzwiami
  c.fillStyle = PORCH_POST;
  c.fillRect(p.offsetX - 4, hd + p.d, 8, 2);
  // Słupki ganku
  c.fillRect(px + 1, hd + p.d - 2, 2, 2);
  c.fillRect(px + p.w - 3, hd + p.d - 2, 2, 2);
}

/** Rysuje zewnętrzny skośny właz do piwnicy przy ścianie szczytowej. */
function drawCellarHatch(c, b, hw) {
  const h = b.cellarHatch;
  const hx = h.side === 'right' ? hw : -hw - h.w;
  const hy = h.offsetY - Math.floor(h.d / 2);
  // Cień włazu
  c.fillStyle = SHADOW_SOFT;
  c.fillRect(hx - 1, hy + 2, h.w + 2, h.d);
  // Obudowa betonowa/drewniana
  c.fillStyle = CELLAR_DARK;
  c.fillRect(hx, hy, h.w, h.d);
  // Dwa skośne skrzydła klapy
  c.fillStyle = CELLAR_WOOD;
  c.fillRect(hx + 1, hy + 1, h.w - 2, h.d - 2);
  c.fillStyle = CELLAR_DARK;
  c.fillRect(hx + 1, hy + Math.floor(h.d / 2), h.w - 2, 1);
  // Żelazne zawiasy i uchwyt
  c.fillStyle = CELLAR_IRON;
  c.fillRect(hx + 1, hy + 2, 2, 1);
  c.fillRect(hx + 1, hy + h.d - 3, 2, 1);
  c.fillRect(hx + h.w - 3, hy + Math.floor(h.d / 2) - 1, 1, 3);
}

/** Rysuje prostokątny budynek w rzucie ~80° (ściany kondygnacji, okna, drzwi, dach, komin). */
function drawRectBuilding(c, b) {
  const hw = Math.floor(b.w / 2);
  const hd = Math.floor(b.d / 2);
  const floors = b.floors || 1;
  const totalH = floors * b.wallH;
  const ov = b.overhang || 1;

  c.save();
  c.translate(b.x, b.y);
  c.rotate(b.angle);

  // Ganek (na poziomie gruntu przed ścianą południową)
  if (b.porch) drawPorch(c, b, hd);

  // Zewnętrzny właz do piwnicy przy ścianie szczytowej
  if (b.cellarHatch) drawCellarHatch(c, b, hw);

  // Ściana południowa (wznosi się od gruntu y = hd w górę o totalH)
  const wallTop = hd - totalH;
  c.fillStyle = b.wall;
  c.fillRect(-hw, wallTop, b.w, totalH);
  // Delikatny pas cienia pod okapem oraz podział kondygnacji
  c.fillStyle = b.wallShade;
  c.fillRect(-hw, wallTop, b.w, 2);
  c.fillRect(-hw, hd - 1, b.w, 1);
  if (floors > 1) {
    c.fillRect(-hw, hd - b.wallH, b.w, 1);
  }
  // Falista blacha na ścianach wiaty
  if (b.roofStyle === 'corrugated') {
    c.fillStyle = 'rgba(0,0,0,0.18)';
    for (let rx = -hw + 2; rx < hw; rx += 3) c.fillRect(rx, wallTop + 2, 1, totalH - 2);
  }

  // Okna na ścianie południowej (i ewentualnie na piętrze/poddaszu)
  if (b.windows) {
    for (const win of b.windows) {
      const wx = Math.round(win.offsetX - win.w / 2);
      const wy = hd - win.yOff - win.h;
      c.fillStyle = WINDOW_FRAME;
      c.fillRect(wx, wy, win.w, win.h);
      c.fillStyle = WINDOW_GLASS;
      c.fillRect(wx + 1, wy + 1, Math.max(1, win.w - 2), Math.max(1, win.h - 2));
      c.fillStyle = WINDOW_GLINT;
      c.fillRect(wx + 1, wy + 1, 1, 1);
    }
  }

  // Drzwi wejściowe / wrota na linii fundamentu (y = hd)
  if (b.door) {
    const dx = Math.round(b.door.offsetX - b.door.w / 2);
    const dy = hd - b.door.h;
    c.fillStyle = DOOR_FRAME;
    c.fillRect(dx - 1, dy - 1, b.door.w + 2, b.door.h + 1);
    if (b.door.style === 'barn') {
      // Duże dwuskrzydłowe wrota gospodarcze z krzyżulcami
      c.fillStyle = DOOR_WOOD;
      c.fillRect(dx, dy, b.door.w, b.door.h);
      c.fillStyle = DOOR_DARK;
      c.fillRect(dx + Math.floor(b.door.w / 2), dy, 1, b.door.h);
      c.fillRect(dx, dy + Math.floor(b.door.h / 2), b.door.w, 1);
    } else {
      // Czytelna wnęka wejściowa (6 px w Domu Głównym, 8 px w wiacie)
      c.fillStyle = DOOR_DARK;
      c.fillRect(dx, dy, b.door.w, b.door.h);
      c.fillStyle = DOOR_WOOD;
      c.fillRect(dx + 1, dy + 1, Math.max(2, b.door.w - 2), b.door.h - 2);
      c.fillStyle = DOOR_DARK;
      c.fillRect(dx + 1, hd - 2, Math.max(2, b.door.w - 2), 2);
    }
  }

  // Dach uniesiony o totalH względem fundamentu (z okapem ov)
  const roofTopY = -hd - totalH;
  const roofMidY = -totalH;
  const roofW = b.w + ov * 2;
  c.fillStyle = b.roofTop;
  c.fillRect(-hw - ov, roofTopY, roofW, hd);
  c.fillStyle = b.roofBot;
  c.fillRect(-hw - ov, roofMidY, roofW, hd);

  // Żebrowanie dachu (gont / blacha falista)
  const ribStep = b.roofStyle === 'corrugated' ? 3 : 6;
  c.fillStyle = 'rgba(0,0,0,0.18)';
  for (let rx = -hw + 2; rx < hw; rx += ribStep) c.fillRect(rx, roofTopY, 1, b.d);

  // Kalenica
  c.fillStyle = b.ridge;
  c.fillRect(-hw - ov, roofMidY - 1, roofW, 2);

  // Łaty rdzy
  c.fillStyle = RUST_COLOR;
  c.fillRect(-hw + 5, roofTopY + 3, 8, 4);
  c.fillRect(hw - 15, roofMidY + hd - 8, 9, 5);

  // Ubytki / dziury w poszyciu
  if (b.holes) {
    c.fillStyle = HOLE_COLOR;
    for (const [hx, hy, hwH, hhH] of b.holes) {
      c.fillRect(-hw + hx, roofTopY + hy, hwH, hhH);
    }
  }

  // Komin ceglany (Dom Główny)
  if (b.hasChimney) {
    c.fillStyle = CHIMNEY_BRICK;
    c.fillRect(hw - 14, roofTopY + 3, 6, 7);
    c.fillStyle = CHIMNEY_FLUE;
    c.fillRect(hw - 13, roofTopY + 4, 4, 4);
  }

  c.restore();
}

/** Rysuje wysoki cylindryczny silos dopasowany do skali A1. */
function drawSilo(c, b) {
  const { x, y, r, wallH } = b;
  const topY = y - wallH;

  // Walec ściany
  c.fillStyle = b.wallShade;
  c.fillRect(x - r, topY, r * 2, wallH);
  c.fillStyle = b.wall;
  c.fillRect(x - r + 3, topY, Math.floor(r * 1.4), wallH);

  // Dolna krawędź fundamentu
  c.fillStyle = b.wallShade;
  c.beginPath();
  c.ellipse(x, y, r, r * 0.52, 0, 0, Math.PI);
  c.fill();

  // Pierścienie stalowe co 6 px
  c.fillStyle = 'rgba(0,0,0,0.22)';
  for (let ry = topY + 5; ry < y; ry += 6) c.fillRect(x - r, ry, r * 2, 1);

  // Kopuła dachu silosu
  c.fillStyle = b.roofBase;
  c.beginPath();
  c.ellipse(x, topY, r, r * 0.62, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = b.roofMid;
  c.beginPath();
  c.ellipse(x + 1, topY - 1, r * 0.72, r * 0.45, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = b.roofTop;
  c.fillRect(x, topY - 3, 3, 2);
}

/** Rysuje wieżę ciśnień / pompę wody na drewnianych podporach. */
function drawWaterTower(c, b) {
  const { x, y, r, wallH } = b;
  const tankY = y - wallH;

  // Skrzynka pompy przy gruncie
  c.fillStyle = '#3b3732';
  c.fillRect(x - 2, y - 3, 4, 4);

  // Drewniane nogi wieży + krzyżulce
  c.strokeStyle = b.legColor;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(x - 5, y + 1); c.lineTo(x - 4, tankY + 2);
  c.moveTo(x + 5, y + 1); c.lineTo(x + 4, tankY + 2);
  c.moveTo(x - 4, y - 4); c.lineTo(x + 4, tankY + 5);
  c.moveTo(x + 4, y - 4); c.lineTo(x - 4, tankY + 5);
  c.stroke();
  c.lineWidth = 1;

  // Zbiornik na górze
  c.fillStyle = b.tankBase;
  c.fillRect(x - r, tankY - 4, r * 2, 7);
  c.fillStyle = b.tankMid;
  c.fillRect(x - r + 2, tankY - 4, Math.floor(r * 1.4), 7);
  c.fillStyle = b.tankBase;
  c.beginPath();
  c.ellipse(x, tankY - 4, r, r * 0.55, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = b.tankMid;
  c.beginPath();
  c.ellipse(x + 1, tankY - 5, r * 0.72, r * 0.4, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = b.tankTop;
  c.fillRect(x, tankY - 6, 3, 2);
}

/**
 * Rysuje budynek na kontekście `ctx` w układzie kamery `(camX, camY)`.
 * Dla warstwy terenu lub kontekstu już przesuniętego o `(-camX, -camY)` przekaż `0, 0`.
 */
export function drawBuilding(ctx, b, camX = 0, camY = 0) {
  ctx.save();
  if (camX !== 0 || camY !== 0) ctx.translate(-camX, -camY);
  if (b.kind === 'silo') drawSilo(ctx, b);
  else if (b.kind === 'water_tower') drawWaterTower(ctx, b);
  else drawRectBuilding(ctx, b);
  ctx.restore();
}
