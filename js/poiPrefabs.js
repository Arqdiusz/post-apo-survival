// poiPrefabs.js — kompozycyjny, przyczynowy generator rzadkich POI („Gra Drogi” — W2.3).
// Zasady (docs/WORLD_V2_ROADMAP.md):
//   - Wielka Pustka (~80-85% mapy): makro-siatka 2x2 chunków, max 1 ludzkie POI na makro-komórkę.
//   - Ciąg przyczynowy:
//       * Truck / Auto z przyczepą -> WYŁĄCZNIE pobocze szosy lub zjazd.
//       * Kontener -> WYŁĄCZNIE utwardzona zatoczka przydrożna (roadside_yard), NIGDY w polu.
//       * Powalone drzewo (opał) -> WYŁĄCZNIE w lesie / na skraju lasu.
//       * Sterta szczap (opał) -> WYŁĄCZNIE przy ścianie szopy/budynku.
//   - Zero Math.random() — 100% determinizm z (seed, cx, cy).

import { makeObb } from './engine.js';
import { WALL_H_TOP_DOWN } from './buildings.js';
import {
  GEO_CONFIG,
  getOutsideRanchFactor,
  sampleForestStrength,
  sampleWaterSignedDepth
} from './worldGeo.js';

function rand2D(seedU32, x, y, salt = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(salt | 0, 1442695041) + seedU32) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function normalizeBuildingAngle(angle) {
  let a = angle;
  while (a > Math.PI * 0.5) a -= Math.PI;
  while (a < -Math.PI * 0.5) a += Math.PI;
  return Math.max(-0.42, Math.min(0.42, a));
}

const HOUSE_PALETTES = Object.freeze([
  { wall: '#8d8779', wallShade: '#6f6a5e', roofTop: '#6b473a', roofBot: '#4d3228', ridge: '#8c6151', style: 'gable' },
  { wall: '#858379', wallShade: '#68665d', roofTop: '#546168', roofBot: '#3c464b', ridge: '#7a878f', style: 'gable' },
  { wall: '#7f786b', wallShade: '#615b50', roofTop: '#635c4e', roofBot: '#464137', ridge: '#847b69', style: 'gable' },
  { wall: '#8b7f72', wallShade: '#6d6358', roofTop: '#566052', roofBot: '#3d453a', ridge: '#758270', style: 'gable' },
  { wall: '#7b7469', wallShade: '#5d574e', roofTop: '#6e523d', roofBot: '#4f3a2a', ridge: '#8f6c52', style: 'corrugated' }
]);

const BARN_PALETTES = Object.freeze([
  { wall: '#746354', wallShade: '#574a3f', roofTop: '#685f55', roofBot: '#4a443c', ridge: '#877d71', style: 'gable' },
  { wall: '#665649', wallShade: '#4c4036', roofTop: '#6e4332', roofBot: '#4f2f22', ridge: '#8f5b46', style: 'corrugated' },
  { wall: '#6d6459', wallShade: '#524b42', roofTop: '#525b56', roofBot: '#3a413d', ridge: '#717d76', style: 'corrugated' }
]);

const TRUCK_CAB_COLORS = Object.freeze([
  { body: '#6b3b2c', hi: '#874c39', dark: '#45241a' },
  { body: '#49594b', hi: '#5f7361', dark: '#2d382f' },
  { body: '#4b5a68', hi: '#637586', dark: '#2e3842' },
  { body: '#7c6a4a', hi: '#99845e', dark: '#52452f' }
]);

const TRAILER_COLORS = Object.freeze([
  { body: '#8f8878', hi: '#aba391', dark: '#645f52' },
  { body: '#5f685c', hi: '#778273', dark: '#3e453c' },
  { body: '#785a4c', hi: '#916e5e', dark: '#4f3a30' }
]);

const CONTAINER_COLORS = Object.freeze([
  { body: '#4c5f6b', rib: '#394852', hi: '#627987' },
  { body: '#6e4536', rib: '#523227', hi: '#8a5846' },
  { body: '#566149', rib: '#3e4735', hi: '#6e7c5e' }
]);

/** Prop: porzucona ciężarówka / truck z naczepą na poboczu szosy. */
function createRoadsideTruckProp(id, x, y, angle, variant) {
  const cab = TRUCK_CAB_COLORS[variant % TRUCK_CAB_COLORS.length];
  const trl = TRAILER_COLORS[(variant >> 1) % TRAILER_COLORS.length];
  return {
    id,
    kind: 'wreck',
    searchKind: 'wreck',
    poiType: 'roadside_truck',
    anchorType: 'highway_shoulder',
    label: 'Porzucona ciężarówka',
    cueKind: 'glint',
    cueLabel: 'blacha',
    x,
    y,
    angle,
    sortY: y + 8,
    collider: makeObb(x, y, angle, -21, -7, 21, 7),
    drawShadow(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = 'rgba(0,0,0,0.40)';
      c.fillRect(-20, -4, 42, 13);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      // Naczepa (tył -20..+7)
      c.fillStyle = '#25211c';
      c.fillRect(-21, -7, 29, 14);
      c.fillStyle = trl.body;
      c.fillRect(-20, -6, 27, 12);
      c.fillStyle = trl.hi;
      c.fillRect(-20, -6, 27, 3);
      c.fillStyle = trl.dark;
      c.fillRect(-20, 4, 27, 2);
      // Żebra plandeki/blachy na dachu naczepy
      c.fillStyle = trl.dark;
      for (let rx = -17; rx <= 4; rx += 5) {
        c.fillRect(rx, -6, 1, 12);
      }
      // Łącznik siodła
      c.fillStyle = '#2b2824';
      c.fillRect(7, -3, 3, 6);
      // Kabina ciągnika (+9..+20)
      c.fillStyle = '#221e1a';
      c.fillRect(9, -6, 12, 12);
      c.fillStyle = cab.body;
      c.fillRect(10, -5, 10, 10);
      c.fillStyle = cab.hi;
      c.fillRect(10, -5, 6, 4);
      c.fillStyle = cab.dark;
      c.fillRect(10, 3, 10, 2);
      // Przednia szyba i maska
      c.fillStyle = '#2d373d';
      c.fillRect(15, -4, 2, 8);
      c.fillStyle = '#c8b88a';
      c.fillRect(19, -4, 1, 2);
      c.fillRect(19, 2, 1, 2);
      c.restore();
    }
  };
}

