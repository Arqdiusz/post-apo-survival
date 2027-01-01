// ranchYard.js — podwórze startowej farmy: budynki stoją zawsze tak samo, a reszta układa się inaczej w każdym świecie.
// Losuje się: auta przy szosie, traktor, maszyna, skrzynie, drewno, wyrwy w płocie i rozmiar klepiska. Ten sam seed daje to samo podwórze.
// Wyjątki: pierwszy wrak i agregat mają stałe miejsca. Liczba rzeczy do przeszukania się nie zmienia, więc start jest równie trudny.

import { createRanchBuildings, getBuildingColliders } from './buildings.js';
import { createGeneratorProp } from './generator.js';
import { RANCH_CROSS_ANGLE, createCrateProp, createMachineryProp, createRanchFence, createTractorProp, createWoodpileProp, createWreckProp } from './ranchProps.js';
import { getGlobalMainRoadX, getRanchDirtRoadY, mulberry32 } from './world.js';

/** Przejście między rzeczami: albo szerokie, albo żadne, żeby nikt nie próbował się przecisnąć. */
export const YARD_GAP = 10;
const DOOR_GAP = 16;
const LANE_HALF = 15;      // wolny pas drogi przez podwórze
const START = { x: 312, y: 298 };
const START_GAP = 34;
const TRIES = 700;
const PAINTS = ['#6e3d2b', '#5a615d', '#7a4430', '#59544e', '#6b3b29', '#4f5a4e', '#77705c', '#45525c'];
const CRATE_PAINTS = ['#5c4632', '#7a5d42', '#6b4130', '#4f4032', '#5c5448', '#6e523a'];
const ROAD_SIDES = [-27, -15, 4, 12, 26];

/** Odległość punktu od kolidera; w środku zero. */
export function getColliderDistance(c, x, y) {
  if (c.t === 'c') return Math.max(0, Math.hypot(x - c.x, y - c.y) - c.r);
  if (c.t === 's') {
    const dx = c.x2 - c.x1;
    const dy = c.y2 - c.y1;
    const t = Math.max(0, Math.min(1, ((x - c.x1) * dx + (y - c.y1) * dy) / (dx * dx + dy * dy)));
    return Math.max(0, Math.hypot(x - c.x1 - dx * t, y - c.y1 - dy * t) - c.half);
  }
  const rx = x - c.cx;
  const ry = y - c.cy;
  return Math.hypot(Math.max(0, Math.abs(rx * c.ca + ry * c.sa) - c.hw), Math.max(0, Math.abs(ry * c.ca - rx * c.sa) - c.hh));
}

/** Punkty na obwodzie prostokąta, co najwyżej co 2 px. */
export function getOutline({ cx, cy, hw, hh, ca, sa }) {
  const points = [];
  const add = (lx, ly) => points.push({ x: cx + lx * ca - ly * sa, y: cy + lx * sa + ly * ca });
  for (let x = -hw; x < hw; x += 2) for (const y of [-hh, hh]) add(x, y);
  for (let y = -hh; y <= hh; y += 2) for (const x of [-hw, hw]) add(x, y);
  add(hw, -hh);
  add(hw, hh);
  return points;
}

