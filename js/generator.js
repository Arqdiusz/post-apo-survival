// generator.js — żółte agregaty przy domach: Paliwo zamienia się w kilka godzin prądu dla jednego domu.
// - Dane:    GENERATOR, createGeneratorProp(), placeHouseGenerators()
// - Logika:  getPowerHours(), isGeneratorBroken(), fixGenerator(), fuelGenerator()
// - Widok:   drawGenerator() (wyłącznie odczyt danych)
// Stan (`survivalState.generators[id] = { fixed, until }`) liczy się w godzinach gry, więc sen i gotowanie same go zużywają.

import { getBuildingColliders } from './buildings.js';
import { makeObb, resolveCollision } from './engine.js';
import { spendResource } from './inventory.js';

export const GENERATOR = Object.freeze({
  hoursPerFuel: 8,
  maxHours: 24,
  chargePerHour: 25, // latarka przy gniazdku
  houseChance: 0.45,
  reach: 24
});

/** Usterki według liczby potrzebnych Części (indeks). `to`: górna granica losu, więc sprawny jest mniej więcej co siódmy. */
export const GENERATOR_FAULTS = Object.freeze([
  { to: 0.15 },
  { to: 0.5, minutes: 30, title: 'Agregat z drobną usterką', text: 'Przewód paliwowy sparciał i pękł. Reszta wygląda dobrze.' },
  { to: 0.8, minutes: 60, title: 'Zepsuty agregat', text: 'Gaźnik zarósł rdzą, a linka rozrusznika została w dłoni.' },
  { to: 1, minutes: 90, title: 'Mocno zepsuty agregat', text: 'Woda stała w silniku całe lata. Trzeba rozebrać go prawie do końca.' }
]);

const HALF_W = 7;
const HALF_D = 5;
const CLEARANCE = 9; // wolne miejsce wokół, żeby rodzina nie klinowała się za agregatem

/** Agregat obok domu. `fault` to indeks w `GENERATOR_FAULTS` (0: sprawny); naprawę pamięta zapis gry. */
export function createGeneratorProp(house, x, y, fault) {
  const { angle } = house;
  return {
    id: `gen_${house.id}`,
    kind: 'generator',
    label: 'Agregat',
    fault,
    x,
    y,
    angle,
    sortY: y + 4,
    collider: makeObb(x, y, angle, -HALF_W, -HALF_D + 1, HALF_W, HALF_D),
    drawShadow(c) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = 'rgba(0,0,0,0.42)';
      c.fillRect(-HALF_W, -2, HALF_W * 2 + 2, 8);
      c.restore();
    },
    draw(c) {
      drawGenerator(c, this, null, 0);
    }
  };
}

/** Miejsce w układzie domu (`lx`, `ly`) jako punkt świata. */
function besideHouse(house, lx, ly) {
  const ca = Math.cos(house.angle);
  const sa = Math.sin(house.angle);
  return { x: Math.round(house.x + lx * ca - ly * sa), y: Math.round(house.y + lx * sa + ly * ca) };
}

/**
 * Dostawia agregaty do części domów z wnętrzem i zapisuje w domu `generatorId`.
 * `roll(house, salt)` daje liczbę 0..1, `isFree(x, y)` odrzuca drogę i wodę.
 */
export function placeHouseGenerators(buildings, props, roll, isFree) {
  for (const house of buildings) {
    if (!house.entryZone || house.shelterOnly || roll(house, 1) >= GENERATOR.houseChance) continue;
    const solid = getBuildingColliders(buildings).concat(props.map((p) => p.collider).filter(Boolean));
    const first = roll(house, 2) < 0.5 ? -1 : 1;
    const spot = [first, -first]
      .flatMap((side) => [12, 22, 32].map((gap) => besideHouse(house, side * (house.w / 2 + gap), 4)))
      .find(({ x, y }) => {
        const p = resolveCollision(x, y, CLEARANCE, solid);
        return Math.hypot(p.x - x, p.y - y) < 0.1 && isFree(x, y);
      });
    if (!spot) continue;
    const generator = createGeneratorProp(house, spot.x, spot.y, rollFault(roll(house, 3)));
    house.generatorId = generator.id;
    props.push(generator);
  }
}

/** @param {number} roll 0..1 */
export const rollFault = (roll) => GENERATOR_FAULTS.findIndex((f) => roll < f.to);

const getRecord = (survivalState, id) => survivalState.generators[id] || null;