/** Prop: porzucone auto osobowe / pickup z podpiętą przyczepką. */
function createCarWithTrailerProp(id, x, y, angle, variant) {
  const cab = TRUCK_CAB_COLORS[(variant + 1) % TRUCK_CAB_COLORS.length];
  const jackknife = ((variant & 1) === 0 ? 1 : -1) * 0.14;
  return {
    id,
    kind: 'wreck',
    searchKind: 'wreck',
    poiType: 'car_trailer',
    anchorType: 'highway_shoulder',
    label: 'Auto z przyczepą',
    cueKind: 'glint',
    cueLabel: 'blacha',
    x,
    y,
    angle,
    sortY: y + 6,
    collider: makeObb(x, y, angle, -16, -6, 15, 6),
    drawShadow(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = 'rgba(0,0,0,0.38)';
      c.fillRect(-15, -3, 31, 10);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      // Przyczepka (lekko wyłamana na haku)
      c.save();
      c.translate(-2, 0);
      c.rotate(jackknife);
      c.fillStyle = '#2b2620';
      c.fillRect(-14, -5, 11, 10);
      c.fillStyle = '#7f7868';
      c.fillRect(-13, -4, 9, 8);
      c.fillStyle = '#99917e';
      c.fillRect(-13, -4, 9, 2);
      c.fillStyle = '#38342c';
      c.fillRect(-3, -1, 3, 2); // dyszel
      c.restore();
      // Auto ciągnące
      c.fillStyle = '#211e1a';
      c.fillRect(0, -5, 15, 10);
      c.fillStyle = cab.body;
      c.fillRect(1, -4, 13, 8);
      c.fillStyle = cab.hi;
      c.fillRect(4, -3, 6, 6);
      c.fillStyle = '#2b3438';
      c.fillRect(10, -3, 2, 6); // przednia szyba
      c.fillRect(3, -3, 1, 6);  // tylna szyba
      c.restore();
    }
  };
}

/** Prop: kontener blaszany (wyłącznie na utwardzonej zatoczce przydrożnej lub zapleczu farmy). */
function createYardContainerProp(id, x, y, angle, variant) {
  const pal = CONTAINER_COLORS[variant % CONTAINER_COLORS.length];
  return {
    id,
    kind: 'container',
    searchKind: 'shed',
    poiType: 'roadside_yard',
    anchorType: 'roadside_yard',
    label: 'Kontener na zatoczce',
    cueKind: 'sound',
    cueLabel: 'blacha',
    x,
    y,
    angle,
    sortY: y + 7,
    collider: makeObb(x, y, angle, -15, -6, 15, 6),
    drawShadow(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = 'rgba(0,0,0,0.40)';
      c.fillRect(-14, -3, 31, 12);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = '#24201b';
      c.fillRect(-15, -6, 30, 12);
      c.fillStyle = pal.body;
      c.fillRect(-14, -5, 28, 10);
      c.fillStyle = pal.hi;
      c.fillRect(-14, -5, 28, 2);
      c.fillStyle = pal.rib;
      for (let rx = -11; rx <= 11; rx += 4) {
        c.fillRect(rx, -5, 1, 10);
      }
      // Rdzawe przetarcia
      c.fillStyle = '#6c4430';
      c.fillRect(-8, 1, 4, 2);
      c.fillRect(5, -3, 3, 2);
      c.restore();
    }
  };
}

/** Prop: skrzynie/ładunek przy rampie ciężarówki lub w zatoczce. */
function createCrateStackProp(id, x, y, angle, poiType, anchorType) {
  return {
    id,
    kind: 'crate_pile',
    searchKind: 'wreck',
    poiType,
    anchorType,
    label: 'Skrzynie z ładunkiem',
    cueKind: 'sound',
    cueLabel: 'skrzypi',
    x,
    y,
    angle,
    sortY: y + 4,
    collider: makeObb(x, y, angle, -6, -4, 6, 4),
    drawShadow(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = 'rgba(0,0,0,0.36)';
      c.fillRect(-5, -2, 13, 8);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = '#2e2419';
      c.fillRect(-6, -4, 7, 7);
      c.fillStyle = '#786041';
      c.fillRect(-5, -3, 5, 5);
      c.fillStyle = '#927855';
      c.fillRect(-5, -3, 5, 1);
      c.fillStyle = '#2e2419';
      c.fillRect(0, -2, 6, 6);
      c.fillStyle = '#665037';
      c.fillRect(1, -1, 4, 4);
      c.restore();
    }
  };
}

