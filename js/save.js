// save.js — serializacja, walidacja i zapis stanu gry w localStorage.
// Separacja warstw: wyłącznie Model / Persistence (zero zależności od Canvas/DOM).

import { splitPremiums } from './meals.js';
import { sanitizeWoodTrips } from './woodTrip.js';
import { sanitizeChildTalk } from './childTalk.js';
import { sanitizeWorldCondition } from './worldCondition.js';
import { cleanVisitedRecord } from './interiors.js';
import { sanitizeMealState } from './meals.js';
import { sanitizeHunting } from './hunting.js';
import { sanitizeDrops } from './drops.js';
import { sanitizeLegState } from './badLeg.js';
import { sanitizeWolfState } from './wolf.js';
import { sanitizeSpirits } from './spirits.js';
import { sanitizeHeat } from './heat.js';
import { sanitizeWallTorches } from './wallTorches.js';
import { sanitizeClippings } from './clippings.js';
import { sanitizeTogether } from './together.js';
import { sanitizeTutorial } from './tutorial.js';
import { sanitizeMissions } from './missions.js';
import { sanitizeCrawls } from './childCrawl.js';
import { sanitizeCrowbar } from './verticalAccess.js';
import { sanitizeInjury } from './injuries.js';
import { sanitizeHailState } from './hailStrike.js';
import { sanitizeHazardMemory } from './forestHazards.js';
import { createSurvivalState, FAMILY_ROLES, AXE_STATE } from './familyNeeds.js';

export const SAVE_STORAGE_KEY = 'post_apo_road_trip_save_v1';
export const CHECKPOINT_STORAGE_KEY = 'post_apo_road_trip_checkpoint_v1';
/** Stan przerwanego marszu (zamknięta karta). Nie jest zapisem: „Zły sen” go pomija, odpoczynek go kasuje. */
export const SUSPEND_STORAGE_KEY = 'post_apo_road_trip_suspend_v1';
export const SAVE_SCHEMA_VERSION = 1;

const BASE_RESOURCE_KEYS = Object.freeze(['food', 'water', 'meds', 'fuel', 'parts']);
const RESOURCE_KEYS = Object.freeze(['food', 'water', 'wood', 'meds', 'fuel', 'parts']);
const DEFAULT_WOOD_FALLBACK = 2;
const CHRONICLE_MAX_ENTRIES = 60;
const VALID_MODES = new Set(['exterior', 'interior']);
const VALID_FACINGS = new Set(['up', 'down', 'left', 'right']);
const VALID_ROLES = new Set(['father', 'mother', 'child']);
const VALID_ILLNESS_STAGES = new Set(['healthy', 'incubation', 'prodrome', 'acute', 'recovery']);
const VALID_AXE_STATES = new Set([AXE_STATE.SHARP, AXE_STATE.DULL, AXE_STATE.BROKEN]);

function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

function getStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/** Losuje seed nowej rozgrywki (jedyne miejsce, gdzie świat bierze prawdziwą losowość). */
export function createNewWorldSeed() {
  const cryptoApi = globalThis.crypto;
  const n = cryptoApi && typeof cryptoApi.getRandomValues === 'function'
    ? cryptoApi.getRandomValues(new Uint32Array(1))[0]
    : Date.now() >>> 0;
  return `droga-${n.toString(36)}`;
}

const BUFF_EFFECTS = ['fatigueRecovery', 'restEfficiency', 'illnessRecovery', 'moveSpeed', 'fatigueRate', 'warmthLoss', 'sleepHealing', 'healthRegen', 'sleepHealth', 'injuryRecovery', 'restMorale', 'weather'];

function sanitizeBuff(rawBuff) {
  if (!rawBuff || typeof rawBuff !== 'object' || Array.isArray(rawBuff)) return null;
  const hours = Number(rawBuff.hours);
  if (!Number.isFinite(hours) || hours <= 0) return null;
  const out = { hours };
  if (typeof rawBuff.label === 'string' && rawBuff.label.trim()) out.label = rawBuff.label.trim();
  if (typeof rawBuff.id === 'string') out.id = rawBuff.id;
  for (const key of BUFF_EFFECTS) if (Number.isFinite(rawBuff[key])) out[key] = rawBuff[key];
  return out;
}

function sanitizeGenerators(raw) {
  const out = {};
  for (const [id, rec] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
    if (rec && Number.isFinite(rec.until)) out[id] = { fixed: rec.fixed === true, until: Math.max(0, rec.until) };
  }
  return out;
}

