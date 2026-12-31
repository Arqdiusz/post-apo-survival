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

/** Prop: powalone drzewo w lesie / na skraju lasu (naturalne źródło opału). */
function createFallenLogProp(id, x, y, angle, variant) {
  const len = 16 + (variant % 3) * 4;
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
    sortY: y + 3,
    collider: makeObb(x, y, angle, -half, -3, half, 3),
    drawShadow(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = 'rgba(0,0,0,0.34)';
      c.fillRect(-half, 0, len + 2, 5);
      c.restore();
    },
    draw(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      // Pień główny
      c.fillStyle = '#2d2319';
      c.fillRect(-half, -3, len, 6);
      c.fillStyle = '#52402e';
      c.fillRect(-half + 1, -2, len - 2, 4);
      c.fillStyle = '#6c563f';
      c.fillRect(-half + 2, -2, len - 4, 2);
      // Złamane jasne czoło / wyrwane korzenie
      c.fillStyle = '#a38963';
      c.fillRect(-half, -2, 2, 4);
      // Małe odnogi gałęzi
      c.fillStyle = '#473726';
      c.fillRect(half - 4, -5, 2, 3);
      c.fillRect(half - 2, 2, 2, 3);
      c.fillStyle = '#4e5d38'; // mech na powalonym pniu
      c.fillRect(-2, -2, 4, 2);
      c.restore();
    }
  };
}