/** Prop: samotna drewniana szopa (na skraju lasu lub nad wodą). */
function createLoneShedProp(id, x, y, angle, variant) {
  const roofTint = (variant & 1) === 0 ? '#5c4b3b' : '#525954';
  const roofHi = (variant & 1) === 0 ? '#73604c' : '#68706a';
  return {
    id,
    kind: 'shed',
    searchKind: 'shed',
    poiType: 'lone_shed',
    anchorType: 'forest_edge',
    label: 'Samotna szopa',
    cueKind: 'sound',
    cueLabel: 'skrzypi',
    x,
    y,
    angle,
    sortY: y + 10,
    collider: makeObb(x, y, angle, -15, -10, 15, 10),
    drawShadow(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = 'rgba(0,0,0,0.42)';
      c.fillRect(-13, -6, 32, 20);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      // Południowa ściana (~80°)
      c.fillStyle = '#3b3024';
      c.fillRect(-15, 6, 30, 5);
      c.fillStyle = '#574636';
      c.fillRect(-14, 7, 28, 3);
      // Drzwi szopy
      c.fillStyle = '#292018';
      c.fillRect(-3, 6, 6, 5);
      // Dach skośny
      c.fillStyle = '#28221c';
      c.fillRect(-16, -10, 32, 17);
      c.fillStyle = roofTint;
      c.fillRect(-15, -9, 30, 15);
      c.fillStyle = roofHi;
      c.fillRect(-15, -9, 30, 6);
      // Kalenica i łaty dachu
      c.fillStyle = '#3a3228';
      c.fillRect(-15, -2, 30, 1);
      c.fillStyle = '#6c4936';
      c.fillRect(4, -7, 6, 4);
      c.restore();
    }
  };
}

/** Prop: ułożona sterta szczap opałowych — WYŁĄCZNIE pod ścianą szopy/domu. */
function createShedWoodpileProp(id, x, y, angle) {
  return {
    id,
    kind: 'woodpile',
    searchableWood: true,
    poiType: 'lone_shed',
    anchorType: 'building_wall',
    label: 'Szczapy pod szopą',
    cueKind: 'sound',
    cueLabel: 'skrzypi',
    x,
    y,
    angle,
    sortY: y + 4,
    collider: makeObb(x, y, angle, -6, -3, 6, 3),
    drawShadow(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = 'rgba(0,0,0,0.36)';
      c.fillRect(-6, -1, 13, 6);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = '#33261b';
      c.fillRect(-6, -3, 12, 6);
      c.fillStyle = '#5c442f';
      c.fillRect(-5, -2, 10, 2);
      c.fillRect(-5, 0, 10, 2);
      c.fillStyle = '#a88a5e';
      c.fillRect(-6, -2, 1, 2);
      c.fillRect(5, -2, 1, 2);
      c.fillRect(-6, 0, 1, 2);
      c.fillRect(5, 0, 1, 2);
      c.restore();
    }
  };
}

/** Prop: powalone drzewo w lesie / na skraju lasu (naturalna skala dopasowana do żywych drzew). */
function createFallenLogProp(id, x, y, angle, variant) {
  const len = 10 + (variant % 3) * 2;
  const half = Math.floor(len * 0.5);
  return {
    id,
    kind: 'fallen_log',
    searchableWood: true,
    poiType: 'fallen_log',
    anchorType: 'forest',
    label: 'Powalone drzewo',
    cueKind: 'sound',
    cueLabel: 'szelest',
    x,
    y,
    angle,
    sortY: y + 2,
    collider: makeObb(x, y, angle, -half, -2, half, 2),
    drawShadow(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = 'rgba(0,0,0,0.32)';
      c.fillRect(-half, 1, len + 1, 3);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      // Smukły pień główny (skala 1:1 z żywymi drzewami)
      c.fillStyle = '#2d2319';
      c.fillRect(-half, -2, len, 4);
      c.fillStyle = '#564330';
      c.fillRect(-half + 1, -1, len - 2, 2);
      c.fillStyle = '#6f5941';
      c.fillRect(-half + 2, -1, len - 4, 1);
      // Jasne złamane czoło + odrobina mchu i drobna gałązka
      c.fillStyle = '#a38963';
      c.fillRect(-half, -1, 1, 2);
      c.fillStyle = '#473726';
      c.fillRect(half - 3, -3, 1, 2);
      c.fillRect(half - 1, 1, 1, 2);
      c.fillStyle = '#4e5d38';
      c.fillRect(-1, -1, 2, 1);
      c.restore();
    }
  };
}

/** Budynek mieszkalny z wejściem [E] (kompozycyjny wariant dla Farmy lub Wioski Outbackowej). */
function createCompositionalHouse(id, x, y, angle, seedU32, salt, poiType, label = 'Opuszczony dom') {
  const pal = HOUSE_PALETTES[Math.floor(rand2D(seedU32, x, y, salt + 1) * HOUSE_PALETTES.length)];
  const w = 50 + Math.floor(rand2D(seedU32, x, y, salt + 2) * 6) * 2; // 50..60
  const d = 24 + Math.floor(rand2D(seedU32, x, y, salt + 3) * 3) * 2; // 24..28
  const hasPorch = rand2D(seedU32, x, y, salt + 4) < 0.72;
  const hasChimney = rand2D(seedU32, x, y, salt + 5) < 0.80;
  const holeX = 8 + Math.floor(rand2D(seedU32, x, y, salt + 6) * Math.max(4, w - 22));
  const holeY = 4 + Math.floor(rand2D(seedU32, x, y, salt + 7) * Math.max(4, d - 12));
  const winOff = Math.round(w * 0.28);

  return {
    id,
    kind: 'rect',
    name: label,
    poiType,
    x,
    y,
    w,
    d,
    angle: normalizeBuildingAngle(angle),
    wallH: WALL_H_TOP_DOWN,
    wall: pal.wall,
    wallShade: pal.wallShade,
    roofTop: pal.roofTop,
    roofBot: pal.roofBot,
    ridge: pal.ridge,
    roofStyle: pal.style,
    overhang: 2,
    hasChimney,
    porch: hasPorch ? { w: Math.min(32, w - 18), d: 6, offsetX: 0 } : null,
    door: { offsetX: 0, w: 6, h: 4, style: 'house' },
    entryZone: { offsetX: 0, w: 14, d: 8, label: '[E] Wejdź do domu' },
    windows: [
      { offsetX: -winOff, yOff: 1, w: 6, h: 3 },
      { offsetX: winOff, yOff: 1, w: 6, h: 3 }
    ],
    holes: rand2D(seedU32, x, y, salt + 8) < 0.78 ? [[holeX, holeY, 6, 4]] : []
  };
}