function sanitizeSurvivalState(raw) {
  const defaults = createSurvivalState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return defaults;
  }

  const out = {
    members: {},
    axe: {
      state: VALID_AXE_STATES.has(raw.axe?.state) ? raw.axe.state : defaults.axe.state,
      usesLeft: Number.isFinite(raw.axe?.usesLeft)
        ? Math.max(0, Math.floor(raw.axe.usesLeft))
        : defaults.axe.usesLeft
    },
    flashlight: {
      active: Boolean(raw.flashlight?.active),
      charge: Number.isFinite(raw.flashlight?.charge)
        ? clamp(raw.flashlight.charge, 0, 100)
        : defaults.flashlight.charge
    },
    torch: {
      active: Boolean(raw.torch?.active),
      burnHoursLeft: Number.isFinite(raw.torch?.burnHoursLeft)
        ? Math.max(0, raw.torch.burnHoursLeft)
        : defaults.torch.burnHoursLeft,
      wetTimer: Number.isFinite(raw.torch?.wetTimer)
        ? Math.max(0, raw.torch.wetTimer)
        : 0
    },
    generators: sanitizeGenerators(raw.generators),
    wallTorches: sanitizeWallTorches(raw.wallTorches),
    meals: sanitizeMealState(raw.meals),
    hunting: sanitizeHunting(raw.hunting),
    missions: sanitizeMissions(raw.missions),
    drops: sanitizeDrops(raw.drops),
    heat: sanitizeHeat(raw.heat),
    spirits: sanitizeSpirits(raw.spirits),
    leg: sanitizeLegState(raw.leg),
    wolf: sanitizeWolfState(raw.wolf),
    together: sanitizeTogether(raw.together),
    tutorial: sanitizeTutorial(raw.tutorial),
    clippings: sanitizeClippings(raw.clippings),
    woodTrips: sanitizeWoodTrips(raw.woodTrips),
    hail: sanitizeHailState(raw.hail),
    crawls: sanitizeCrawls(raw.crawls),
    crowbar: sanitizeCrowbar(raw.crowbar),
    dayNumber: Number.isFinite(raw.dayNumber) ? Math.max(1, Math.floor(raw.dayNumber)) : defaults.dayNumber,
    signalCooldownHours: Number.isFinite(raw.signalCooldownHours)
      ? Math.max(0, raw.signalCooldownHours)
      : 0,
    lastSignalKey: typeof raw.lastSignalKey === 'string' ? raw.lastSignalKey : null,
    roadEventsSeen: Array.isArray(raw.roadEventsSeen) ? raw.roadEventsSeen.filter((id) => typeof id === 'string') : [],
    forestHazards: sanitizeHazardMemory(raw.forestHazards),
    injuryNews: [],
    worldCondition: sanitizeWorldCondition(raw.worldCondition)
  };

  for (let i = 0; i < FAMILY_ROLES.length; i++) {
    const role = FAMILY_ROLES[i];
    const defM = defaults.members[role];
    const srcM = raw.members && typeof raw.members === 'object' ? raw.members[role] : null;
    const srcIl = srcM && srcM.illness && typeof srcM.illness === 'object' ? srcM.illness : null;

    out.members[role] = {
      id: role,
      water: Number.isFinite(srcM?.water) ? clamp(srcM.water, 0, 100) : defM.water,
      food: Number.isFinite(srcM?.food) ? clamp(srcM.food, 0, 100) : defM.food,
      warmth: Number.isFinite(srcM?.warmth) ? clamp(srcM.warmth, 0, 100) : defM.warmth,
      fatigue: Number.isFinite(srcM?.fatigue) ? clamp(srcM.fatigue, 0, 100) : defM.fatigue,
      morale: Number.isFinite(srcM?.morale) ? clamp(srcM.morale, 0, 100) : defM.morale,
      health: Number.isFinite(srcM?.health) ? clamp(srcM.health, 0, 100) : defM.health,
      illness: {
        stage: VALID_ILLNESS_STAGES.has(srcIl?.stage) ? srcIl.stage : 'healthy',
        t: Number.isFinite(srcIl?.t) ? Math.max(0, srcIl.t) : 0,
        severity: Number.isFinite(srcIl?.severity) ? clamp(Math.floor(srcIl.severity), 0, 3) : 0
      },
      ...splitPremiums({ buff: sanitizeBuff(srcM?.buff), boost: sanitizeBuff(srcM?.boost) }),
      brew: sanitizeBuff(srcM?.brew),
      injury: sanitizeInjury(srcM?.injury)
    };
  }

  return out;
}

