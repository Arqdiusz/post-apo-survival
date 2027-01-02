// testScenario.js — losowane sytuacje startowe do testów. Numer w całości wyznacza mapę, miejsce, porę, pogodę,
// zapasy i stan rodziny, więc zgłoszenie „test 4821” da się odtworzyć adresem `?test=4821`.
// Czysta logika: bez DOM i Canvasa. Wynik zależy wyłącznie od numeru.

import { WORLD_CONFIG, buildChunkData, getGlobalMainRoadX, getScarpsInBounds, rand2D, seedToUint32 } from './world.js';
import { getForestDepth, getWaterAt } from './worldGeo.js';
import { FAMILY_ROLES, ROLE_LABELS } from './familyNeeds.js';
import { INJURIES, createInjury, getInjuryTag } from './injuries.js';

const SEED_PREFIX = 'test-';
const HOURS = [6, 9, 13, 17, 20, 23, 2];
const WEATHERS = [['clear', 'pogodnie'], ['clear', 'pogodnie'], ['drizzle', 'mżawka'], ['downpour', 'ulewa'], ['fog_rising', 'mgła się podnosi'], ['fog_milk', 'gęsta mgła']];
const CONDITIONS = [null, null, null, ['flooded', 'podtopienia'], ['snow', 'śnieg']];
const SUPPLIES = { food: 5, water: 5, wood: 4, meds: 2, fuel: 2, parts: 3 };
const SEARCH = Object.freeze({ rows: 60, step: 90 });

/** Numer 1000–9999 z tekstu (adres strony) albo `null`. */
export function parseScenarioNumber(text) {
  return /^[1-9]\d{3}$/.test(text || '') ? Number(text) : null;
}

export const getScenarioSeed = (number) => `${SEED_PREFIX}${number}`;

/** Numer scenariusza, w którym toczy się gra, albo `null` w zwykłej grze. */
export function getActiveScenario() {
  const { seed } = WORLD_CONFIG;
  return typeof seed === 'string' && seed.startsWith(SEED_PREFIX) ? parseScenarioNumber(seed.slice(SEED_PREFIX.length)) : null;
}

/** Miejsca startu: każde zwraca punkt przy szosie w wierszu `y` albo `null`, gdy go tam nie ma. */
const PLACES = [
  ['szosa', (y) => [getGlobalMainRoadX(y), y]],
  ['środek lasu', (y, seedU32) => scan(y, (x) => getForestDepth(seedU32, x, y) > 110)],
  ['brzeg wody', (y) => scan(y, (x) => !getWaterAt(WORLD_CONFIG.seed, x, y).isWater && getWaterAt(WORLD_CONFIG.seed, x + 14, y).depth > 0.05)],
  ['przy domu', findHouseDoor],
  ['pod skarpą', (y) => {
    const x = getGlobalMainRoadX(y);
    const [run] = getScarpsInBounds(x - 1500, y - SEARCH.step, x + 1500, y + SEARCH.step);
    if (!run) return null;
    const p = run[Math.floor(run.length / 2)];
    return [p.x + p.nx * 34, p.y + p.ny * 34];
  }]
];

function scan(y, matches) {
  const road = getGlobalMainRoadX(y);
  for (let dx = 60; dx < 1500; dx += 12) if (matches(road + dx)) return [road + dx, y];
  return null;
}

function findHouseDoor(y) {
  const { chunkW, chunkH } = WORLD_CONFIG;
  const { buildings } = buildChunkData(Math.floor(getGlobalMainRoadX(y) / chunkW), Math.floor(y / chunkH), WORLD_CONFIG);
  const house = buildings.find((b) => b.entryZone && !b.shelterOnly && b.door);
  if (!house) return null;
  const [ex, ey, ca, sa] = [house.door.offsetX, house.d / 2 + 12, Math.cos(house.angle), Math.sin(house.angle)];
  return [house.x + ex * ca - ey * sa, house.y + ex * sa + ey * ca];
}

/** Pełny opis scenariusza. Świat musi już mieć seed `getScenarioSeed(number)`. */
export function createScenario(number) {
  let n = 0;
  const rnd = () => rand2D(getScenarioSeed(number), n++, 0, 0x7e57);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const between = (min, max) => Math.round(min + rnd() * (max - min));

  const [placeName, find] = pick(PLACES);
  const seedU32 = seedToUint32(WORLD_CONFIG.seed);
  const direction = rnd() < 0.5 ? -1 : 1;
  let spot = null;
  for (let i = 0; i < SEARCH.rows && !spot; i++) spot = find(direction * (1500 + i * SEARCH.step), seedU32);
  const place = spot ? placeName : 'szosa';
  const [x, y] = spot || [getGlobalMainRoadX(1500), 1500];

  const hour = pick(HOURS);
  const [weather, weatherLabel] = pick(WEATHERS);
  const condition = pick(CONDITIONS);
  const inventory = Object.fromEntries(Object.entries(SUPPLIES).map(([key, max]) => [key, between(0, max)]));
  const members = Object.fromEntries(FAMILY_ROLES.map((role) => [role, {
    water: between(35, 90), food: between(35, 90), warmth: between(45, 90), fatigue: between(10, 70), morale: between(45, 85), health: between(60, 100), injury: null
  }]));
  let hurt = '';
  if (rnd() < 0.35) {
    const role = pick(FAMILY_ROLES);
    members[role].injury = createInjury(pick(Object.keys(INJURIES).filter((id) => !INJURIES[id].stayHours)), rnd);
    hurt = `${ROLE_LABELS[role]}: ${getInjuryTag(members[role], role)}`;
  }
  const text = [place, `${String(hour).padStart(2, '0')}:00`, weatherLabel, condition && condition[1], hurt].filter(Boolean).join(', ');
  return { number, x, y, hour, weather, condition: condition && condition[0], flashlight: between(15, 90), inventory, members, text };
}