/** Budynek gospodarczy (stodoła / warsztat — bez pełnego wnętrza, urozmaica kompozycję farm i wiosek). */
function createCompositionalBarn(id, x, y, angle, seedU32, salt, poiType, label = 'Stodoła') {
  const pal = BARN_PALETTES[Math.floor(rand2D(seedU32, x, y, salt + 1) * BARN_PALETTES.length)];
  const isWorkshop = rand2D(seedU32, x, y, salt + 2) < 0.45;
  const w = isWorkshop ? 42 + Math.floor(rand2D(seedU32, x, y, salt + 3) * 3) * 2 : 52 + Math.floor(rand2D(seedU32, x, y, salt + 3) * 4) * 2;
  const d = isWorkshop ? 20 + Math.floor(rand2D(seedU32, x, y, salt + 4) * 2) * 2 : 24 + Math.floor(rand2D(seedU32, x, y, salt + 4) * 2) * 2;
  const holeX = 10 + Math.floor(rand2D(seedU32, x, y, salt + 5) * Math.max(4, w - 24));
  const holeY = 4 + Math.floor(rand2D(seedU32, x, y, salt + 6) * Math.max(4, d - 12));

  return {
    id,
    kind: 'rect',
    name: isWorkshop ? 'Warsztat / wiata' : label,
    poiType,
    x,
    y,
    w,
    d,
    angle: normalizeBuildingAngle(angle),
    wallH: WALL_H_TOP_DOWN,
    wall: pal.wall,
    wallShade: pal.wallShade,
    roofTop: pal.roofTop,
    roofBot: pal.roofBot,
    ridge: pal.ridge,
    roofStyle: pal.style,
    overhang: isWorkshop ? 1 : 2,
    hasChimney: false,
    door: { offsetX: isWorkshop ? -5 : 0, w: isWorkshop ? 8 : 12, h: 4, style: isWorkshop ? 'shed' : 'barn' },
    windows: isWorkshop ? [{ offsetX: 10, yOff: 1, w: 6, h: 3 }] : [],
    holes: rand2D(seedU32, x, y, salt + 7) < 0.7 ? [[holeX, holeY, 6, 4]] : []
  };
}

/** Okrągły silos gospodarczy (opcjonalny moduł dużej farmy). */
function createCompositionalSilo(id, x, y, poiType) {
  return {
    id,
    kind: 'silo',
    name: 'Silos',
    poiType,
    x,
    y,
    r: 10,
    colliderR: 10,
    wallH: 8,
    wall: '#777c80',
    wallShade: '#575b5e',
    roofBase: '#626669',
    roofMid: '#8b9194',
    roofTop: '#b4b9bc'
  };
}

function isDrySite(seedU32, x, y, getGlobalMainRoadX, maxWater = -0.45) {
  const distMain = Math.abs(x - getGlobalMainRoadX(y));
  return sampleWaterSignedDepth(seedU32, x, y, 0, distMain) <= maxWater;
}

/**
 * Generuje kompozycyjną Dużą Farmę (full_farm) przy szosie lub drodze bocznej.
 * Każda farma ma unikalny zestaw modułów: dom z [E], opcjonalną stodołę/warsztat,
 * silos, szczapy przy ścianie i wrak/skrzynie na podjeździe.
 */