function sanitizeChronicle(rawChronicle) {
  if (!Array.isArray(rawChronicle)) return [];
  const cleaned = [];
  for (let i = 0; i < rawChronicle.length; i++) {
    const item = rawChronicle[i];
    if (!item || typeof item !== 'object') continue;
    const text = typeof item.text === 'string' ? item.text.trim() : '';
    if (!text) continue;
    cleaned.push({
      kind: typeof item.kind === 'string' && item.kind.trim() ? item.kind.trim() : 'dialogue',
      speakerRole: VALID_ROLES.has(item.speakerRole) ? item.speakerRole : null,
      text,
      ts: Number.isFinite(item.ts) ? item.ts : 0
    });
  }
  return cleaned.length > CHRONICLE_MAX_ENTRIES
    ? cleaned.slice(cleaned.length - CHRONICLE_MAX_ENTRIES)
    : cleaned;
}

function sanitizeChoppedTreeKeys(rawKeys) {
  if (rawKeys instanceof Set) {
    return Array.from(rawKeys).filter((k) => typeof k === 'string' && k.length > 0);
  }
  if (Array.isArray(rawKeys)) {
    return Array.from(new Set(rawKeys.filter((k) => typeof k === 'string' && k.length > 0)));
  }
  return [];
}

/** Godzina, od której ruszyła gra; starsze zapisy zaczynały o 9 rano. */
export const getStartHour = (weather) => (Number.isFinite(weather?.startHour) ? weather.startHour : 9);

function sanitizePrologFlags(rawPrologFlags, legacyFlags) {
  const src = rawPrologFlags && typeof rawPrologFlags === 'object' ? rawPrologFlags : null;
  const legacy = legacyFlags && typeof legacyFlags === 'object' ? legacyFlags : null;
  return {
    intro: src && typeof src.intro === 'boolean' ? src.intro : Boolean(legacy?.introPlayed),
    firstHouse: src && typeof src.firstHouse === 'boolean' ? src.firstHouse : Boolean(legacy?.enteredHouseOnce),
    firstResource: Boolean(src?.firstResource),
    firstRainHint: Boolean(src?.firstRainHint),
    firstDark: Boolean(src?.firstDark),
    firstNight: Boolean(src?.firstNight),
    firstLight: Boolean(src?.firstLight),
    firstPower: src?.firstPower !== false // starszy zapis nie zaczynał się wieczorem
  };
}

/**
 * Serializuje bieżący stan gry do czystego, bezpiecznego obiektu JSON.
 */