export function createRanchYard(ox, oy, seed) {
  const random = mulberry32(`podworze:${seed}`);
  const between = (from, to) => from + random() * (to - from);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const buildings = createRanchBuildings(ox, oy, RANCH_CROSS_ANGLE);
  const rects = buildings.filter((b) => b.kind === 'rect');
  const gaps = {};
  if (random() < 0.6) gaps.north = between(0.15, 0.85);
  if (random() < 0.6) gaps.south = between(0.15, 0.85);
  const fence = createRanchFence(ox, oy, getGlobalMainRoadX, getRanchDirtRoadY, gaps);

  // Pierwszy agregat stoi na ranczu: z drobną usterką, więc od razu uczy, do czego są Części i Paliwo
  const generator = createGeneratorProp(buildings[0], ox + 375, oy + 95, 1);
  const props = [createWreckProp('ranch_wreck_1', ox + 200, oy + 156, -0.25, pick(PAINTS))];
  const taken = [...getBuildingColliders(buildings), ...fence.colliders, generator.collider, props[0].collider];
  const doors = rects.map(({ x, y, d, angle, entryZone }) => {
    const ly = d / 2 + 6;
    return { x: x + entryZone.offsetX * Math.cos(angle) - ly * Math.sin(angle), y: y + entryZone.offsetX * Math.sin(angle) + ly * Math.cos(angle) };
  });

  const isFree = (group) => group.every(({ collider }) => getOutline(collider).every(({ x, y }) =>
    taken.every((c) => getColliderDistance(c, x, y) >= YARD_GAP)
    && doors.every((door) => Math.hypot(door.x - x, door.y - y) >= DOOR_GAP)
    && Math.abs(y - getRanchDirtRoadY(x)) >= LANE_HALF
    && Math.hypot(ox + START.x - x, oy + START.y - y) >= START_GAP));
  /** Próbuje kolejnych miejsc, aż rzecz (albo para skrzyń) stanie z wygodnym obejściem. */
  function place(create) {
    for (let i = 0; i < TRIES; i++) {
      const group = create();
      if (!group || !isFree(group)) continue;
      props.push(...group);
      taken.push(...group.map((p) => p.collider));
      return true;
    }
    return false;
  }
  /** Miejsce na podwórzu, w granicach płotu. */
  const getYardSpot = () => {
    const y = oy + between(22, 196);
    const west = Math.max(ox + 268, getGlobalMainRoadX(y) + 36);
    return { x: between(west, ox + 494), y };
  };
  /** Drewno i skrzynie trzymają się ścian, nie leżą na środku placu. */
  const getWallSpot = () => {
    const spot = getYardSpot();
    return rects.some((b) => Math.hypot(Math.max(0, Math.abs(spot.x - b.x) - b.w / 2), Math.max(0, Math.abs(spot.y - b.y) - b.d / 2)) < 26) ? spot : null;
  };
  /** Po wewnętrznej stronie wschodniego, południowego i północnego płotu (rogi jak w `createRanchFence`). */
  const isInFence = (x, y) => {
    const [dx, dy] = [x - ox, y - oy];
    return dx < 474 + ((dy - 8) / 154) * 30 - 8 && dy < 206 - ((dx - 327) / 177) * 44 - 6 && dy > 60 - ((dx - 269) / 205) * 52 + 6;
  };

  for (let i = 1; i <= 3; i++) {
    place(() => {
      const spot = getWallSpot();
      return spot && isInFence(spot.x, spot.y) ? [createWoodpileProp(`ranch_woodpile_${i}`, spot.x, spot.y, RANCH_CROSS_ANGLE + pick([0, 0, Math.PI / 2]))] : null;
    });
  }
  for (const [create, id] of [[createTractorProp, 'ranch_tractor'], [createMachineryProp, 'ranch_machinery']]) {
    place(() => {
      const { x, y } = getYardSpot();
      return isInFence(x, y) ? [create(id, x, y, between(-0.6, 0.6))] : null;
    });
  }
  for (let i = 2; i <= 5; i++) {
    place(() => {
      const y = oy + between(20, 330);
      const x = getGlobalMainRoadX(y) + pick(ROAD_SIDES);
      return [createWreckProp(`ranch_wreck_${i}`, x, y, between(-0.3, 0.9), pick(PAINTS))];
    });
  }
  let crate = 0;
  for (let i = 0; i < 4; i++) {
    place(() => {
      const spot = getWallSpot();
      if (!spot || !isInFence(spot.x, spot.y)) return null;
      const [x, y] = [Math.round(spot.x), Math.round(spot.y)];
      const main = createCrateProp(`ranch_crate_${crate + 1}`, x, y, 6 + Math.floor(random() * 3), 5 + Math.floor(random() * 2), pick(CRATE_PAINTS));
      if (i > 1) return [main];
      return [main, createCrateProp(`ranch_crate_${crate + 2}`, x - 5, y + 2, 5, 4, pick(CRATE_PAINTS))];
    });
    crate += 2;
  }
  return { props: [...props, generator], fence, yard: { rx: between(98, 120), ry: between(70, 86) } };
}