function tryPlaceFullFarm(out, ctx) {
  const { cx, cy, x0, y0, x1, y1, seedU32, sideRoads, getGlobalMainRoadX, getGlobalMainRoadSlope, getRanchDirtRoadY, distToSideRoads } = ctx;

  let hx = 0;
  let hy = 0;
  let rx = 0;
  let bAngle = 0;
  let side = 1;
  let ok = false;

  for (let attempt = 0; attempt < 6 && !ok; attempt++) {
    const py = Math.round(y0 + 96 + rand2D(seedU32, cx + attempt * 7, cy, 961 + attempt) * (y1 - y0 - 192));
    rx = getGlobalMainRoadX(py);
    const slope = getGlobalMainRoadSlope(py);
    bAngle = normalizeBuildingAngle(Math.atan2(-slope * 0.68, 1));
    const prefSide = rand2D(seedU32, cx + attempt * 3, cy, 962) < 0.5 ? -1 : 1;

    for (let s = 0; s < 2; s++) {
      side = s === 0 ? prefSide : -prefSide;
      const dist = 80 + Math.round(rand2D(seedU32, cx + attempt, cy, 963 + s) * 26);
      hx = Math.round(rx + side * dist);
      hy = py;
      if (hx < x0 + 72 || hx > x1 - 72) continue;
      if (getOutsideRanchFactor(hx, hy) < 0.65) continue;
      if (!isDrySite(seedU32, hx, hy, getGlobalMainRoadX, -0.40)) continue;
      if (Math.abs(hy - getRanchDirtRoadY(hx)) < 48) continue;
      if (sideRoads.length > 0 && distToSideRoads(hx, hy, sideRoads) < 34) continue;
      ok = true;
      break;
    }
  }
  if (!ok) return false;

  const house = createCompositionalHouse(`poi_farm_house_${cx}_${cy}`, hx, hy, bAngle, seedU32, 970, 'full_farm', 'Dom na farmie');
  out.buildings.push(house);
  // Podwórze (klepisko) + zjazd łączący podwórze z szosą
  out.pads.push({ cx: hx, cy: hy + 4, rx: 68, ry: 48, angle: bAngle, style: 'dirt', feather: 0.45, respectRoads: true });
  out.pads.push({ cx: Math.round((hx + rx) * 0.5), cy: hy + 6, rx: 38, ry: 16, angle: bAngle, style: 'gravel', feather: 0.45, respectRoads: true });
  out.zones.push({ x: hx, y: hy, r: 78 });

  // Moduł A (72%): Stodoła lub warsztat na jednym z 3 slotów (góra-bok, dół-bok, za domem)
  let barn = null;
  if (rand2D(seedU32, cx, cy, 975) < 0.72) {
    const slotRoll = Math.floor(rand2D(seedU32, cx, cy, 976) * 3);
    const bx = slotRoll === 0
      ? Math.round(hx + side * 52)
      : slotRoll === 1
        ? Math.round(hx + side * 44)
        : Math.round(hx + side * 12);
    const by = slotRoll === 0
      ? Math.round(hy - 44)
      : slotRoll === 1
        ? Math.round(hy + 46)
        : Math.round(hy - 56);
    if (
      bx > x0 + 64 && bx < x1 - 64 && by > y0 + 54 && by < y1 - 54 &&
      Math.abs(bx - getGlobalMainRoadX(by)) > 64 &&
      isDrySite(seedU32, bx, by, getGlobalMainRoadX, -0.45) &&
      Math.abs(by - getRanchDirtRoadY(bx)) > 36
    ) {
      barn = createCompositionalBarn(`poi_farm_barn_${cx}_${cy}`, bx, by, bAngle, seedU32, 980, 'full_farm', 'Stodoła');
      out.buildings.push(barn);
      out.pads.push({ cx: bx, cy: by + 2, rx: 46, ry: 34, angle: bAngle, style: 'dirt', feather: 0.45, respectRoads: true });
      out.zones.push({ x: bx, y: by, r: 52 });
    }
  }

  // Moduł B (36%): Okrągły silos przy stodole
  if (barn && rand2D(seedU32, cx, cy, 985) < 0.36) {
    const sx = Math.round(barn.x + side * (barn.w * 0.5 + 16));
    const sy = Math.round(barn.y - 4);
    if (sx > x0 + 40 && sx < x1 - 40 && isDrySite(seedU32, sx, sy, getGlobalMainRoadX, -0.40)) {
      out.buildings.push(createCompositionalSilo(`poi_farm_silo_${cx}_${cy}`, sx, sy, 'full_farm'));
      out.zones.push({ x: sx, y: sy, r: 22 });
    }
  }

  // Moduł C (70%): Sterta szczap bezpośrednio przy bocznej ścianie domu lub stodoły
  if (rand2D(seedU32, cx, cy, 988) < 0.70) {
    const anchor = barn && rand2D(seedU32, cx, cy, 989) < 0.5 ? barn : house;
    const wx = Math.round(anchor.x - side * (anchor.w * 0.5 + 10));
    const wy = Math.round(anchor.y + 4);
    if (Math.abs(wx - getGlobalMainRoadX(wy)) > 34 && isDrySite(seedU32, wx, wy, getGlobalMainRoadX, -0.35)) {
      out.props.push(createShedWoodpileProp(`poi_farm_wood_${cx}_${cy}`, wx, wy, anchor.angle));
    }
  }

  // Moduł D (50%): Skrzynie gospodarcze lub porzucone auto na podjeździe
  const yardRoll = rand2D(seedU32, cx, cy, 991);
  if (yardRoll < 0.50) {
    const px = Math.round(hx - side * 26);
    const py2 = Math.round(hy + 28);
    if (Math.abs(px - getGlobalMainRoadX(py2)) > 34 && isDrySite(seedU32, px, py2, getGlobalMainRoadX, -0.35)) {
      if (yardRoll < 0.25) {
        out.props.push(createCrateStackProp(`poi_farm_crates_${cx}_${cy}`, px, py2, bAngle + 0.12, 'full_farm', 'farm_yard'));
      } else {
        out.props.push(createCarWithTrailerProp(`poi_farm_car_${cx}_${cy}`, px, py2, bAngle, Math.floor(rand2D(seedU32, cx, cy, 992) * 8)));
      }
    }
  }

  return true;
}

/**
 * Generuje bardzo rzadką Wioskę Outbackową (outback_village): 3–5 budynków po obu stronach szosy
 * (2–3 domy z wejściem [E] + 1–2 warsztaty/stodoły, żwirowe place, kontener/wrak na placu).
 */