export function serializeGameState({
  worldSeed,
  family,
  locationState,
  inventory,
  exteriorSearchState,
  weatherState,
  survivalState,
  chronicle,
  choppedTreeKeys,
  prologFlags,
  childTalk,
  flags,
  worldMemory
} = {}) {
  const mode = locationState && locationState.mode === 'interior' ? 'interior' : 'exterior';

  const serializedFamily = Array.isArray(family)
    ? family.map((ch) => ({
        role: typeof ch?.role === 'string' ? ch.role : 'unknown',
        x: Number.isFinite(ch?.x) ? ch.x : 0,
        y: Number.isFinite(ch?.y) ? ch.y : 0,
        facing: VALID_FACINGS.has(ch?.facing) ? ch.facing : 'down'
      }))
    : [];

  let activeBuildingId = null;
  if (mode === 'interior') {
    if (locationState?.activeInterior?.buildingId) {
      activeBuildingId = String(locationState.activeInterior.buildingId);
    } else if (typeof locationState?.locationId === 'string' && locationState.locationId.startsWith('interior:')) {
      activeBuildingId = locationState.locationId.slice('interior:'.length);
    }
  }

  const returnPos =
    locationState?.returnPos &&
    Number.isFinite(locationState.returnPos.x) &&
    Number.isFinite(locationState.returnPos.y)
      ? { x: locationState.returnPos.x, y: locationState.returnPos.y }
      : null;

  const visitedCopy = {};
  const srcVisited = locationState?.visited;
  if (srcVisited && typeof srcVisited === 'object') {
    for (const [locId, rec] of Object.entries(srcVisited)) {
      if (!rec || typeof rec !== 'object') continue;
      visitedCopy[locId] = cleanVisitedRecord(rec, locId);
    }
  }

  const serializedInventory = {};
  for (const key of RESOURCE_KEYS) {
    const fallback = key === 'wood' ? DEFAULT_WOOD_FALLBACK : 0;
    const raw = inventory && Number.isFinite(inventory[key]) ? Math.floor(inventory[key]) : fallback;
    serializedInventory[key] = Math.max(0, raw);
  }

  const rawSearchedIds = exteriorSearchState?.searchedIds;
  const searchedIds =
    rawSearchedIds instanceof Set
      ? Array.from(rawSearchedIds).filter((id) => typeof id === 'string')
      : Array.isArray(rawSearchedIds)
        ? rawSearchedIds.filter((id) => typeof id === 'string')
        : [];

  const exteriorSearch = {
    searchedIds,
    dryStreak: Number.isFinite(exteriorSearchState?.dryStreak)
      ? Math.max(0, Math.floor(exteriorSearchState.dryStreak))
      : 0,
    lastWasEvent: Boolean(exteriorSearchState?.lastWasEvent)
  };

  const weather = {
    startHour: getStartHour(weatherState),
    gameHours: Number.isFinite(weatherState?.gameHours) ? weatherState.gameHours : 9,
    frontIndex: Number.isFinite(weatherState?.frontIndex) ? Math.max(0, Math.floor(weatherState.frontIndex)) : 0,
    phase: typeof weatherState?.phase === 'string' ? weatherState.phase : 'WINDOW',
    type: typeof weatherState?.type === 'string' ? weatherState.type : 'clear',
    startedAt: Number.isFinite(weatherState?.startedAt) ? weatherState.startedAt : 0,
    endsAt: Number.isFinite(weatherState?.endsAt) ? weatherState.endsAt : 0,
    barometerNorm: Number.isFinite(weatherState?.barometerNorm) ? weatherState.barometerNorm : 0.85,
    approachProgress: Number.isFinite(weatherState?.approachProgress) ? weatherState.approachProgress : 0,
    intensity: Number.isFinite(weatherState?.intensity) ? weatherState.intensity : 0.2
  };

  const serializedPrologFlags = sanitizePrologFlags(prologFlags, flags);
  const serializedFlags = {
    introPlayed: serializedPrologFlags.intro,
    enteredHouseOnce: serializedPrologFlags.firstHouse
  };

  const resolvedWorldSeed =
    worldSeed !== undefined
      ? worldSeed
      : (locationState?.worldSeed !== undefined ? locationState.worldSeed : 'post-apo-road-trip');

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: Date.now(),
    worldSeed: resolvedWorldSeed,
    worldMemory: worldMemory || null,
    mode,
    family: serializedFamily,
    location: {
      activeBuildingId,
      floor: mode === 'interior' ? locationState?.activeInterior?.currentFloor || 0 : 0,
      returnPos,
      visited: visitedCopy
    },
    inventory: serializedInventory,
    exteriorSearch,
    weather,
    survivalState: sanitizeSurvivalState(survivalState),
    chronicle: sanitizeChronicle(chronicle),
    choppedTreeKeys: sanitizeChoppedTreeKeys(choppedTreeKeys),
    prologFlags: serializedPrologFlags,
    childTalk: sanitizeChildTalk(childTalk),
    flags: serializedFlags
  };
}

/**
 * Waliduje strukturę odczytanego zapisu gry (kompatybilna wstecznie z v0.3.0).
 */
export function validateSaveData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (data.schemaVersion !== SAVE_SCHEMA_VERSION) return false;
  if (!VALID_MODES.has(data.mode)) return false;

  if (!Array.isArray(data.family) || data.family.length === 0) return false;
  for (let i = 0; i < data.family.length; i++) {
    const ch = data.family[i];
    if (!ch || typeof ch !== 'object') return false;
    if (typeof ch.role !== 'string' || !Number.isFinite(ch.x) || !Number.isFinite(ch.y)) {
      return false;
    }
  }

  if (!data.inventory || typeof data.inventory !== 'object' || Array.isArray(data.inventory)) {
    return false;
  }
  for (const key of BASE_RESOURCE_KEYS) {
    const val = data.inventory[key];
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
      return false;
    }
  }
  if (
    data.inventory.wood !== undefined &&
    (typeof data.inventory.wood !== 'number' || !Number.isFinite(data.inventory.wood) || data.inventory.wood < 0)
  ) {
    return false;
  }

  if (!data.location || typeof data.location !== 'object' || Array.isArray(data.location)) {
    return false;
  }

  return true;
}

