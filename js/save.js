// save.js — serializacja, walidacja i autozapis stanu gry w localStorage.
// Separacja warstw: wyłącznie Model / Persistence (zero zależności od Canvas/DOM).

export const SAVE_STORAGE_KEY = 'post_apo_road_trip_save_v1';
export const SAVE_SCHEMA_VERSION = 1;

const RESOURCE_KEYS = Object.freeze(['food', 'water', 'meds', 'fuel', 'parts']);
const VALID_MODES = new Set(['exterior', 'interior']);
const VALID_FACINGS = new Set(['up', 'down', 'left', 'right']);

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
  flags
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
      visitedCopy[locId] = {
        locationId: typeof rec.locationId === 'string' ? rec.locationId : locId,
        seed: Number.isFinite(rec.seed) ? (rec.seed >>> 0) : 0,
        variantId: Number.isFinite(rec.variantId) ? Math.floor(rec.variantId) : 0,
        searched: Array.isArray(rec.searched)
          ? rec.searched.filter((id) => typeof id === 'string')
          : []
      };
    }
  }

  const serializedInventory = {};
  for (const key of RESOURCE_KEYS) {
    const raw = inventory && Number.isFinite(inventory[key]) ? Math.floor(inventory[key]) : 0;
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

  const serializedFlags = {
    introPlayed: Boolean(flags?.introPlayed),
    enteredHouseOnce: Boolean(flags?.enteredHouseOnce)
  };

  const resolvedWorldSeed =
    worldSeed !== undefined
      ? worldSeed
      : (locationState?.worldSeed !== undefined ? locationState.worldSeed : 'post-apo-road-trip');

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: Date.now(),
    worldSeed: resolvedWorldSeed,
    mode,
    family: serializedFamily,
    location: {
      activeBuildingId,
      returnPos,
      visited: visitedCopy
    },
    inventory: serializedInventory,
    exteriorSearch,
    weather,
    flags: serializedFlags
  };
}

/**
 * Waliduje strukturę odczytanego zapisu gry.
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
  for (const key of RESOURCE_KEYS) {
    const val = data.inventory[key];
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
      return false;
    }
  }

  if (!data.location || typeof data.location !== 'object' || Array.isArray(data.location)) {
    return false;
  }

  return true;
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
    return true;
  } catch {
    return false;
  }
}

/**
 * Wczytuje i waliduje stan gry z localStorage. Zwraca obiekt zapisu lub null.
 */
export function loadGame() {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(SAVE_STORAGE_KEY);
    if (!raw || typeof raw !== 'string') return null;
    const parsed = JSON.parse(raw);
    return validateSaveData(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Usuwa zapis gry z localStorage.
 */
export function clearSave() {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.removeItem(SAVE_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