function tryPlaceOutbackVillage(out, ctx) {
  const { cx, cy, x0, y0, x1, y1, seedU32, getGlobalMainRoadX, getGlobalMainRoadSlope, getRanchDirtRoadY } = ctx;
  const midY = Math.round((y0 + y1) * 0.5);
  const rxMid = getGlobalMainRoadX(midY);
  if (rxMid < x0 + 185 || rxMid > x1 - 185) return false;
  if (getOutsideRanchFactor(rxMid, midY) < 0.85) return false;

  // Kandydaci na 5 slotów po obu stronach szosy (W/E, góra/środek/dół)
  const slots = [
    { side: -1, dy: -92, role: 'house', label: 'Dom we wsi' },
    { side: 1, dy: -74, role: 'house', label: 'Dom przy szosie' },
    { side: -1, dy: 68, role: 'barn', label: 'Warsztat wiejski' },
    { side: 1, dy: 82, role: 'house', label: 'Stary sklepik' },
    { side: -1, dy: -12, role: 'barn', label: 'Szopa gospodarcza' }
  ];

  // Losowo 4 albo 5 aktywnych slotów (jeśli woda wykluczy część, wymagamy min. 3)
  const targetCount = rand2D(seedU32, cx, cy, 1011) < 0.55 ? 4 : 5;
  const placedBuildings = [];

  for (let i = 0; i < slots.length && placedBuildings.length < targetCount; i++) {
    const sl = slots[i];
    const jitterY = Math.round((rand2D(seedU32, cx, cy, 1020 + i * 3) - 0.5) * 26);
    const by = midY + sl.dy + jitterY;
    if (by < y0 + 62 || by > y1 - 62) continue;
    const rx = getGlobalMainRoadX(by);
    const dist = 78 + Math.round(rand2D(seedU32, cx, cy, 1021 + i * 3) * 30);
    const bx = Math.round(rx + sl.side * dist);
    if (bx < x0 + 64 || bx > x1 - 64) continue;
    if (!isDrySite(seedU32, bx, by, getGlobalMainRoadX, -0.45)) continue;
    if (Math.abs(by - getRanchDirtRoadY(bx)) < 44) continue;

    // Zapobiegaj nakładaniu się z już postawionymi budynkami wioski
    let overlap = false;
    for (let j = 0; j < placedBuildings.length; j++) {
      if (Math.hypot(bx - placedBuildings[j].x, by - placedBuildings[j].y) < 76) {
        overlap = true;
        break;
      }
    }
    if (overlap) continue;

    const slope = getGlobalMainRoadSlope(by);
    const bAngle = normalizeBuildingAngle(Math.atan2(-slope * 0.68, 1));
    const b = sl.role === 'house'
      ? createCompositionalHouse(`poi_village_house_${cx}_${cy}_${i}`, bx, by, bAngle, seedU32, 1040 + i * 11, 'outback_village', sl.label)
      : createCompositionalBarn(`poi_village_barn_${cx}_${cy}_${i}`, bx, by, bAngle, seedU32, 1040 + i * 11, 'outback_village', sl.label);

    placedBuildings.push({ ...b, _side: sl.side, _rx: rx });
  }

  // Wymagamy co najmniej 3 budynków, by uznać to za wioskę
  if (placedBuildings.length < 3) return false;

  for (let i = 0; i < placedBuildings.length; i++) {
    const pb = placedBuildings[i];
    const side = pb._side;
    const rx = pb._rx;
    delete pb._side;
    delete pb._rx;
    out.buildings.push(pb);
    out.pads.push({ cx: pb.x, cy: pb.y + 4, rx: 56, ry: 38, angle: pb.angle, style: 'gravel', feather: 0.45, respectRoads: true });
    out.pads.push({ cx: Math.round((pb.x + rx) * 0.5), cy: pb.y + 4, rx: 32, ry: 14, angle: pb.angle, style: 'gravel', feather: 0.45, respectRoads: true });
    out.zones.push({ x: pb.x, y: pb.y, r: 64 });

    // Szczapy pod ścianą pierwszego domu/warsztatu
    if (i === 0) {
      const wx = Math.round(pb.x - side * (pb.w * 0.5 + 10));
      const wy = Math.round(pb.y + 3);
      if (Math.abs(wx - getGlobalMainRoadX(wy)) > 34 && isDrySite(seedU32, wx, wy, getGlobalMainRoadX, -0.35)) {
        out.props.push(createShedWoodpileProp(`poi_village_wood_${cx}_${cy}`, wx, wy, pb.angle));
      }
    }
  }

  // 1 porzucone auto lub kontener na żwirowym placu wioski
  const anchorB = placedBuildings[placedBuildings.length - 1];
  const px = Math.round(anchorB.x);
  const py = Math.round(anchorB.y + 34);
  if (py < y1 - 36 && Math.abs(px - getGlobalMainRoadX(py)) > 36 && isDrySite(seedU32, px, py, getGlobalMainRoadX, -0.35)) {
    if (rand2D(seedU32, cx, cy, 1091) < 0.5) {
      out.props.push(createYardContainerProp(`poi_village_cont_${cx}_${cy}`, px, py, anchorB.angle, Math.floor(rand2D(seedU32, cx, cy, 1092) * 6)));
    } else {
      out.props.push(createCrateStackProp(`poi_village_crates_${cx}_${cy}`, px, py, anchorB.angle, 'outback_village', 'village_plaza'));
    }
  }

  return true;
}

/**
 * Generuje deterministyczne, przyczynowe POI dla chunku `(cx, cy)` poza ranczem `(0,0)`.
 * Zwraca `{ buildings, props, pads, zones }`.
 *
 * W2.3a + W2.3b obejmuje:
 *  - Wielką Pustkę (~75-85% pustych chunków poza szosą),
 *  - Bardzo rzadką `outback_village` (3–5 budynków, w tym 2–3 domy z wejściem [E]),
 *  - Kompozycyjną `full_farm` (dom z wejściem [E] + unikalna kombinacja stodoły/silosu/opału/podjazdu),
 *  - Przydrożne `roadside_truck`, `car_trailer`, `roadside_yard` (kontener wyłącznie na zatoczce),
 *  - Pozadrogowe `lone_shed` + szczapy pod ścianą (na skraju lasu / przy drodze bocznej),
 *  - Naturalne `fallen_log` (wyłącznie w lesie / na skraju lasu).
 */