/**
 * Uzupełnia brakujące pola w starszych zapisach (np. v0.3.0) bezpiecznymi wartościami domyślnymi.
 */
function normalizeLoadedSave(parsed) {
  const normalizedInventory = {
    ...parsed.inventory,
    wood: Number.isFinite(parsed.inventory.wood)
      ? Math.max(0, Math.floor(parsed.inventory.wood))
      : DEFAULT_WOOD_FALLBACK
  };

  const normalizedPrologFlags = sanitizePrologFlags(parsed.prologFlags, parsed.flags);

  return {
    ...parsed,
    inventory: normalizedInventory,
    survivalState: sanitizeSurvivalState(parsed.survivalState),
    chronicle: sanitizeChronicle(parsed.chronicle),
    choppedTreeKeys: sanitizeChoppedTreeKeys(parsed.choppedTreeKeys),
    prologFlags: normalizedPrologFlags,
    childTalk: sanitizeChildTalk(parsed.childTalk),
    flags: {
      introPlayed: normalizedPrologFlags.intro,
      enteredHouseOnce: normalizedPrologFlags.firstHouse
    }
  };
}

/**
 * Zapisuje stan gry do localStorage. Bezpieczny w trybie prywatnym i w Node.js.
 */
export function saveGame(payload) {
  const storage = getStorage();
  if (!storage) return false;
  try {
    const serialized = serializeGameState(payload);
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(serialized));
    storage.removeItem(SUSPEND_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * Wczytuje, waliduje i normalizuje stan gry z localStorage. Zwraca obiekt zapisu lub null.
 */
export function loadGame() {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(SAVE_STORAGE_KEY);
    if (!raw || typeof raw !== 'string') return null;
    const parsed = JSON.parse(raw);
    return validateSaveData(parsed) ? normalizeLoadedSave(parsed) : null;
  } catch {
    return null;
  }
}

// Po „Nowej grze” zamykana strona nie może odtworzyć skasowanej podróży.
let suspendBlocked = false;

/** Zapamiętuje przerwany marsz, gdy karta znika z ekranu. */
export function saveSuspended(payload) {
  const storage = getStorage();
  if (!storage || suspendBlocked) return false;
  try {
    storage.setItem(SUSPEND_STORAGE_KEY, JSON.stringify(serializeGameState(payload)));
    return true;
  } catch {
    return false;
  }
}

/** Zwraca przerwany marsz ze świata `worldSeed` albo `null`. */
export function loadSuspended(worldSeed) {
  try {
    const parsed = JSON.parse(getStorage().getItem(SUSPEND_STORAGE_KEY));
    return validateSaveData(parsed) && parsed.worldSeed === worldSeed ? normalizeLoadedSave(parsed) : null;
  } catch {
    return null;
  }
}

// Kopia w pamięci: „Zły sen” działa też wtedy, gdy przeglądarka blokuje localStorage.
let memoryCheckpoint = null;

/** Zapamiętuje ostatni bezpieczny odpoczynek, do którego wraca „Zły sen”. */
export function saveCheckpoint(payload) {
  memoryCheckpoint = JSON.stringify(serializeGameState(payload));
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(CHECKPOINT_STORAGE_KEY, memoryCheckpoint);
    return true;
  } catch {
    return false;
  }
}

/** Wczytuje ostatni bezpieczny odpoczynek dla świata `worldSeed` albo zwraca `null`. */
export function loadCheckpoint(worldSeed) {
  try {
    const storage = getStorage();
    const raw = memoryCheckpoint || (storage && storage.getItem(CHECKPOINT_STORAGE_KEY));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!validateSaveData(parsed) || parsed.worldSeed !== worldSeed) return null;
    return normalizeLoadedSave(parsed);
  } catch {
    return null;
  }
}

/**
 * Usuwa zapis gry i ostatni bezpieczny odpoczynek z localStorage.
 */
export function clearSave() {
  memoryCheckpoint = null;
  suspendBlocked = true;
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.removeItem(SAVE_STORAGE_KEY);
    storage.removeItem(CHECKPOINT_STORAGE_KEY);
    storage.removeItem(SUSPEND_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