/** Ile godzin prądu zostało (0 = ciemno). */
export function getPowerHours(survivalState, id, gameHours) {
  const rec = id ? getRecord(survivalState, id) : null;
  return rec ? Math.max(0, rec.until - gameHours) : 0;
}

export function isGeneratorBroken(survivalState, generator) {
  const rec = getRecord(survivalState, generator.id);
  return generator.fault > 0 && !(rec && rec.fixed);
}

/** Naprawiony albo taki, na który starczy Części, a w plecaku jest Paliwo. */
export const canStartGenerator = (survivalState, inventory, generator) =>
  (inventory.fuel ?? 0) >= 1 && (!isGeneratorBroken(survivalState, generator) || inventory.parts >= generator.fault);

export const formatParts = (n) => `${n} ${n === 1 ? 'Część' : 'Części'}`;

export function fixGenerator(survivalState, inventory, generator) {
  if (!spendResource(inventory, 'parts', generator.fault)) return { ok: false, message: `Potrzeba ${generator.fault} Części.` };
  survivalState.generators[generator.id] = { fixed: true, until: 0 };
  return { ok: true, message: `Ojciec naprawił agregat (-${formatParts(generator.fault)}).` };
}

export function canFuelGenerator(survivalState, inventory, generator, gameHours) {
  return (inventory.fuel ?? 0) >= 1
    && getPowerHours(survivalState, generator.id, gameHours) + GENERATOR.hoursPerFuel <= GENERATOR.maxHours;
}

export function fuelGenerator(survivalState, inventory, generator, gameHours) {
  if (isGeneratorBroken(survivalState, generator) || !canFuelGenerator(survivalState, inventory, generator, gameHours)) {
    return { ok: false, message: 'Agregat nie ruszy.' };
  }
  spendResource(inventory, 'fuel', 1);
  const left = getPowerHours(survivalState, generator.id, gameHours);
  survivalState.generators[generator.id] = { fixed: true, until: gameHours + left + GENERATOR.hoursPerFuel };
  return { ok: true, message: `Agregat pracuje. W domu jest prąd na ${Math.round(left + GENERATOR.hoursPerFuel)} h (-1 Paliwo).` };
}

/** Przy prądzie kuchenka i farelka zastępują Opał. */
export function withoutWood(cost) {
  const { wood, ...rest } = cost;
  return rest;
}

/** Rysuje agregat; `status` to null, 'broken' albo 'running' (wtedy drży i dymi). */
export function drawGenerator(c, p, status, timeSec) {
  const running = status === 'running';
  c.save();
  c.translate(p.x, p.y + (running && Math.floor(timeSec * 14) % 2 ? -1 : 0));
  c.rotate(p.angle);
  c.fillStyle = '#211d17';
  c.fillRect(-7, -5, 14, 10);
  // Zbiornik i obudowa
  c.fillStyle = '#c79a2b';
  c.fillRect(-6, -4, 12, 4);
  c.fillStyle = '#e0ba4c';
  c.fillRect(-6, -4, 12, 1);
  c.fillStyle = '#94701f';
  c.fillRect(-6, 0, 6, 3);
  // Kratka silnika, wlew i koło
  c.fillStyle = '#3a352c';
  c.fillRect(0, 0, 6, 3);
  c.fillStyle = '#6d675a';
  c.fillRect(1, 0, 1, 3);
  c.fillRect(3, 0, 1, 3);
  c.fillRect(-1, -5, 2, 2);
  c.fillStyle = '#15130f';
  c.fillRect(-6, 3, 3, 3);
  if (status === 'broken') {
    c.fillStyle = '#754632';
    c.fillRect(-5, -3, 4, 2);
    c.fillRect(2, -2, 3, 1);
    c.fillStyle = '#15130f';
    c.fillRect(0, 0, 4, 3);
  } else if (running) {
    c.fillStyle = '#b7e07a';
    c.fillRect(-5, 1, 1, 1);
  }
  c.restore();
  if (!running) return;
  for (let i = 0; i < 3; i++) {
    const life = (timeSec * 0.7 + i / 3) % 1;
    c.fillStyle = `rgba(150,146,134,${(0.4 * (1 - life)).toFixed(2)})`;
    c.fillRect(Math.round(p.x + 6 + life * 4), Math.round(p.y - 5 - life * 11), life > 0.5 ? 2 : 1, life > 0.5 ? 2 : 1);
  }
}