export function generateChunkCausalPois(params) {
  const {
    cx,
    cy,
    x0,
    y0,
    x1,
    y1,
    seedU32,
    sideRoads,
    getGlobalMainRoadX,
    getGlobalMainRoadSlope,
    getRanchDirtRoadY,
    distToSideRoads
  } = params;

  const buildings = [];
  const props = [];
  const pads = [];
  const zones = [];
  const out = { buildings, props, pads, zones };

  if (cx === 0 && cy === 0) {
    return out;
  }

  const midY = (y0 + y1) * 0.5;
  const roadXAtMid = getGlobalMainRoadX(midY);
  const hasHighwayInChunk = roadXAtMid >= x0 + 90 && roadXAtMid <= x1 - 90;

  // 1A. Bardzo rzadka Wioska Outbackowa na głównej szosie (1 na ~7 chunków pionowych, min. 3 chunki od rancza)
  const vBand = Math.floor(cy / 7);
  const vTargetSub = Math.floor(rand2D(seedU32, vBand, 31, 1001) * 7);
  const isVillageCandidate =
    hasHighwayInChunk &&
    Math.abs(cy) >= 3 &&
    (((cy % 7) + 7) % 7) === vTargetSub;

  let placedMajorHighwayPoi = false;
  if (isVillageCandidate) {
    placedMajorHighwayPoi = tryPlaceOutbackVillage(out, params);
  }

  // 1B. Przydrożne zdarzenia i kompozycyjne Duże Farmy wzdłuż głównej szosy (1 na ~2 chunki pionowe)
  const hwBand = Math.floor(cy / 2);
  const hwTargetSub = Math.floor(rand2D(seedU32, hwBand, 17, 905) * 2);
  const isSelectedHighwayChunk =
    !placedMajorHighwayPoi &&
    hasHighwayInChunk &&
    rand2D(seedU32, hwBand, 19, 906) < 0.88 &&
    (((cy % 2) + 2) % 2) === hwTargetSub;

  // 1C. Makro-alokator 2×2 chunków dla rzadkich samotnych szop poza szosą (Wielka Pustka ~80%)
  const macroX = Math.floor(cx / 2);
  const macroY = Math.floor(cy / 2);
  const macroActive = rand2D(seedU32, macroX, macroY, 901) < 0.68;
  const targetSubX = rand2D(seedU32, macroX, macroY, 902) < 0.5 ? 0 : 1;
  const targetSubY = rand2D(seedU32, macroX, macroY, 903) < 0.5 ? 0 : 1;
  const isSelectedOffroadChunk =
    !hasHighwayInChunk &&
    macroActive &&
    ((cx % 2) + 2) % 2 === targetSubX &&
    ((cy % 2) + 2) % 2 === targetSubY;

  if (isSelectedHighwayChunk) {
    const kindRoll = rand2D(seedU32, cx, cy, 911);
    const variant = Math.floor(rand2D(seedU32, cx, cy, 912) * 16);
    const py = Math.round(y0 + 110 + rand2D(seedU32, cx, cy, 913) * (y1 - y0 - 220));
    const rx = getGlobalMainRoadX(py);
    const slope = getGlobalMainRoadSlope(py);
    const roadAngle = Math.atan2(1, slope); // oś wzdłuż szosy
    const side = rand2D(seedU32, cx, cy, 914) < 0.5 ? -1 : 1;

    if (kindRoll < 0.38) {
      // Kompozycyjna Duża Farma przy szosie (z wejściem [E] do domu)
      tryPlaceFullFarm(out, params);
    } else if (kindRoll < 0.62) {
      // Porzucona ciężarówka na poboczu szosy
      const tx = Math.round(rx + side * 30);
      if (
        tx > x0 + 50 && tx < x1 - 50 &&
        getOutsideRanchFactor(tx, py) > 0.65 &&
        isDrySite(seedU32, tx, py, getGlobalMainRoadX, -0.45) &&
        Math.abs(py - getRanchDirtRoadY(tx)) > 36
      ) {
        const jitterA = (rand2D(seedU32, cx, cy, 915) - 0.5) * 0.16;
        const a = roadAngle + jitterA;
        props.push(createRoadsideTruckProp(`poi_truck_${cx}_${cy}`, tx, py, a, variant));
        pads.push({ cx: tx, cy: py, rx: 32, ry: 22, angle: a, style: 'gravel', feather: 0.45, respectRoads: true });
        zones.push({ x: tx, y: py, r: 42 });
        const bx = Math.round(tx - Math.cos(a) * 26 + side * 6);
        const by = Math.round(py - Math.sin(a) * 26);
        if (isDrySite(seedU32, bx, by, getGlobalMainRoadX, -0.35)) {
          props.push(createCrateStackProp(`poi_truck_crate_${cx}_${cy}`, bx, by, a + 0.25, 'roadside_truck', 'highway_shoulder'));
        }
      }
    } else if (kindRoll < 0.82) {
      // Porzucone auto z przyczepą na poboczu szosy
      const tx = Math.round(rx + side * 28);
      if (
        tx > x0 + 50 && tx < x1 - 50 &&
        getOutsideRanchFactor(tx, py) > 0.65 &&
        isDrySite(seedU32, tx, py, getGlobalMainRoadX, -0.45) &&
        Math.abs(py - getRanchDirtRoadY(tx)) > 36
      ) {
        const a = roadAngle + (rand2D(seedU32, cx, cy, 916) - 0.5) * 0.18;
        props.push(createCarWithTrailerProp(`poi_trailer_${cx}_${cy}`, tx, py, a, variant));
        pads.push({ cx: tx, cy: py, rx: 28, ry: 18, angle: a, style: 'gravel', feather: 0.45, respectRoads: true });
        zones.push({ x: tx, y: py, r: 36 });
      }
    } else {
      // Utwardzona zatoczka przydrożna z kontenerem (JEDYNE miejsce na kontener przy drodze!)
      const tx = Math.round(rx + side * 62);
      if (
        tx > x0 + 64 && tx < x1 - 64 &&
        getOutsideRanchFactor(tx, py) > 0.65 &&
        isDrySite(seedU32, tx, py, getGlobalMainRoadX, -0.50) &&
        Math.abs(py - getRanchDirtRoadY(tx)) > 44
      ) {
        const yardAngle = roadAngle + Math.PI * 0.5;
        pads.push({ cx: tx, cy: py, rx: 44, ry: 32, angle: roadAngle, style: 'gravel', feather: 0.45, respectRoads: true });
        pads.push({ cx: Math.round((tx + rx) * 0.5), cy: py, rx: 24, ry: 14, angle: roadAngle, style: 'dirt', feather: 0.45, respectRoads: true });
        props.push(createYardContainerProp(`poi_yard_cont_${cx}_${cy}`, tx, py, yardAngle, variant));
        const cx2 = Math.round(tx + side * 12);
        const cy2 = Math.round(py + 16);
        props.push(createCrateStackProp(`poi_yard_crate_${cx}_${cy}`, cx2, cy2, yardAngle + 0.15, 'roadside_yard', 'roadside_yard'));
        zones.push({ x: tx, y: py, r: 52 });
      }
    }
  } else if (isSelectedOffroadChunk) {
    // Chunk poza główną szosą -> Samotna szopa WYŁĄCZNIE na skraju lasu lub blisko drogi bocznej
    for (let attempt = 0; attempt < 10; attempt++) {
      const sx = Math.round(x0 + 84 + rand2D(seedU32, cx * 13 + attempt, cy, 921) * (x1 - x0 - 168));
      const sy = Math.round(y0 + 74 + rand2D(seedU32, cx, cy * 17 + attempt, 922) * (y1 - y0 - 148));
      if (getOutsideRanchFactor(sx, sy) < 0.7) continue;
      if (!isDrySite(seedU32, sx, sy, getGlobalMainRoadX, -0.55)) continue;
      const fStr = sampleForestStrength(seedU32, sx, sy);
      const nearSideRoad = sideRoads.length > 0 && distToSideRoads(sx, sy, sideRoads) < 70;
      const isForestEdge = fStr >= GEO_CONFIG.forestEdgeStart - 0.06 && fStr <= GEO_CONFIG.forestCoreStart + 0.08;
      if (!isForestEdge && !nearSideRoad) continue;
      if (sideRoads.length > 0 && distToSideRoads(sx, sy, sideRoads) < 24) continue;
      if (Math.abs(sy - getRanchDirtRoadY(sx)) < 28) continue;

      const angle = -0.27 + (rand2D(seedU32, cx, cy, 923) - 0.5) * 0.25;
      const variant = Math.floor(rand2D(seedU32, cx, cy, 924) * 8);
      pads.push({ cx: sx, cy: sy, rx: 32, ry: 24, angle, style: 'dirt', feather: 0.45, respectRoads: true });
      props.push(createLoneShedProp(`poi_shed_${cx}_${cy}`, sx, sy, angle, variant));
      const wx = Math.round(sx + Math.cos(angle) * 20);
      const wy = Math.round(sy + Math.sin(angle) * 20 + 2);
      if (isDrySite(seedU32, wx, wy, getGlobalMainRoadX, -0.35)) {
        props.push(createShedWoodpileProp(`poi_shed_wood_${cx}_${cy}`, wx, wy, angle));
      }
      zones.push({ x: sx, y: sy, r: 42 });
      break;
    }
  }

  // 2. Naturalne powalone drzewa (opał) — WYŁĄCZNIE wewnątrz lub na skraju prawdziwego lasu
  for (let slot = 0; slot < 2; slot++) {
    if (rand2D(seedU32, cx * 7 + slot, cy, 941) >= 0.48) continue;
    for (let attempt = 0; attempt < 6; attempt++) {
      const lx = Math.round(x0 + 54 + rand2D(seedU32, cx * 19 + slot, cy * 5 + attempt, 943) * (x1 - x0 - 108));
      const ly = Math.round(y0 + 48 + rand2D(seedU32, cx * 5 + attempt, cy * 19 + slot, 947) * (y1 - y0 - 96));
      if (getOutsideRanchFactor(lx, ly) < 0.6) continue;
      if (sampleForestStrength(seedU32, lx, ly) < GEO_CONFIG.forestEdgeStart) continue;
      if (!isDrySite(seedU32, lx, ly, getGlobalMainRoadX, -0.40)) continue;
      if (Math.abs(lx - getGlobalMainRoadX(ly)) < 46) continue;
      if (Math.abs(ly - getRanchDirtRoadY(lx)) < 26) continue;
      if (sideRoads.length > 0 && distToSideRoads(lx, ly, sideRoads) < 26) continue;

      let tooClose = false;
      for (let z = 0; z < zones.length; z++) {
        if (Math.hypot(lx - zones[z].x, ly - zones[z].y) < zones[z].r + 18) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const angle = (rand2D(seedU32, lx, ly, 953) - 0.5) * Math.PI;
      const variant = Math.floor(rand2D(seedU32, lx, ly, 957) * 6);
      props.push(createFallenLogProp(`poi_log_${cx}_${cy}_${slot}`, lx, ly, angle, variant));
      zones.push({ x: lx, y: ly, r: 18 });
      break;
    }
  }

  return out;
}