/**
 * Generuje deterministyczne, przyczynowe POI dla chunku `(cx, cy)` poza ranczem `(0,0)`.
 * Zwraca `{ buildings, props, pads, zones }`.
 *
 * W2.3a obejmuje:
 *  - Wielką Pustkę (makro-siatka 2×2 chunków, max 1 ludzkie POI na makro-komórkę, ~65% szans),
 *  - `roadside_truck`, `car_trailer`, `roadside_yard` (przy szosie),
 *  - `lone_shed` + szczapy pod ścianą (na skraju lasu),
 *  - `fallen_log` (wyłącznie w lesie / na skraju lasu).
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

  if (cx === 0 && cy === 0) {
    return { buildings, props, pads, zones };
  }

  const midY = (y0 + y1) * 0.5;
  const roadXAtMid = getGlobalMainRoadX(midY);
  const hasHighwayInChunk = roadXAtMid >= x0 + 90 && roadXAtMid <= x1 - 90;

  // 1A. Przydrożne zdarzenia wzdłuż głównej szosy (1 na ~3 chunki pionowe -> duża pustka + regularne odkrycia na trasie)
  const hwBand = Math.floor(cy / 3);
  const hwTargetSub = Math.floor(rand2D(seedU32, hwBand, 17, 905) * 3);
  const isSelectedHighwayChunk =
    hasHighwayInChunk &&
    rand2D(seedU32, hwBand, 19, 906) < 0.85 &&
    (((cy % 3) + 3) % 3) === hwTargetSub;

  // 1B. Makro-alokator 2×2 chunków dla rzadkich samotnych szop poza szosą (Wielka Pustka ~80-85%)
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
    if (true) {
      // Chunk z główną szosą -> prefaby WYŁĄCZNIE przydrożne (Truck / Auto z przyczepą / Utwardzona zatoczka z kontenerem)
      const kindRoll = rand2D(seedU32, cx, cy, 911);
      const variant = Math.floor(rand2D(seedU32, cx, cy, 912) * 16);
      const py = Math.round(y0 + 110 + rand2D(seedU32, cx, cy, 913) * (y1 - y0 - 220));
      const rx = getGlobalMainRoadX(py);
      const slope = getGlobalMainRoadSlope(py);
      const roadAngle = Math.atan2(1, slope); // oś wzdłuż szosy
      const side = rand2D(seedU32, cx, cy, 914) < 0.5 ? -1 : 1;

      if (kindRoll < 0.40) {
        // Porzucona ciężarówka na poboczu szosy
        const tx = Math.round(rx + side * 30);
        if (
          tx > x0 + 50 && tx < x1 - 50 &&
          getOutsideRanchFactor(tx, py) > 0.65 &&
          sampleWaterSignedDepth(seedU32, tx, py) <= -0.45 &&
          Math.abs(py - getRanchDirtRoadY(tx)) > 36
        ) {
          const jitterA = (rand2D(seedU32, cx, cy, 915) - 0.5) * 0.16;
          const a = roadAngle + jitterA;
          props.push(createRoadsideTruckProp(`poi_truck_${cx}_${cy}`, tx, py, a, variant));
          pads.push({ cx: tx, cy: py, rx: 32, ry: 22, angle: a, tint: 'yard' });
          zones.push({ x: tx, y: py, r: 42 });
          // Skrzynia z ładunkiem przy tylnej rampie
          const bx = Math.round(tx - Math.cos(a) * 26 + side * 6);
          const by = Math.round(py - Math.sin(a) * 26);
          if (sampleWaterSignedDepth(seedU32, bx, by) <= -0.35) {
            props.push(createCrateStackProp(`poi_truck_crate_${cx}_${cy}`, bx, by, a + 0.25, 'roadside_truck', 'highway_shoulder'));
          }
        }
      } else if (kindRoll < 0.72) {
        // Porzucone auto z przyczepą na poboczu szosy
        const tx = Math.round(rx + side * 28);
        if (
          tx > x0 + 50 && tx < x1 - 50 &&
          getOutsideRanchFactor(tx, py) > 0.65 &&
          sampleWaterSignedDepth(seedU32, tx, py) <= -0.45 &&
          Math.abs(py - getRanchDirtRoadY(tx)) > 36
        ) {
          const a = roadAngle + (rand2D(seedU32, cx, cy, 916) - 0.5) * 0.18;
          props.push(createCarWithTrailerProp(`poi_trailer_${cx}_${cy}`, tx, py, a, variant));
          pads.push({ cx: tx, cy: py, rx: 28, ry: 18, angle: a, tint: 'yard' });
          zones.push({ x: tx, y: py, r: 36 });
        }
      } else {
        // Utwardzona zatoczka przydrożna z kontenerem (JEDYNE miejsce na kontener przy drodze!)
        const tx = Math.round(rx + side * 62);
        if (
          tx > x0 + 64 && tx < x1 - 64 &&
          getOutsideRanchFactor(tx, py) > 0.65 &&
          sampleWaterSignedDepth(seedU32, tx, py) <= -0.50 &&
          Math.abs(py - getRanchDirtRoadY(tx)) > 44
        ) {
          const yardAngle = roadAngle + Math.PI * 0.5;
          pads.push({ cx: tx, cy: py, rx: 44, ry: 32, angle: roadAngle, tint: 'yard' });
          // Krótki żwirowy wjazd łączący zatoczkę z szosą
          pads.push({ cx: Math.round((tx + rx) * 0.5), cy: py, rx: 24, ry: 14, angle: roadAngle, tint: 'dirt' });
          props.push(createYardContainerProp(`poi_yard_cont_${cx}_${cy}`, tx, py, yardAngle, variant));
          const cx2 = Math.round(tx + side * 12);
          const cy2 = Math.round(py + 16);
          props.push(createCrateStackProp(`poi_yard_crate_${cx}_${cy}`, cx2, cy2, yardAngle + 0.15, 'roadside_yard', 'roadside_yard'));
          zones.push({ x: tx, y: py, r: 52 });
        }
      }
    }
  } else if (isSelectedOffroadChunk) {
    // Chunk poza główną szosą -> Samotna szopa WYŁĄCZNIE na skraju lasu lub blisko drogi bocznej
      for (let attempt = 0; attempt < 10; attempt++) {
        const sx = Math.round(x0 + 84 + rand2D(seedU32, cx * 13 + attempt, cy, 921) * (x1 - x0 - 168));
        const sy = Math.round(y0 + 74 + rand2D(seedU32, cx, cy * 17 + attempt, 922) * (y1 - y0 - 148));
        if (getOutsideRanchFactor(sx, sy) < 0.7) continue;
        if (sampleWaterSignedDepth(seedU32, sx, sy) > -0.55) continue;
        const fStr = sampleForestStrength(seedU32, sx, sy);
        const nearSideRoad = sideRoads.length > 0 && distToSideRoads(sx, sy, sideRoads) < 70;
        const isForestEdge = fStr >= GEO_CONFIG.forestEdgeStart - 0.06 && fStr <= GEO_CONFIG.forestCoreStart + 0.08;
        if (!isForestEdge && !nearSideRoad) continue;
        if (sideRoads.length > 0 && distToSideRoads(sx, sy, sideRoads) < 24) continue;
        if (Math.abs(sy - getRanchDirtRoadY(sx)) < 28) continue;

        const angle = -0.27 + (rand2D(seedU32, cx, cy, 923) - 0.5) * 0.25;
        const variant = Math.floor(rand2D(seedU32, cx, cy, 924) * 8);
        pads.push({ cx: sx, cy: sy, rx: 32, ry: 24, angle, tint: 'dirt' });
        props.push(createLoneShedProp(`poi_shed_${cx}_${cy}`, sx, sy, angle, variant));
        // Ułożona sterta szczap bezpośrednio pod boczną ścianą szopy
        const wx = Math.round(sx + Math.cos(angle) * 20);
        const wy = Math.round(sy + Math.sin(angle) * 20 + 2);
        if (sampleWaterSignedDepth(seedU32, wx, wy) <= -0.35) {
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
      if (sampleWaterSignedDepth(seedU32, lx, ly) > -0.40) continue;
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

  return { buildings, props, pads, zones };
}
