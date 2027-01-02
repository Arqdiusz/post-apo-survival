// weather.js — deterministyczny system rozregulowanej pogody (bez pór roku)
// zgodnie z docs/WEATHER_SPEC.md oraz CODING_STANDARDS.md.
//
// Separacja warstw:
// - Model / State:  WEATHER, createWeatherState()
// - Systems / Logic: advanceWeather(), getMotherWeatherLine(), getWeatherWindVector(), getWeatherSeverityInfo(), getFormattedGameClock()
// - Renderer / View: renderWeatherGroundEffects(), renderWeatherAtmosphere(), renderDarknessSensoryCues() (wyłącznie odczyt stanu)

export const WEATHER = {
  WINDOW: ['clear', 'heat', 'fog', 'silence'],
  FRONT: ['rain', 'storm', 'snow', 'windstorm'],
  AFTERMATH: ['flood'],
};

const MS_PER_HOUR = 3600000;
const REAL_SECONDS_PER_GAME_HOUR = 60;
const WEATHER_SEED_XOR = 0x9E3779B9;

const DEFAULT_START_HOUR = 9.0;
const MIN_WINDOW_HOURS = 6;
const WINDOW_HOURS_SPAN = 6;      // 6–12 h
const EVENING_CALM_HOURS = 8;
const MIN_APPROACH_HOURS = 1;
const APPROACH_HOURS_SPAN = 5;    // 1–6 h
const MIN_QUIET_WINDOW_HOURS = 1;
const MIN_FRONT_HOURS = 12;
const FRONT_HOURS_SPAN = 12;      // 12–24 h
const MIN_DECAY_HOURS = 2;
const DECAY_HOURS_SPAN = 2;       // 2–4 h

const HEAVY_STREAK_LIMIT = 3;
const HEAVY_INTENSITY_THRESHOLD = 0.72;

// Wagi przejść z poprzedniego okna na typ frontu (docs/WEATHER_SPEC.md)
const WINDOW_TO_FRONT_WEIGHTS = {
  clear:   { rain: 30, storm: 15, snow: 15, windstorm: 25 },
  heat:    { rain: 20, storm: 35, snow: 10, windstorm: 25 },
  fog:     { rain: 35, storm: 15, snow: 20, windstorm: 20 },
  silence: { rain: 20, storm: 30, snow: 20, windstorm: 25 },
};

// Wagi losowania kolejnego okna pogodowego (silence = 4%, w przedziale 3–5%)
const BASE_WINDOW_WEIGHTS = {
  clear: 48,
  heat: 24,
  fog: 24,
  silence: 4,
};

// Maksymalny błąd prognozy Matki w godzinach dla poziomów 0–3
const MOTHER_MAX_ERROR_HOURS = [null, 6, 3, 1.5];
const MOTHER_CONFIDENCE_BY_LEVEL = [0.0, 0.35, 0.62, 0.84];

const BASE_TEMP_C = {
  clear: 16,
  heat: 31,
  fog: 11,
  silence: 14,
  rain: 9,
  storm: 7,
  snow: -4,
  windstorm: 10,
  flood: 8,
};

const BASE_BAROMETER_WINDOW = {
  clear: 0.88,
  heat: 0.82,
  fog: 0.74,
  silence: 0.68,
};

const BASE_BAROMETER_FRONT = {
  rain: 0.36,
  storm: 0.14,
  snow: 0.40,
  windstorm: 0.24,
  flood: 0.46,
};

const CLOUD_SPRITE_SIZE = 128;
const CLOUD_BLOB_COUNT = 7;
const MAX_RAIN_DROPS = 240;
const MAX_RAIN_SPLASHES = 68;
const MAX_SNOW_FLAKES = 110;
const MAX_WIND_PARTICLES = 68;
const MAX_BIRDS = 9;

const DRIZZLE_APPROACH_THRESHOLD = 0.55;
const DOWNPOUR_RAIN_THRESHOLD = 0.55;

const FOG_RISE_HOURS = 1.6;
const FOG_MILK_TRANSITION_HOURS = 0.9; // 1.6 h -> 2.5 h
const FOG_FALL_HOURS = 1.2;
const FOG_RISE_START_DENSITY = 0.08;
const FOG_RISE_END_DENSITY = 0.45;
const FOG_PEAK_DENSITY = 1.0;
const FOG_FALL_END_DENSITY = 0.15;
const FOG_APPROACH_MAX_DENSITY = 0.22;

const FOG_LIGHT_INNER_RADIUS = 95;
const FOG_MILK_INNER_RADIUS = 26;
const FOG_LIGHT_OUTER_RADIUS = 260;
const FOG_MILK_OUTER_RADIUS = 68;
const FOG_LIGHT_ALPHA = 0.24;
const FOG_MILK_ALPHA = 0.95;

const FOG_INTERIOR_INNER_RADIUS = 185;
const FOG_INTERIOR_OUTER_RADIUS = 380;
const FOG_INTERIOR_ALPHA_SCALE = 0.36;

const DOWNPOUR_CLEAR_RADIUS = 28;
const DOWNPOUR_OUTER_RADIUS = 66;
const DOWNPOUR_MIN_ALPHA = 0.40;
const DOWNPOUR_MAX_ALPHA = 0.52;

const NIGHT_DUSK_START = 19.5;  // 19:30
const NIGHT_FULL_START = 21.0;  // 21:00
const NIGHT_FULL_END = 5.0;     // 05:00
const NIGHT_DAWN_END = 6.5;     // 06:30
// Bez źródła światła zostają tylko zarysy postaci, żeby było wiadomo, gdzie się stoi
/** Ile mroku scena postoju zdejmuje wokół rodziny, żeby było widać, co robią. */
const SCENE_SELF_STRENGTH = 0.55;
/** Jaką część zasłony zdejmuje najjaśniejszy błysk. */
const LIGHTNING_REVEAL = 0.85;
const FLASHLIGHT_SELF_STRENGTH = 0.30;
const NIGHT_CLEAR_RADIUS = 8;
const NIGHT_OUTER_RADIUS = 24;
const NIGHT_MAX_ALPHA = 0.96;
// Ciemność w domu: krąg pod nogami w skali wnętrza
const SCENE_CLEAR_RADIUS = 14;
const SCENE_OUTER_RADIUS = 40;
const ROOM_NIGHT_ALPHA = 0.93;
const TORCHLIT_SHADE = 0.6; // półmrok domu z pochodniami na ścianach

/** Mżawka zostawia tylko wilgoć i pierwsze kałuże. */
const DRIZZLE_RAIN = 0.25;
const DRIZZLE_CAP = 0.45;
/** Dłuższe skoki czasu (sen, wczytanie gry) liczone są po kawałku, żeby ziemia zmokła i wyschła w dobrej kolejności. */
const MAX_STEP_HOURS = 0.5;

const SENSORY_MIN_DIST = 58;
const SENSORY_MAX_DIST = 360;
const SENSORY_EDGE_MIN_R = 56;
const SENSORY_EDGE_MAX_R = 74;
const SENSORY_VIEW_MARGIN = 24;

// Parametry źródeł światła (docs/VISIBILITY_CARRY_SPEC.md — sekcje 5, 6, 7)
const FLASHLIGHT_CLEAR_RANGE = 190;
const FLASHLIGHT_FOG_RANGE = 82;
const FLASHLIGHT_RAIN_RANGE_MUL = 0.74;
const FLASHLIGHT_CLEAR_ANGLE_DEG = 48;
const FLASHLIGHT_FOG_ANGLE_DEG = 74;
const FLASHLIGHT_CLEAR_NEAR_RADIUS = 26;
const FLASHLIGHT_FOG_NEAR_RADIUS = 56;
const FLASHLIGHT_FLICKER_THRESHOLD = 15;
const FLASHLIGHT_BACKSCATTER_FOG_MIN = 0.25;
const FLASHLIGHT_BACKSCATTER_ALPHA_SCALE = 0.16;

const TORCH_CLEAR_RANGE = 100;
const TORCH_FOG_RANGE = 55;
const TORCH_RAIN_RANGE_MUL = 0.70;
const TORCH_WARM_GLOW_ALPHA = 0.13;

// ---------------------------------------------------------------------------
// Deterministyczne PRNG (zero Math.random)
// ---------------------------------------------------------------------------

export function hash32(n) {
  n = n | 0;
  n = (n ^ 61) ^ (n >>> 16);
  n = (n + (n << 3)) | 0;
  n = n ^ (n >>> 4);
  n = Math.imul(n, 0x27d4eb2d);
  n = n ^ (n >>> 15);
  return n >>> 0;
}

export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function computeFogRamp(elapsedHours, totalDurationHours) {
  const duration = Math.max(0.001, totalDurationHours);
  const elapsed = clamp(elapsedHours, 0, duration);
  const remaining = Math.max(0, duration - elapsed);

  // 1. Faza podnoszenia (0..1.6 h: 0.08 -> 0.45) i przejścia w mleko (1.6..2.5 h: 0.45 -> 1.0)
  let riseDensity;
  if (elapsed <= FOG_RISE_HOURS) {
    riseDensity = lerp(FOG_RISE_START_DENSITY, FOG_RISE_END_DENSITY, smoothstep(elapsed / FOG_RISE_HOURS));
  } else if (elapsed <= FOG_RISE_HOURS + FOG_MILK_TRANSITION_HOURS) {
    const t = (elapsed - FOG_RISE_HOURS) / FOG_MILK_TRANSITION_HOURS;
    riseDensity = lerp(FOG_RISE_END_DENSITY, FOG_PEAK_DENSITY, smoothstep(t));
  } else {
    riseDensity = FOG_PEAK_DENSITY;
  }

  // 2. Faza łagodnego opadania (ostatnie 1.2 h: 1.0 -> 0.15)
  let fallDensity = FOG_PEAK_DENSITY;
  if (remaining < FOG_FALL_HOURS) {
    fallDensity = lerp(FOG_FALL_END_DENSITY, FOG_PEAK_DENSITY, smoothstep(remaining / FOG_FALL_HOURS));
  }

  return clamp(Math.min(riseDensity, fallDensity), 0, 1);
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function pickWeighted(weightsObj, rng) {
  const keys = Object.keys(weightsObj);
  let total = 0;
  for (let i = 0; i < keys.length; i++) {
    const w = weightsObj[keys[i]];
    if (w > 0) total += w;
  }
  if (total <= 0) return keys[0];
  let r = rng() * total;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const w = weightsObj[k];
    if (w <= 0) continue;
    r -= w;
    if (r <= 0) return k;
  }
  return keys[keys.length - 1];
}

function pickFrom(arr, rng) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

// ---------------------------------------------------------------------------
// Generowanie deterministycznego cyklu: WINDOW (+ APPROACH) -> ACTIVE -> DECAY
// ---------------------------------------------------------------------------

function buildCycle(weatherSeed, frontIndex, cycleStartHours, prevFrontType, prevHadFlood, heavyFrontStreak) {
  const rng = mulberry32(hash32((weatherSeed + frontIndex * 1013) | 0));

  // 1. Typ okna pogodowego (pierwszy cykl startuje w pogodnym oknie dla czytelnego początku)
  let windowType = 'clear';
  if (frontIndex > 0) {
    const winWeights = { ...BASE_WINDOW_WEIGHTS };
    if (prevFrontType === 'storm' || prevHadFlood) {
      // Po ekstremalnym froncie chwila wytchnienia — silence na górnej granicy 5%
      winWeights.silence = 5;
      winWeights.clear = 49;
      winWeights.heat = 23;
      winWeights.fog = 23;
    }
    windowType = pickWeighted(winWeights, rng);
  }

  // Nowa gra od wieczora: pierwsza noc i poranek są spokojne
  const calmHours = frontIndex === 0 && cycleStartHours > 12 ? EVENING_CALM_HOURS : 0;
  const windowHours = calmHours + MIN_WINDOW_HOURS + rng() * WINDOW_HOURS_SPAN;
  const rawApproach = MIN_APPROACH_HOURS + rng() * APPROACH_HOURS_SPAN;
  const maxApproach = Math.max(MIN_APPROACH_HOURS, Math.min(6, windowHours - MIN_QUIET_WINDOW_HOURS));
  const approachHours = clamp(rawApproach, MIN_APPROACH_HOURS, maxApproach);

  // 2. Wybór nadchodzącego frontu z tabeli przejść + zasady sprawiedliwości
  const baseFrontWeights = WINDOW_TO_FRONT_WEIGHTS[windowType] || WINDOW_TO_FRONT_WEIGHTS.clear;
  const frontWeights = { ...baseFrontWeights };

  const forceLightFront = heavyFrontStreak >= HEAVY_STREAK_LIMIT;
  if (forceLightFront) {
    frontWeights.storm = 0;
    frontWeights.windstorm = 0;
  } else if (prevFrontType === 'storm' || prevHadFlood) {
    // Nie nakładamy dwóch burz ekstremalnych z rzędu bez wyraźnego wytchnienia
    frontWeights.storm = Math.max(4, Math.floor(frontWeights.storm * 0.45));
  }

  const frontType = pickWeighted(frontWeights, rng);
  const frontHours = MIN_FRONT_HOURS + rng() * FRONT_HOURS_SPAN;
  const decayHours = MIN_DECAY_HOURS + rng() * DECAY_HOURS_SPAN;

  let frontIntensity = 0.35 + rng() * 0.60; // 0.35–0.95
  if (forceLightFront) {
    frontIntensity = 0.25 + rng() * 0.28;   // 0.25–0.53 (lżejszy wariant)
  } else if (frontType === 'storm') {
    frontIntensity = clamp(frontIntensity + 0.12, 0.50, 0.98);
  }

  const windowIntensity = 0.15 + rng() * 0.35;
  const windowWindDir = rng() * Math.PI * 2;
  const windowWindSpeed = windowType === 'silence' ? 2 + rng() * 4 : 6 + rng() * 12;

  const frontWindDir = rng() * Math.PI * 2;
  const frontWindSpeedBase =
    frontType === 'windstorm' ? 46 :
    frontType === 'storm'     ? 36 :
    frontType === 'snow'      ? 22 : 26;
  const frontWindSpeed = frontWindSpeedBase + frontIntensity * 28;

  // 3. Skutek frontu: flood wyłącznie po rain lub storm
  let decayType = frontType;
  let decayFloodLevel = 0;
  if (frontType === 'rain' || frontType === 'storm') {
    const floodChance = frontType === 'storm'
      ? (0.28 + frontIntensity * 0.32)
      : (0.12 + frontIntensity * 0.24);
    if (rng() < floodChance) {
      decayType = 'flood';
      decayFloodLevel = frontIntensity > 0.78 ? 3 : frontIntensity > 0.55 ? 2 : 1;
    }
  }

  const isHeavyFront =
    !forceLightFront && (
      frontType === 'storm' ||
      frontType === 'windstorm' ||
      frontIntensity >= HEAVY_INTENSITY_THRESHOLD ||
      decayFloodLevel >= 2
    );

  const nextHeavyStreak = forceLightFront ? 0 : (isHeavyFront ? heavyFrontStreak + 1 : 0);

  const approachStartHours = cycleStartHours + (windowHours - approachHours);
  const frontStartHours = cycleStartHours + windowHours;
  const frontEndHours = frontStartHours + frontHours;
  const cycleEndHours = frontEndHours + decayHours;

  const windowBarometer = clamp(
    (BASE_BAROMETER_WINDOW[windowType] ?? 0.82) + (rng() - 0.5) * 0.06,
    0.58,
    0.96
  );
  const frontBarometer = clamp(
    (BASE_BAROMETER_FRONT[frontType] ?? 0.32) - frontIntensity * 0.10,
    0.06,
    0.50
  );

  return {
    frontIndex,
    cycleStartHours,
    approachStartHours,
    frontStartHours,
    frontEndHours,
    cycleEndHours,
    windowHours,
    approachHours,
    frontHours,
    decayHours,
    windowType,
    windowIntensity,
    windowWindDir,
    windowWindSpeed,
    windowBarometer,
    frontType,
    frontIntensity,
    frontWindDir,
    frontWindSpeed,
    frontBarometer,
    decayType,
    decayFloodLevel,
    isHeavyFront,
    nextHeavyStreak,
  };
}

// ---------------------------------------------------------------------------
// Synchronizacja pól publicznych stanu z bieżącego czasu i cyklu
// ---------------------------------------------------------------------------

function syncDerivedFields(state) {
  const c = state._cycle;
  const h = state.gameHours;
  const nowMs = Math.round(h * MS_PER_HOUR);
  state.gameTimeMs = nowMs;

  const winTemp = BASE_TEMP_C[c.windowType] ?? 14;
  const frontTemp = BASE_TEMP_C[c.frontType] ?? 9;
  const decayTemp = BASE_TEMP_C[c.decayType] ?? frontTemp;

  state.nextFront = {
    type: c.frontType,
    etaAt: Math.round(c.frontStartHours * MS_PER_HOUR),
    etaHours: c.frontStartHours,
    intensity: c.frontIntensity,
    windDir: c.frontWindDir,
    windSpeed: c.frontWindSpeed,
    durationHours: c.frontHours,
  };

  if (h < c.approachStartHours) {
    // Spokojna część okna
    state.phase = 'WINDOW';
    state.type = c.windowType;
    state.startedAt = Math.round(c.cycleStartHours * MS_PER_HOUR);
    state.endsAt = Math.round(c.frontStartHours * MS_PER_HOUR);
    state.approachProgress = 0;
    state.intensity = c.windowIntensity;
    state.barometerNorm = c.windowBarometer;
    state.wind.dir = c.windowWindDir;
    state.wind.speed = c.windowWindSpeed;
    state.temperatureC = winTemp;
    state.rain = 0;
    state.snow = 0;
    state.floodLevel = 0;
    state.silence = c.windowType === 'silence' ? 0.85 : 0;
    state.fogDensity = c.windowType === 'fog'
      ? computeFogRamp(h - c.cycleStartHours, c.windowHours)
      : 0;
  } else if (h < c.frontStartHours) {
    // Narastające sygnały diegetyczne (1–6 h przed frontem)
    const p = clamp((h - c.approachStartHours) / Math.max(0.001, c.approachHours), 0, 1);
    state.phase = 'FRONT_APPROACH';
    state.type = c.windowType;
    state.startedAt = Math.round(c.approachStartHours * MS_PER_HOUR);
    state.endsAt = Math.round(c.frontStartHours * MS_PER_HOUR);
    state.approachProgress = p;
    state.intensity = lerp(c.windowIntensity, c.frontIntensity * 0.65, p);
    state.barometerNorm = clamp(lerp(c.windowBarometer, c.frontBarometer + 0.08, p * p * 0.35 + p * 0.65), 0, 1);
    state.wind.dir = lerpAngle(c.windowWindDir, c.frontWindDir, p);
    state.wind.speed = lerp(c.windowWindSpeed, c.frontWindSpeed * 0.72, p);
    state.temperatureC = lerp(winTemp, frontTemp, p * 0.55);
    // W późnej fazie FRONT_APPROACH przed rain/storm pojawia się lekki deszczyk (drizzle)
    const preRain = p > DRIZZLE_APPROACH_THRESHOLD
      ? clamp(((p - DRIZZLE_APPROACH_THRESHOLD) / (1 - DRIZZLE_APPROACH_THRESHOLD)) * 0.24, 0.04, 0.24)
      : 0;
    const preSnow = p > 0.82 ? ((p - 0.82) / 0.18) * 0.18 : 0;
    state.rain = (c.frontType === 'rain' || c.frontType === 'storm') ? preRain : 0;
    state.snow = c.frontType === 'snow' ? preSnow : 0;
    state.floodLevel = 0;
    // Krótka cisza przed frontem tuż przed uderzeniem
    state.silence = c.windowType === 'silence'
      ? Math.max(0.45, 0.9 - p * 0.3)
      : (p > 0.82 && p < 0.97 ? 0.55 : 0);
    if (c.windowType === 'fog') {
      state.fogDensity = computeFogRamp(h - c.cycleStartHours, c.windowHours);
    } else if (c.frontType === 'fog') {
      state.fogDensity = lerp(0, FOG_APPROACH_MAX_DENSITY, smoothstep(p));
    } else {
      state.fogDensity = 0;
    }
  } else if (h < c.frontEndHours) {
    // Aktywny front (12–24 h)
    const fp = clamp((h - c.frontStartHours) / Math.max(0.001, c.frontHours), 0, 1);
    const bell = 0.82 + 0.18 * Math.sin(fp * Math.PI);
    const activeIntensity = clamp(c.frontIntensity * bell, 0.15, 1);

    state.phase = 'FRONT_ACTIVE';
    state.type = c.frontType;
    state.startedAt = Math.round(c.frontStartHours * MS_PER_HOUR);
    state.endsAt = Math.round(c.frontEndHours * MS_PER_HOUR);
    state.approachProgress = 1;
    state.intensity = activeIntensity;
    state.barometerNorm = clamp(c.frontBarometer + Math.sin(fp * Math.PI * 3) * 0.02, 0, 1);
    state.wind.dir = c.frontWindDir + Math.sin(fp * Math.PI * 2) * 0.12;
    state.wind.speed = c.frontWindSpeed * (0.85 + 0.20 * Math.sin(fp * Math.PI));
    state.temperatureC = frontTemp;
    state.rain = (c.frontType === 'rain' || c.frontType === 'storm') ? activeIntensity : 0;
    state.snow = c.frontType === 'snow' ? activeIntensity : 0;
    state.floodLevel = 0;
    state.silence = 0;
    state.fogDensity = c.frontType === 'fog'
      ? computeFogRamp(h - c.frontStartHours, c.frontHours)
      : 0;
  } else {
    // Wygaszanie frontu (2–4 h) + ewentualny flood po rain/storm
    const dp = clamp((h - c.frontEndHours) / Math.max(0.001, c.decayHours), 0, 1);
    const fade = 1 - dp;

    state.phase = 'FRONT_DECAY';
    state.type = c.decayType;
    state.startedAt = Math.round(c.frontEndHours * MS_PER_HOUR);
    state.endsAt = Math.round(c.cycleEndHours * MS_PER_HOUR);
    state.approachProgress = fade;
    state.intensity = clamp(c.frontIntensity * fade * 0.75, 0.05, 0.85);
    state.barometerNorm = clamp(lerp(c.frontBarometer, 0.76, dp), 0, 1);
    state.wind.dir = c.frontWindDir;
    state.wind.speed = lerp(c.frontWindSpeed * 0.65, 9, dp);
    state.temperatureC = lerp(decayTemp, 13, dp * 0.5);
    state.rain = (c.frontType === 'rain' || c.frontType === 'storm') ? c.frontIntensity * fade * 0.45 : 0;
    state.snow = c.frontType === 'snow' ? c.frontIntensity * fade * 0.45 : 0;
    state.floodLevel = c.decayType === 'flood' ? c.decayFloodLevel : 0;
    state.silence = 0;
    state.fogDensity = c.decayType === 'fog'
      ? lerp(FOG_FALL_END_DENSITY, 0, smoothstep(dp))
      : 0;
  }
}

// ---------------------------------------------------------------------------
// Publiczne API: Model / State & Systems / Logic
// ---------------------------------------------------------------------------

/**
 * Tworzy deterministyczny stan pogody dla świata.
 * @param {number} worldSeed
 * @param {{ startHour?: number, timeScale?: number }} [options]
 */
export function createWeatherState(worldSeed = 1337, options = {}) {
  const seed = (worldSeed | 0) >>> 0;
  const weatherSeed = hash32(seed ^ WEATHER_SEED_XOR);
  const startHour = typeof options.startHour === 'number' && Number.isFinite(options.startHour)
    ? options.startHour
    : DEFAULT_START_HOUR;
  const timeScale = typeof options.timeScale === 'number' && options.timeScale > 0
    ? options.timeScale
    : 1.0;

  const firstCycle = buildCycle(weatherSeed, 0, startHour, null, false, 0);

  const state = {
    seed,
    weatherSeed,
    frontIndex: 0,
    phase: 'WINDOW',
    type: firstCycle.windowType,
    /** Od tej godziny liczy się cała pogoda świata, więc jest w zapisie gry. */
    startHour,
    gameHours: startHour,
    gameTimeMs: Math.round(startHour * MS_PER_HOUR),
    timeScale,
    startedAt: 0,
    endsAt: 0,
    intensity: 0.2,
    barometerNorm: 0.85,
    approachProgress: 0,
    wind: {
      dir: firstCycle.windowWindDir,
      speed: firstCycle.windowWindSpeed,
    },
    temperatureC: 16,
    rain: 0,
    snow: 0,
    floodLevel: 0,
    silence: 0,
    fogDensity: 0,
    nextFront: null,
    forecast: null,

    // Pola pomocnicze dla płynnego renderera (tylko do odczytu w widoku)
    visualTime: 0,
    lightningFlash: 0,
    /** Jak mokra jest ziemia: 0 sucho, 1 stoją kałuże (js/wetGround.js). */
    wetness: 0,

    // Wewnętrzne pola maszyny stanów i deduplikacji komunikatów Matki
    _cycle: firstCycle,
    _heavyFrontStreak: 0,
    _nextLightningAt: 4.5,
    _lightningSeq: 0,
    _lastAnnouncedFrontIndex: -1,
    _lastAnnouncedPhase: null,
  };

  syncDerivedFields(state);
  return state;
}

/**
 * Wilgotność ziemi po `hours` godzinach: w deszczu rośnie, potem schnie, najszybciej w słońcu i na wietrze.
 * @param {number} wetness 0 (sucho) do 1 (stoją kałuże)
 * @param {{ rain: number, clarity?: number, isDay?: boolean, windSpeed?: number, isHot?: boolean }} sky
 */
export function tickWetness(wetness, hours, { rain, clarity = 1, isDay = true, windSpeed = 0, isHot = false }) {
  if (rain > 0.02) {
    const cap = rain < DRIZZLE_RAIN ? Math.max(wetness, DRIZZLE_CAP) : 1;
    return Math.min(cap, wetness + hours * (0.3 + rain * 1.9));
  }
  const sun = isDay ? 0.11 * clarity + (isHot ? 0.12 : 0) : 0;
  return Math.max(0, wetness - hours * (0.07 + sun + Math.min(1, windSpeed / 60) * 0.06));
}

/**
 * Przesuwa zegar pogody o `dtSec` sekund realnych (1 h gry = 60 s realnych * timeScale).
 * Obsługuje również duże skoki czasu (np. przewijanie wielu godzin naraz).
 */
export function advanceWeather(state, dtSec, timeScaleOverride) {
  if (!state || typeof dtSec !== 'number' || !Number.isFinite(dtSec) || dtSec <= 0) {
    return state;
  }

  const scale = typeof timeScaleOverride === 'number' && timeScaleOverride > 0
    ? timeScaleOverride
    : (state.timeScale || 1.0);

  const dtHours = (dtSec * scale) / REAL_SECONDS_PER_GAME_HOUR;
  if (dtHours > MAX_STEP_HOURS) {
    const steps = Math.ceil(dtHours / MAX_STEP_HOURS);
    for (let i = 0; i < steps; i++) advanceWeather(state, dtSec / steps, scale);
    return state;
  }
  state.visualTime += dtSec;

  state.gameHours += dtHours;

  // Przejście przez ewentualne granice cykli
  let guard = 0;
  while (state.gameHours >= state._cycle.cycleEndHours && guard < 1024) {
    const prev = state._cycle;
    state._heavyFrontStreak = prev.nextHeavyStreak;
    state.frontIndex += 1;
    state._cycle = buildCycle(
      state.weatherSeed,
      state.frontIndex,
      prev.cycleEndHours,
      prev.frontType,
      prev.decayType === 'flood',
      state._heavyFrontStreak
    );
    state.forecast = null;
    guard++;
  }

  syncDerivedFields(state);
  state.wetness = tickWetness(state.wetness || 0, dtHours, {
    rain: state.rain,
    clarity: getSkyClarity(state),
    isDay: computeNightInfo(state.gameHours).nightFactor < 0.5,
    windSpeed: state.wind.speed,
    isHot: state.type === 'heat'
  });

  // Deterministyczny daleki błysk podczas burzy (bez Math.random)
  if (state.phase === 'FRONT_ACTIVE' && state.type === 'storm') {
    if (state.lightningFlash > 0) {
      state.lightningFlash = Math.max(0, state.lightningFlash - dtSec * 2.4);
    }
    if (state.visualTime >= state._nextLightningAt) {
      const lrng = mulberry32(hash32(state.weatherSeed ^ (state.frontIndex * 7919) ^ state._lightningSeq));
      state._lightningSeq += 1;
      state.lightningFlash = 0.55 + lrng() * 0.45;
      // Kolejny błysk za 5–15 sekund realnych
      state._nextLightningAt = state.visualTime + 5 + lrng() * 10;
    }
  } else {
    state.lightningFlash = Math.max(0, state.lightningFlash - dtSec * 4.5);
  }

  return state;
}

/**
 * Zwraca wektor wiatru `{ vx, vy }` w skali świata (px/s),
 * gotowy do użycia przez cząsteczki kurzu w świecie.
 */
export function getWeatherWindVector(state) {
  if (!state || !state.wind) return { vx: 0, vy: 0 };
  const speed = state.wind.speed || 0;
  const dir = state.wind.dir || 0;
  return {
    vx: Math.cos(dir) * speed,
    vy: Math.sin(dir) * speed,
  };
}

/**
 * Zwraca sformatowany zegar czasu gry na podstawie `state.gameHours`
 * (start 9.0 = Dzień 1 · 09:00).
 *
 * @param {object} state
 * @returns {{ day: number, hour: number, minute: number, label: string }}
 */
export function getFormattedGameClock(state) {
  const rawHours = (state && typeof state.gameHours === 'number' && Number.isFinite(state.gameHours))
    ? Math.max(0, state.gameHours)
    : DEFAULT_START_HOUR;

  const totalMinutes = Math.floor(rawHours * 60 + 1e-7);
  const day = Math.floor(totalMinutes / (24 * 60)) + 1;
  const minuteOfDay = totalMinutes % (24 * 60);
  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;

  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');

  return {
    day,
    hour,
    minute,
    label: `Dzień ${day} · ${hh}:${mm}`,
  };
}

function computeNightInfo(gameHours) {
  const rawHours = (typeof gameHours === 'number' && Number.isFinite(gameHours))
    ? gameHours
    : DEFAULT_START_HOUR;
  const h = ((rawHours % 24) + 24) % 24;

  let nightFactor = 0;
  if (h >= NIGHT_FULL_START || h < NIGHT_FULL_END) {
    nightFactor = 1.0;
  } else if (h >= NIGHT_DUSK_START && h < NIGHT_FULL_START) {
    const t = clamp((h - NIGHT_DUSK_START) / (NIGHT_FULL_START - NIGHT_DUSK_START), 0, 1);
    nightFactor = t * t * (3 - 2 * t);
  } else if (h >= NIGHT_FULL_END && h < NIGHT_DAWN_END) {
    const t = clamp(1 - (h - NIGHT_FULL_END) / (NIGHT_DAWN_END - NIGHT_FULL_END), 0, 1);
    nightFactor = t * t * (3 - 2 * t);
  }

  const isNight = h >= NIGHT_FULL_START || h < NIGHT_FULL_END;
  return {
    isNight,
    nightFactor: Math.round(nightFactor * 1000) / 1000,
  };
}

/** Jak czyste jest niebo (0..1): w deszczu, śniegu i mgle słońce i księżyc prawie nie rzucają światła. */
export function getSkyClarity(state) {
  const CLOUDY = 0.2;
  if (state.phase === 'FRONT_APPROACH' || state.phase === 'FRONT_DECAY') return lerp(1, CLOUDY, clamp(state.approachProgress || 0, 0, 1));
  return ['clear', 'heat', 'silence'].includes(state.type) ? 1 : CLOUDY;
}

/** Ile światła dziennego chmury, opad i mgła zabierają z pokoju (krycie mroku 0..1). */
const ROOM_GLOOM = Object.freeze({ rain: 0.34, storm: 0.6, snow: 0.3, fog: 0.3, windstorm: 0.26, flood: 0.22, silence: 0.1 });
const ROOM_DOWNPOUR_GLOOM = 0.64;
const ROOM_DUSK_GLOOM = 0.45;

/**
 * Jak ciemno jest za dnia w domu bez światła: 0 to pogodne południe. Noc liczy osobno `nightFactor`.
 * Zmienia się razem z pogodą na dworze, także gdy front dopiero idzie albo odchodzi.
 */
export function getRoomGloom(state) {
  const p = clamp(state.approachProgress || 0, 0, 1);
  const { downpourFactor, fogDensity } = getWeatherSeverityInfo(state);
  let sky = ROOM_GLOOM[state.type] || 0;
  if (state.phase === 'FRONT_APPROACH') sky = Math.max(sky, (ROOM_GLOOM[state.nextFront?.type] || 0) * 0.75 * p);
  else if (state.phase === 'FRONT_DECAY') sky = Math.max(sky, ROOM_GLOOM.rain) * p;
  if (downpourFactor > 0) sky = Math.max(sky, lerp(ROOM_GLOOM.rain, ROOM_DOWNPOUR_GLOOM, clamp(downpourFactor * 1.4, 0, 1)));
  sky = Math.max(sky, ROOM_GLOOM.fog * fogDensity);
  // Rano i wieczorem słońce stoi nisko, więc w domu szarzeje wcześniej niż na polu
  const hour = (((state.gameHours || 0) % 24) + 24) % 24;
  const dusk = ROOM_DUSK_GLOOM * Math.max(clamp((hour - 17) / 3.5, 0, 1), clamp((8 - hour) / 3, 0, 1));
  return 1 - (1 - sky) * (1 - dusk);
}

/**
 * Zwraca ustrukturyzowaną ocenę dotkliwości bieżącej pogody (lekki deszczyk,
 * ulewa/burza, gęsta mgła, noc, przemoczenie, ograniczona widoczność, mnożnik prędkości ruchu,
 * mnożnik wychłodzenia i etykieta PL).
 * Gotowe dla js/familyNeeds.js, js/dialogue.js, prologu i renderera atmosfery.
 */
export function getWeatherSeverityInfo(state) {
  if (!state) {
    return {
      isDrizzle: false,
      isDownpour: false,
      fogDensity: 0,
      isFogRising: false,
      isHeavyFog: false,
      isNight: false,
      nightFactor: 0,
      isWet: false,
      isLowVisibility: false,
      downpourFactor: 0,
      coldMultiplier: 1.0,
      moveSpeedMultiplier: 1.0,
      label: 'pogodnie',
    };
  }

  const phase = state.phase || 'WINDOW';
  const type = state.type || 'clear';
  const intensity = clamp(typeof state.intensity === 'number' ? state.intensity : 0, 0, 1);
  const rain = clamp(typeof state.rain === 'number' ? state.rain : 0, 0, 1);
  const snow = clamp(typeof state.snow === 'number' ? state.snow : 0, 0, 1);
  const approachProgress = clamp(typeof state.approachProgress === 'number' ? state.approachProgress : 0, 0, 1);
  const nextType = state.nextFront ? state.nextFront.type : null;
  const { isNight, nightFactor } = computeNightInfo(state.gameHours);

  let fogDensity = 0;
  if (typeof state.fogDensity === 'number' && Number.isFinite(state.fogDensity)) {
    fogDensity = clamp(state.fogDensity, 0, 1);
  } else if (type === 'fog' && (phase === 'WINDOW' || phase === 'FRONT_ACTIVE')) {
    fogDensity = 1.0;
  } else if (phase === 'FRONT_APPROACH' && (type === 'fog' || nextType === 'fog')) {
    fogDensity = clamp(approachProgress * FOG_APPROACH_MAX_DENSITY, 0, FOG_APPROACH_MAX_DENSITY);
  }
  fogDensity = Math.round(fogDensity * 10000) / 10000;

  const isStormActive = phase === 'FRONT_ACTIVE' && type === 'storm';
  const isHeavyRainActive =
    phase === 'FRONT_ACTIVE' &&
    type === 'rain' &&
    (intensity >= DOWNPOUR_RAIN_THRESHOLD || rain >= DOWNPOUR_RAIN_THRESHOLD);

  const isDownpour = isStormActive || isHeavyRainActive;
  const isFogRising = fogDensity >= 0.15 && fogDensity < 0.65;
  const isHeavyFog = fogDensity >= 0.65;
  const isWet = isDownpour || type === 'rain' || type === 'storm';
  const isLowVisibility = isDownpour || fogDensity >= 0.55 || isNight;

  let downpourFactor = 0;
  if (isStormActive) {
    downpourFactor = clamp(0.65 + intensity * 0.35, 0.65, 1.0);
  } else if (isHeavyRainActive) {
    const rainPower = Math.max(intensity, rain);
    downpourFactor = clamp(
      0.45 + ((rainPower - DOWNPOUR_RAIN_THRESHOLD) / (1 - DOWNPOUR_RAIN_THRESHOLD)) * 0.55,
      0.45,
      1.0
    );
  }

  const isApproachDrizzle =
    phase === 'FRONT_APPROACH' &&
    (nextType === 'rain' || nextType === 'storm') &&
    (approachProgress > DRIZZLE_APPROACH_THRESHOLD || rain > 0.02);

  const isLightRainActive =
    phase === 'FRONT_ACTIVE' &&
    type === 'rain' &&
    !isDownpour &&
    intensity < 0.38;

  const isDecayDrizzle =
    phase === 'FRONT_DECAY' &&
    rain > 0.02 &&
    rain < 0.35;

  const isDrizzle = !isDownpour && (isApproachDrizzle || isLightRainActive || isDecayDrizzle);

  let coldMultiplier = 1.0;
  if (isStormActive) {
    coldMultiplier = 2.2 + downpourFactor * 0.6;
  } else if (isHeavyRainActive) {
    coldMultiplier = 1.8 + downpourFactor * 0.6;
  } else if (phase === 'FRONT_ACTIVE' && type === 'snow') {
    coldMultiplier = 2.1 + intensity * 0.4;
  } else if (phase === 'FRONT_ACTIVE' && type === 'rain' && !isDrizzle) {
    coldMultiplier = 1.45 + intensity * 0.25;
  } else if (isDrizzle) {
    coldMultiplier = 1.15;
  } else if (phase === 'FRONT_ACTIVE' && type === 'windstorm') {
    coldMultiplier = 1.35 + intensity * 0.25;
  } else if (type === 'flood') {
    coldMultiplier = 1.25;
  } else if (type === 'heat') {
    coldMultiplier = 0.65;
  }

  coldMultiplier = Math.round(coldMultiplier * 100) / 100;

  let moveSpeedMultiplier = 1.0;
  if (isDownpour || (phase === 'FRONT_ACTIVE' && (type === 'storm' || type === 'snow'))) {
    moveSpeedMultiplier = 0.72;
  } else if ((phase === 'FRONT_ACTIVE' && type === 'windstorm') || type === 'flood') {
    moveSpeedMultiplier = 0.84;
  } else if (phase === 'FRONT_ACTIVE' && type === 'rain' && !isDrizzle) {
    moveSpeedMultiplier = 0.86;
  } else if (isDrizzle || (phase === 'FRONT_DECAY' && (snow > 0.02 || rain > 0.02))) {
    moveSpeedMultiplier = 0.92;
  }

  if (fogDensity > 0.005) {
    const fogMoveMul = fogDensity < FOG_RISE_START_DENSITY
      ? lerp(1.0, 0.95, fogDensity / FOG_RISE_START_DENSITY)
      : lerp(0.95, 0.84, (fogDensity - FOG_RISE_START_DENSITY) / (1 - FOG_RISE_START_DENSITY));
    moveSpeedMultiplier = Math.min(moveSpeedMultiplier, fogMoveMul);
  }
  moveSpeedMultiplier = Math.round(moveSpeedMultiplier * 1000) / 1000;

  let label = 'pogodnie';
  if (isDownpour) {
    label = type === 'storm' ? 'burza i ulewa' : 'ulewa';
  } else if (isDrizzle) {
    label = 'lekki deszczyk';
  } else if (phase === 'FRONT_ACTIVE') {
    if (type === 'rain') label = 'deszcz';
    else if (type === 'snow') label = 'śnieżyca';
    else if (type === 'windstorm') label = 'wichura';
    else if (type === 'storm') label = 'burza';
  } else if (phase === 'FRONT_DECAY') {
    label = type === 'flood' ? 'podtopienia' : 'przejaśnia się';
  } else if (phase === 'FRONT_APPROACH') {
    label = 'zbiera się na front';
  } else {
    if (type === 'heat') label = 'upał';
    else if (type === 'fog') label = 'mgła';
    else if (type === 'silence') label = 'cisza';
    else label = 'pogodnie';
  }

  return {
    isDrizzle,
    isDownpour,
    fogDensity,
    isFogRising,
    isHeavyFog,
    isNight,
    nightFactor,
    isWet,
    isLowVisibility,
    downpourFactor,
    coldMultiplier,
    moveSpeedMultiplier,
    label,
  };
}

const PLAIN_LABELS = { cisza: 'bezwietrznie', 'zbiera się na front': 'pogoda się psuje' };

/** Pogoda na dworze zwykłymi słowami do panelu rodziny: co widać i jak jest zimno. `cold` zawiera też porę nocy, śnieg i wodę pod nogami. */
export function describeWeather({ label, isNight }, cold) {
  const words = [isNight && label === 'pogodnie' ? 'bezchmurnie' : PLAIN_LABELS[label] ?? label];
  if (cold > 2) words.push('bardzo zimno');
  else if (cold >= 1.25) words.push('zimno');
  return words.join(', ');
}

/** Dlaczego w tej pogodzie idzie się wolniej. */
export function describeWeatherSlowdown({ isDownpour, label, fogDensity }) {
  if (isDownpour) return 'Ulewa zalewa oczy i drogę, więc idziecie wolno.';
  if (label === 'śnieżyca') return 'Śnieżyca bije w twarz, więc idziecie wolno.';
  if (label === 'wichura') return 'Wichura spycha z drogi.';
  if (label === 'podtopienia') return 'Grunt jest rozmokły.';
  if (fogDensity > 0.15) return 'We mgle trzeba uważać na każdy krok.';
  return 'Mokro i ślisko, więc idziecie ostrożniej.';
}

/** Co pogoda robi rodzinie, słowami; `cold` jak w `describeWeather`. */
export function describeWeatherEffects(severity, cold, isInterior) {
  const effects = [
    cold > 2 ? 'Na dworze marznie się bardzo szybko.' : cold >= 1.25 ? 'Na dworze marznie się szybciej.' : cold < 0.9 && severity.label !== 'upał' ? 'Jest ciepło, marznie się wolniej.' : '',
    severity.label === 'upał' && !severity.isNight && 'W słońcu chce się pić i łatwo o udar. Idźcie cieniem i pijcie wcześniej.',
    severity.moveSpeedMultiplier < 0.98 && describeWeatherSlowdown(severity),
    severity.isNight ? 'Jest ciemno i mało widać.' : severity.isLowVisibility && 'Słabo widać drogę.',
    severity.isDownpour && 'Od przemoczenia łatwo zachorować.'
  ].filter(Boolean);
  if (!effects.length) return 'Pogoda w niczym nie przeszkadza.';
  if (isInterior) return `${effects.join(' ')} Pod dachem jesteście bezpieczni.`;
  const isBad = cold >= 1.25 || severity.moveSpeedMultiplier < 0.9;
  return effects.join(' ') + (isBad ? ' Najlepiej przeczekać pod dachem.' : '');
}

// ---------------------------------------------------------------------------
// Niepewna prognoza Matki (poziomy 0–3, rozkład trójkątny błędu)
// ---------------------------------------------------------------------------

function describeTimeOfDay(hourOfDay) {
  const h = ((hourOfDay % 24) + 24) % 24;
  if (h >= 4 && h < 7) return 'nad ranem';
  if (h >= 7 && h < 11) return 'rano';
  if (h >= 11 && h < 13) return 'przed południem';
  if (h >= 13 && h < 17) return 'po południu';
  if (h >= 17 && h < 20) return 'przed zmrokiem';
  if (h >= 20 && h < 23) return 'wieczorem';
  return 'w nocy';
}

function describeWindDirectionPl(rad) {
  const deg = ((((rad * 180) / Math.PI) % 360) + 360) % 360;
  // Wiatr wieje W kierunku `rad`, więc nadciąga z przeciwnej strony
  const fromDeg = (deg + 180) % 360;
  if (fromDeg >= 315 || fromDeg < 45) return 'od wschodu';
  if (fromDeg >= 45 && fromDeg < 135) return 'od południa';
  if (fromDeg >= 135 && fromDeg < 225) return 'od zachodu';
  return 'od północy';
}

function buildApproachEvidence(state) {
  const ev = ['barometer_fall'];
  if (state.approachProgress >= 0.25) ev.push('birds_gather');
  if (state.approachProgress >= 0.45) ev.push('wind_shift');
  if (
    state.approachProgress > DRIZZLE_APPROACH_THRESHOLD &&
    state.nextFront &&
    (state.nextFront.type === 'rain' || state.nextFront.type === 'storm')
  ) {
    ev.push('light_drizzle');
  }
  if (state.approachProgress >= 0.70) ev.push('birds_depart');
  return ev;
}

function formatMotherApproachLine(state, level, predictedHours, rng) {
  const frontType = state.nextFront ? state.nextFront.type : 'rain';
  const fromDir = describeWindDirectionPl(state.nextFront ? state.nextFront.windDir : state.wind.dir);

  if (level === 0) {
    const lines0 = [
      'Coś wisiało w powietrzu od rana. Nie umiem tego nazwać.',
      'Ojciec mówi, że go łupie w kolanie. To wszystko, co mam.',
      'Powietrze zrobiło się ciężkie. Głowa mnie ćmi.',
      'Dziwnie się zrobiło na dworze. Sama nie wiem, co z tego będzie.',
    ];
    return pickFrom(lines0, rng);
  }

  const timePhrase = describeTimeOfDay(predictedHours);
  const deltaH = Math.max(0.5, predictedHours - state.gameHours);

  if (level === 1) {
    const wet = frontType === 'rain' || frontType === 'storm' || frontType === 'snow';
    if (wet) {
      const linesWet = [
        `Może się rozpadać ${timePhrase}. Może dopiero później.`,
        'Chyba idzie coś mokrego, ale trudno powiedzieć kiedy.',
        `Te chmury nie wyglądają dobrze. Możliwe, że ${timePhrase} zmokniemy.`,
      ];
      return pickFrom(linesWet, rng);
    }
    const linesWind = [
      `Wiatr może się zerwać ${timePhrase}. Ale nie ręczę.`,
      'Chyba powieje mocniej. Może dziś, może dopiero w nocy.',
      'Powietrze jest jakieś suche i niespokojne. Lepiej mieć oko na niebo.',
    ];
    return pickFrom(linesWind, rng);
  }

  if (level === 2) {
    const lines2 = [
      `Front przyjdzie ${timePhrase}, raczej nie wcześniej.`,
      `Coś idzie ${fromDir}. Będzie ${timePhrase}.`,
      `Chmury gęstnieją ${fromDir}. Wygląda na front ${timePhrase}, ale nie ręczę.`,
    ];
    return pickFrom(lines2, rng);
  }

  // Poziom 3 — dokładny typ, ale nadal z niezerowym błędem czasu i bez "na pewno"
  const approxHours = deltaH < 1.5
    ? 'Za godzinę, może dwie'
    : deltaH < 3.0
      ? 'Za dwie, może trzy godziny'
      : `Raczej ${timePhrase}`;

  if (frontType === 'storm') {
    return `${approxHours} przyjdzie burza ${fromDir}. Wiatr już się odwraca.`;
  }
  if (frontType === 'snow') {
    return `Powietrze ścięło się jak na śnieg. ${approxHours}, lepiej być pod dachem.`;
  }
  if (frontType === 'windstorm') {
    return `Wichura nadciąga ${fromDir}. ${approxHours} może mocno rzucać wszystkim.`;
  }
  return `${approxHours} zacznie padać. Wiatr już ciągnie ${fromDir}.`;
}

function formatMotherPhaseLine(state, rng, isInside) {
  if (state.phase === 'FRONT_ACTIVE') {
    if (state.type === 'storm') {
      return pickFrom([
        isInside ? 'Zaczęła się burza. Zostańmy w środku.' : 'Zaczęła się burza. Szukajmy dachu.',
        'Grzmi coraz bliżej. Lepiej przeczekać to pod dachem.',
      ], rng);
    }
    if (state.type === 'snow') {
      return pickFrom([
        'Śnieg. Klimat całkiem się pogubił — trzeba pilnować ciepła.',
        'Zaczyna sypać. Droga zaraz zrobi się śliska.',
      ], rng);
    }
    if (state.type === 'windstorm') {
      return pickFrom([
        isInside ? 'Zerwała się wichura. Słyszycie, jak huczy?' : 'Zerwała się wichura. Kurz gryzie w oczy.',
        'Ale wieje. Trudno będzie iść pod wiatr.',
      ], rng);
    }
    return pickFrom([
      isInside ? 'Rozpadało się na dobre. Dobrze, że mamy dach.' : 'Rozpadało się na dobre. Przemokniemy, jeśli tu zostaniemy.',
      'Deszcz siąpi równo. Chwila pod dachem nie zaszkodzi.',
    ], rng);
  }

  if (state.phase === 'FRONT_DECAY') {
    if (state.type === 'flood') {
      return pickFrom([
        'Woda stoi w rowach i na drodze. Trzeba uważać, gdzie stawiamy kroki.',
        'Po tej ulewie wszystko podeszło wodą. Chwilę potrwa, zanim spłynie.',
      ], rng);
    }
    return pickFrom([
      'Chyba powoli odpuszcza. Niebo robi się jaśniejsze.',
      'Najgorsze już chyba za nami. Zaraz powinno się uspokoić.',
    ], rng);
  }

  // WINDOW (dla frontIndex > 0)
  if (state.type === 'heat') {
    return 'Zrobiło się duszno i gorąco. Ale na razie mamy okno na marsz.';
  }
  if (state.type === 'fog') {
    return 'Mgła siadła na polach. Cicho, tylko niewiele widać.';
  }
  if (state.type === 'silence') {
    return 'Dziwna cisza po tym wszystkim. Nawet ptaki ucichły.';
  }
  return 'Przejaśnia się. Mamy chwilę spokoju, warto to wykorzystać.';
}

/**
 * Zwraca naturalny polski komunikat Matki przy wejściu w `FRONT_APPROACH`
 * lub przy zmianie fazy pogody. Zwraca `null`, jeśli komunikat dla danej
 * kombinacji `(frontIndex, phase)` został już wydany (ochrona przed spamem)
 * lub w początkowym spokojnym oknie (`frontIndex === 0 && phase === 'WINDOW'`).
 *
 * @param {object} state
 * @param {number} [motherSkillLevel=1] poziom 0–3
 * @param {boolean} [isInside] pod dachem nikt nie mówi, że zmoknie
 * @returns {string | null}
 */
export function getMotherWeatherLine(state, motherSkillLevel = 1, isInside = false) {
  if (!state) return null;

  // Na samym starcie gry w spokojnym oknie nie spamujemy komunikatem
  if (state.frontIndex === 0 && state.phase === 'WINDOW') {
    return null;
  }

  if (
    state._lastAnnouncedFrontIndex === state.frontIndex &&
    state._lastAnnouncedPhase === state.phase
  ) {
    return null;
  }

  const level = clamp(Math.round(motherSkillLevel), 0, 3);
  const phaseHash =
    state.phase === 'WINDOW' ? 11 :
    state.phase === 'FRONT_APPROACH' ? 23 :
    state.phase === 'FRONT_ACTIVE' ? 37 : 53;

  const rng = mulberry32(hash32(state.weatherSeed ^ (state.frontIndex * 4099) ^ (phaseHash * 131) ^ (level * 17)));

  let line = null;

  if (state.phase === 'FRONT_APPROACH') {
    const trueFrontAt = state.nextFront ? state.nextFront.etaAt : state.endsAt;
    const maxErr = MOTHER_MAX_ERROR_HOURS[level];
    let predictedAt = null;
    let predictedHours = state.gameHours;

    if (maxErr !== null) {
      // Rozkład trójkątny błędu (docs/WEATHER_SPEC.md)
      const u = rng();
      const v = rng();
      const signedError = (u + v - 1) * maxErr;
      predictedAt = trueFrontAt + Math.round(signedError * MS_PER_HOUR);
      predictedHours = predictedAt / MS_PER_HOUR;
    }

    line = formatMotherApproachLine(state, level, predictedHours, rng);

    state.forecast = {
      level,
      targetType: level === 3 && state.nextFront ? state.nextFront.type : (level === 0 ? null : 'front'),
      predictedAt,
      marginHours: maxErr,
      confidence: MOTHER_CONFIDENCE_BY_LEVEL[level],
      evidence: buildApproachEvidence(state),
      motherLine: line,
      issuedAt: state.gameTimeMs,
    };
  } else {
    line = formatMotherPhaseLine(state, rng, isInside);
  }

  state._lastAnnouncedFrontIndex = state.frontIndex;
  state._lastAnnouncedPhase = state.phase;
  return line;
}

// ---------------------------------------------------------------------------
// Renderer / View — lekki, deterministyczny, read-only względem stanu
// ---------------------------------------------------------------------------

let _cloudSprite = null;
let _cloudSpriteAttempted = false;

/** Chmura narysuje się od nowa przy następnym użyciu. */
export function forgetCloudSprite() {
  _cloudSprite = null;
  _cloudSpriteAttempted = false;
}

function getCloudSprite() {
  if (_cloudSpriteAttempted) return _cloudSprite;
  _cloudSpriteAttempted = true;

  let canvas = null;
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    canvas = document.createElement('canvas');
    canvas.width = CLOUD_SPRITE_SIZE;
    canvas.height = CLOUD_SPRITE_SIZE;
  } else if (typeof OffscreenCanvas !== 'undefined') {
    canvas = new OffscreenCanvas(CLOUD_SPRITE_SIZE, CLOUD_SPRITE_SIZE);
  }
  if (!canvas || typeof canvas.getContext !== 'function') return null;

  const cctx = canvas.getContext('2d');
  if (!cctx) return null;

  // Prerender miękkiej chmury raz przy starcie (kilka nakładających się plam)
  const rng = mulberry32(hash32(0x434C4F55));
  const cx = CLOUD_SPRITE_SIZE * 0.5;
  const cy = CLOUD_SPRITE_SIZE * 0.5;

  for (let i = 0; i < 6; i++) {
    const ox = (rng() - 0.5) * 34;
    const oy = (rng() - 0.5) * 24;
    const r = 24 + rng() * 24;
    if (typeof cctx.createRadialGradient === 'function') {
      const grad = cctx.createRadialGradient(cx + ox, cy + oy, r * 0.15, cx + ox, cy + oy, r);
      grad.addColorStop(0, 'rgba(14, 18, 24, 0.72)');
      grad.addColorStop(0.55, 'rgba(14, 18, 24, 0.32)');
      grad.addColorStop(1, 'rgba(14, 18, 24, 0)');
      cctx.fillStyle = grad;
      cctx.beginPath();
      cctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
      cctx.fill();
    } else {
      cctx.fillStyle = 'rgba(14, 18, 24, 0.35)';
      cctx.fillRect(Math.round(cx + ox - r * 0.5), Math.round(cy + oy - r * 0.5), Math.round(r), Math.round(r));
    }
  }

  _cloudSprite = canvas;
  return _cloudSprite;
}

// Reużywalny offscreen bufor maski ciemności/mgły (960×540) z bezpiecznym fallbackiem bez DOM
let _lightMaskCanvas = null;
let _lightMaskCtx = null;

function getLightMaskBuffer(w, h) {
  if (!_lightMaskCanvas || !_lightMaskCtx) {
    let canvas = null;
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
    } else if (typeof OffscreenCanvas !== 'undefined') {
      canvas = new OffscreenCanvas(w, h);
    }
    if (canvas && typeof canvas.getContext === 'function') {
      const mctx = canvas.getContext('2d');
      if (mctx) {
        _lightMaskCanvas = canvas;
        _lightMaskCtx = mctx;
      }
    }
  }
  if (!_lightMaskCanvas || !_lightMaskCtx) return null;
  if (_lightMaskCanvas.width !== w || _lightMaskCanvas.height !== h) {
    _lightMaskCanvas.width = w;
    _lightMaskCanvas.height = h;
  }
  return { canvas: _lightMaskCanvas, ctx: _lightMaskCtx };
}

/**
 * Wylicza deterministyczne parametry stożka Latarki Ojca i kręgu Pochodni
 * w zależności od gęstości mgły, opadów i stanu baterii (docs/VISIBILITY_CARRY_SPEC.md).
 *
 * @param {object} state
 * @param {{ flashlightOn?: boolean, flashlightCharge?: number, aimAngle?: number, torchOn?: boolean, torchBurnRatio?: number } | null} [lightInfo=null]
 */
export function computeVisibilityLightParams(state, lightInfo = null) {
  const severity = getWeatherSeverityInfo(state);
  const fog = clamp(severity.fogDensity || 0, 0, 1);
  const rawRain = state && typeof state.rain === 'number' && Number.isFinite(state.rain) ? state.rain : 0;
  const rain = clamp(Math.max(rawRain, severity.isDownpour ? severity.downpourFactor : 0), 0, 1);
  const t = state && typeof state.visualTime === 'number' && Number.isFinite(state.visualTime)
    ? state.visualTime
    : 0;

  const info = lightInfo && typeof lightInfo === 'object' ? lightInfo : null;
  const charge = info && typeof info.flashlightCharge === 'number' && Number.isFinite(info.flashlightCharge)
    ? clamp(info.flashlightCharge, 0, 100)
    : 0;
  const flashlightActive = Boolean(info && info.flashlightOn && charge > 0);
  const aimAngle = info && typeof info.aimAngle === 'number' && Number.isFinite(info.aimAngle)
    ? info.aimAngle
    : 0;

  // Subtelne, deterministyczne migotanie poniżej 15% baterii (krótkie przygasania mocy)
  let flicker = 1.0;
  let isFlickering = false;
  if (flashlightActive && charge < FLASHLIGHT_FLICKER_THRESHOLD) {
    isFlickering = true;
    const lowNorm = clamp(1 - charge / FLASHLIGHT_FLICKER_THRESHOLD, 0, 1);
    const wave =
      Math.sin(t * 17.3) * 0.45 +
      Math.sin(t * 31.7 + 1.1) * 0.35 +
      Math.sin(t * 53.1 + 2.4) * 0.20;
    const dipThreshold = lerp(0.58, 0.22, lowNorm);
    if (wave > dipThreshold) {
      const dipStrength = clamp((wave - dipThreshold) / Math.max(0.001, 1 - dipThreshold), 0, 1);
      flicker = clamp(1.0 - dipStrength * lerp(0.38, 0.72, lowNorm), 0.25, 1.0);
    } else {
      flicker = 1.0 - lowNorm * 0.08 * (0.5 + 0.5 * Math.sin(t * 11.3));
    }
  }

  const baseRange =
    lerp(FLASHLIGHT_CLEAR_RANGE, FLASHLIGHT_FOG_RANGE, fog) *
    lerp(1, FLASHLIGHT_RAIN_RANGE_MUL, rain);
  const coneAngleDeg = lerp(FLASHLIGHT_CLEAR_ANGLE_DEG, FLASHLIGHT_FOG_ANGLE_DEG, fog);
  const coneAngleRad = (coneAngleDeg * Math.PI) / 180;
  const nearRadius = lerp(FLASHLIGHT_CLEAR_NEAR_RADIUS, FLASHLIGHT_FOG_NEAR_RADIUS, fog);
  const contrast = lerp(1, 0.55, fog) * lerp(1, 0.85, rain);
  const backscatterAlpha = (flashlightActive && fog > FLASHLIGHT_BACKSCATTER_FOG_MIN)
    ? clamp(fog * FLASHLIGHT_BACKSCATTER_ALPHA_SCALE * flicker, 0, 0.22)
    : 0;

  const torchActive = Boolean(info && info.torchOn);
  const torchBurnRatio = info && typeof info.torchBurnRatio === 'number' && Number.isFinite(info.torchBurnRatio)
    ? clamp(info.torchBurnRatio, 0, 1)
    : 1;
  const torchPulse = 1 + Math.sin(t * 9) * 0.045 + Math.sin(t * 15.7 + 0.8) * 0.02;
  const torchLowMul = torchBurnRatio < 0.15 ? lerp(0.75, 1.0, torchBurnRatio / 0.15) : 1.0;
  const torchRange =
    lerp(TORCH_CLEAR_RANGE, TORCH_FOG_RANGE, fog) *
    lerp(1, TORCH_RAIN_RANGE_MUL, rain) *
    torchPulse *
    torchLowMul;

  return {
    fog,
    rain,
    flashlight: {
      active: flashlightActive,
      charge,
      aimAngle,
      range: flashlightActive ? baseRange * lerp(0.72, 1.0, flicker) : 0,
      baseRange,
      coneAngleDeg,
      coneAngleRad,
      nearRadius,
      contrast,
      flicker,
      isFlickering,
      backscatterAlpha,
    },
    torch: {
      active: torchActive,
      burnRatio: torchBurnRatio,
      pulse: torchPulse,
      range: torchActive ? torchRange : 0,
    },
  };
}

function cutRadialHole(mctx, fx, fy, innerR, outerR, strength = 1.0) {
  if (outerR <= 0 || strength <= 0.001) return;
  if (typeof mctx.createRadialGradient === 'function') {
    const clearStop = clamp(innerR / Math.max(1, outerR), 0.05, 0.85);
    const midStop = lerp(clearStop, 1.0, 0.62);
    const grad = mctx.createRadialGradient(fx, fy, 0, fx, fy, outerR);
    grad.addColorStop(0.0, `rgba(0, 0, 0, ${strength.toFixed(3)})`);
    grad.addColorStop(clearStop * 0.72, `rgba(0, 0, 0, ${strength.toFixed(3)})`);
    grad.addColorStop(clearStop, `rgba(0, 0, 0, ${(strength * 0.88).toFixed(3)})`);
    grad.addColorStop(midStop, `rgba(0, 0, 0, ${(strength * 0.28).toFixed(3)})`);
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.000)');
    mctx.fillStyle = grad;
    mctx.beginPath();
    mctx.arc(fx, fy, outerR, 0, Math.PI * 2);
    mctx.fill();
  } else {
    mctx.fillStyle = `rgba(0, 0, 0, ${strength.toFixed(3)})`;
    mctx.fillRect(Math.floor(fx - outerR), Math.floor(fy - outerR), Math.ceil(outerR * 2), Math.ceil(outerR * 2));
  }
}

function cutFlashlightCone(mctx, fx, fy, fl) {
  if (!fl || !fl.active || fl.range <= 1) return;

  const power = clamp(0.95 * fl.contrast * fl.flicker, 0.15, 0.98);

  // 1. Bliska poświata wokół Ojca
  if (fl.nearRadius > 1) {
    cutRadialHole(mctx, fx, fy, fl.nearRadius * 0.42, fl.nearRadius, power * FLASHLIGHT_SELF_STRENGTH);
  }

  // 2. Płynny stożek światła (3 nakładające się warstwy: półcień + wiązka + rdzeń)
  const halfAngle = fl.coneAngleRad * 0.5;
  const layers = [
    { angleMul: 1.18, rangeMul: 1.00, alphaMul: 0.34 },
    { angleMul: 0.92, rangeMul: 0.97, alphaMul: 0.56 },
    { angleMul: 0.62, rangeMul: 0.92, alphaMul: 0.84 },
  ];

  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    const lr = fl.range * layer.rangeMul;
    const la = halfAngle * layer.angleMul;
    const alpha = clamp(power * layer.alphaMul, 0.05, 0.95);

    if (typeof mctx.createRadialGradient === 'function') {
      const grad = mctx.createRadialGradient(fx, fy, 4, fx, fy, lr);
      grad.addColorStop(0.0, `rgba(0, 0, 0, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(0, 0, 0, ${(alpha * 0.86).toFixed(3)})`);
      grad.addColorStop(0.78, `rgba(0, 0, 0, ${(alpha * 0.38).toFixed(3)})`);
      grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.000)');
      mctx.fillStyle = grad;
    } else {
      mctx.fillStyle = `rgba(0, 0, 0, ${alpha.toFixed(3)})`;
    }

    if (typeof mctx.beginPath === 'function' && typeof mctx.arc === 'function') {
      mctx.beginPath();
      mctx.moveTo(fx, fy);
      mctx.arc(fx, fy, lr, fl.aimAngle - la, fl.aimAngle + la);
      mctx.closePath();
      mctx.fill();
    } else {
      mctx.fillRect(Math.floor(fx - lr * 0.5), Math.floor(fy - lr * 0.5), Math.ceil(lr), Math.ceil(lr));
    }
  }
}

/** Światło nie przechodzi przez ściany: dalsze rysowanie zostaje w tym, co widać z miejsca, w którym stoi. */
function clipToLitArea(c, w, h, { area, origin, angle, zoom }) {
  const before = c.getTransform();
  c.translate(w / 2, h / 2);
  c.rotate(angle);
  c.scale(zoom, zoom);
  c.translate(-origin.x, -origin.y);
  c.beginPath();
  for (const p of area) c.lineTo(p.x, p.y);
  c.closePath();
  c.setTransform(before);
  c.clip();
}

/**
 * Mrok we wnętrzu: zasłania sam dom (pogodę wokół dalej widać), a odsłania go krąg rodziny, latarka i pochodnia.
 * `room`: { rect: {w, h} wyśrodkowany na ekranie, angle, zoom, dark, area: obszar światła (js/roomLight.js), origin: środek piętra, torches: płomienie na ścianach }.
 */
function renderRoomDarkness(ctx, w, h, fx, fy, room, darkness, outside, light) {
  const mask = getLightMaskBuffer(w, h);
  if (!mask) return;
  const mctx = mask.ctx;
  const { rect, zoom, angle } = room;
  mctx.save();
  mctx.globalCompositeOperation = 'source-over';
  mctx.clearRect(0, 0, w, h);
  mctx.fillStyle = `rgba(8, 10, 14, ${outside.toFixed(3)})`;
  mctx.fillRect(0, 0, w, h);
  mctx.translate(w / 2, h / 2);
  mctx.rotate(angle);
  // Razem z koroną północnej ściany i licem południowej, żeby w ciemnym domu nie świecił jasny pasek
  const body = [-rect.w / 2, -rect.h / 2 - rect.cap, rect.w, rect.h + rect.cap + rect.south];
  mctx.clearRect(...body);
  mctx.fillStyle = `rgba(8, 9, 12, ${darkness.toFixed(3)})`;
  mctx.fillRect(...body);
  mctx.globalCompositeOperation = 'destination-out';
  // Pochodnie na ścianach: każda oświetla swój pokój, kąty zostają ciemniejsze
  mctx.scale(zoom, zoom);
  mctx.translate(-room.origin.x, -room.origin.y);
  for (const { x, y, area } of room.torches) {
    mctx.save();
    mctx.beginPath();
    mctx.rect(area.x, area.y, area.w, area.h);
    mctx.clip();
    const reach = Math.hypot(area.w, area.h);
    cutRadialHole(mctx, x, y, reach * 0.4, reach * 1.1, 0.9);
    mctx.restore();
  }
  mctx.setTransform(1, 0, 0, 1, 0, 0);
  clipToLitArea(mctx, w, h, room);
  // Bez źródła światła nic nie widać; tylko scena postoju (przygaszona przez `dim`) pokazuje, kto co robi
  if (room.dim < 1) cutRadialHole(mctx, fx, fy, SCENE_CLEAR_RADIUS * zoom, SCENE_OUTER_RADIUS * zoom, SCENE_SELF_STRENGTH);
  const { torch, flashlight } = light;
  if (torch.active) cutRadialHole(mctx, fx, fy, torch.range * zoom * 0.42, torch.range * zoom, 0.95);
  if (flashlight.active) {
    cutFlashlightCone(mctx, fx, fy, { ...flashlight, range: flashlight.range * zoom, nearRadius: flashlight.nearRadius * zoom });
  }
  mctx.restore();
  ctx.drawImage(mask.canvas, 0, 0);
}

// Deterministyczne tabele ziaren dla chmur i cząsteczek (zero alokacji w pętli)
const CLOUD_BLOBS = (() => {
  const rng = mulberry32(hash32(0x10203040));
  const list = [];
  for (let i = 0; i < CLOUD_BLOB_COUNT; i++) {
    list.push({
      ox: rng() * 1400,
      oy: rng() * 900,
      scaleX: 1.8 + rng() * 2.1,
      scaleY: 1.2 + rng() * 1.4,
      speedMul: 0.75 + rng() * 0.55,
    });
  }
  return list;
})();

const PARTICLE_SEEDS = (() => {
  const rng = mulberry32(hash32(0x50607080));
  const list = [];
  const count = Math.max(MAX_RAIN_DROPS, MAX_SNOW_FLAKES, MAX_WIND_PARTICLES);
  for (let i = 0; i < count; i++) {
    list.push({
      x: rng(),
      y: rng(),
      speed: 0.7 + rng() * 0.6,
      phase: rng() * Math.PI * 2,
      size: rng() > 0.68 ? 2 : 1,
      len: 3 + Math.floor(rng() * 4),
      tone: Math.floor(rng() * 3),
    });
  }
  return list;
})();

const SPLASH_SEEDS = (() => {
  const rng = mulberry32(hash32(0x60708090));
  const list = [];
  for (let i = 0; i < MAX_RAIN_SPLASHES; i++) {
    list.push({
      x: rng(),
      y: rng(),
      period: 0.28 + rng() * 0.22,
      offset: rng(),
    });
  }
  return list;
})();

function posMod(v, m) {
  return ((v % m) + m) % m;
}

/**
 * Rysuje przesuwające się po ziemi miękkie cienie chmur.
 * Wywoływane w warstwie terenu (pod dachami/postaciami lub nad ziemią).
 */
export function renderWeatherGroundEffects(ctx, state, camX, camY, viewW, viewH) {
  if (!ctx || !state) return;

  const w = viewW || 960;
  const h = viewH || 540;
  const t = state.visualTime || 0;
  const wind = getWeatherWindVector(state);

  // Prędkość i gęstość cieni rosną w FRONT_APPROACH i FRONT_ACTIVE
  let cloudAlpha = 0.04;
  let driftMul = 0.45;

  if (state.phase === 'WINDOW') {
    if (state.type === 'heat') cloudAlpha = 0.025;
    else if (state.type === 'fog') cloudAlpha = 0.06;
    else if (state.type === 'silence') cloudAlpha = 0.055;
    else cloudAlpha = 0.04;
    driftMul = 0.40;
  } else if (state.phase === 'FRONT_APPROACH') {
    const p = clamp(state.approachProgress || 0, 0, 1);
    cloudAlpha = lerp(0.045, 0.15, p);
    driftMul = lerp(0.50, 1.35, p);
  } else if (state.phase === 'FRONT_ACTIVE') {
    cloudAlpha = lerp(0.14, 0.22, clamp(state.intensity || 0.5, 0, 1));
    driftMul = 1.45;
  } else {
    // FRONT_DECAY
    const p = clamp(state.approachProgress || 0, 0, 1);
    cloudAlpha = lerp(0.045, 0.14, p);
    driftMul = lerp(0.50, 1.15, p);
  }

  const sprite = getCloudSprite();
  const wrapW = w + 460;
  const wrapH = h + 380;

  ctx.save();
  ctx.globalAlpha = cloudAlpha;

  for (let i = 0; i < CLOUD_BLOBS.length; i++) {
    const b = CLOUD_BLOBS[i];
    const bw = Math.round(CLOUD_SPRITE_SIZE * b.scaleX);
    const bh = Math.round(CLOUD_SPRITE_SIZE * b.scaleY);

    const worldX = b.ox + wind.vx * t * driftMul * b.speedMul;
    const worldY = b.oy + wind.vy * t * driftMul * b.speedMul;
    const sx = Math.round(posMod(worldX - (camX || 0), wrapW) - 230);
    const sy = Math.round(posMod(worldY - (camY || 0), wrapH) - 190);

    if (sprite && typeof ctx.drawImage === 'function') {
      ctx.drawImage(sprite, sx, sy, bw, bh);
    } else {
      // Bezpieczny fallback dla mock canvasów w środowisku bez DOM
      ctx.fillStyle = '#0e1218';
      ctx.fillRect(sx + 24, sy + 20, Math.max(16, bw - 48), Math.max(12, bh - 40));
    }
  }

  ctx.restore();
}

function getWeatherTintSpec(state) {
  // Zgaszone, filmowe odcienie zgodne ze STYLE_GUIDE.md
  const TINTS = {
    clear:     { r: 245, g: 242, b: 235, a: 0.00 },
    heat:      { r: 222, g: 196, b: 152, a: 0.16 },
    fog:       { r: 192, g: 198, b: 202, a: 0.14 },
    silence:   { r: 176, g: 184, b: 190, a: 0.12 },
    rain:      { r: 152, g: 174, b: 198, a: 0.24 },
    storm:     { r: 118, g: 138, b: 168, a: 0.34 },
    snow:      { r: 178, g: 198, b: 220, a: 0.24 },
    windstorm: { r: 198, g: 174, b: 130, a: 0.26 },
    flood:     { r: 146, g: 168, b: 190, a: 0.20 },
  };

  const base = TINTS[state.type] || TINTS.clear;

  if (state.phase === 'FRONT_APPROACH' && state.nextFront) {
    const target = TINTS[state.nextFront.type] || TINTS.rain;
    const p = clamp(state.approachProgress || 0, 0, 1);
    const blend = p * 0.65;
    return {
      r: Math.round(lerp(base.r, target.r, blend)),
      g: Math.round(lerp(base.g, target.g, blend)),
      b: Math.round(lerp(base.b, target.b, blend)),
      a: lerp(base.a, target.a, blend),
    };
  }

  if (state.phase === 'FRONT_DECAY') {
    const p = clamp(state.approachProgress || 0, 0, 1);
    return {
      r: base.r,
      g: base.g,
      b: base.b,
      a: base.a * lerp(0.35, 0.90, p),
    };
  }

  return base;
}

function renderDepartingBirds(ctx, state, viewW, viewH) {
  // Odlot ptaków w końcówce FRONT_APPROACH (ok. 2–1 h przed frontem)
  const p = state.approachProgress || 0;
  if (state.phase !== 'FRONT_APPROACH' || p < 0.52 || p > 0.94) return;

  const localP = (p - 0.52) / 0.42; // 0..1
  const rng = mulberry32(hash32(state.weatherSeed ^ (state.frontIndex * 3571) ^ 0x42495244));
  const birdCount = 5 + Math.floor(rng() * (MAX_BIRDS - 4));

  const dir = (state.nextFront ? state.nextFront.windDir : state.wind.dir) + 0.25;
  const vx = Math.cos(dir);
  const vy = Math.sin(dir);
  const travel = localP * (viewW + 180) - 90;
  const baseX = vx >= 0 ? -40 : viewW + 40;
  const baseY = viewH * (0.22 + rng() * 0.48);

  ctx.save();
  ctx.fillStyle = '#242322';
  ctx.globalAlpha = 0.72 * Math.sin(localP * Math.PI);

  for (let i = 0; i < birdCount; i++) {
    const ox = (rng() - 0.5) * 90;
    const oy = (rng() - 0.5) * 56;
    const flap = Math.sin((state.visualTime || 0) * 9 + i * 1.3) > 0 ? 0 : 1;
    const bx = Math.round(baseX + vx * travel + ox);
    const by = Math.round(baseY + vy * travel * 0.55 + oy);
    if (bx < -8 || bx > viewW + 8 || by < -8 || by > viewH + 8) continue;

    // Drobna pikselowa sylwetka ptaka (3×2 px)
    ctx.fillRect(bx, by + flap, 1, 1);
    ctx.fillRect(bx + 1, by + 1 - flap, 1, 1);
    ctx.fillRect(bx + 2, by + flap, 1, 1);
  }

  ctx.restore();
}

/** Opady, płatki i niesiony wiatrem kurz na całym kadrze. */
/** Ile kropel, jakich i jak szybkich przy tej pogodzie; `null`, gdy nie pada. */
function getRainSpec(state, severity, wind) {
  if (severity.isDownpour) {
    const df = severity.downpourFactor;
    return {
      count: Math.min(MAX_RAIN_DROPS, Math.max(180, Math.round(180 + df * 60))),
      slopeX: clamp(wind.vx * 0.09, -7, 7),
      fallSpeed: 420 + df * 160,
      drift: wind.vx * 2.4,
      getLength: (p) => p.len + 4,
      color: state.type === 'storm' ? '#a6bad0' : '#b7cadc',
      alpha: clamp(0.50 + df * 0.28, 0.48, 0.78)
    };
  }
  if (severity.isDrizzle) {
    // Drobne, rzadkie, wolniejsze krople zwiastujące możliwą ulewę
    const power = clamp(Math.max(state.rain || 0, 0.08) / 0.28, 0.15, 1.0);
    return {
      count: Math.max(14, Math.min(44, Math.round(14 + power * 28))),
      slopeX: clamp(wind.vx * 0.04, -2.5, 2.5),
      fallSpeed: 175 + power * 45,
      drift: wind.vx * 1.2,
      getLength: (p) => (p.size === 2 ? 3 : 2),
      color: '#c4d1dc',
      alpha: clamp(0.22 + power * 0.16, 0.20, 0.38)
    };
  }
  if (!(state.rain > 0.02)) return null;
  return {
    count: Math.min(140, Math.max(24, Math.round(state.rain * 140))),
    slopeX: clamp(wind.vx * 0.06, -4, 4),
    fallSpeed: 240 + state.rain * 140,
    drift: wind.vx * 1.8,
    getLength: (p) => p.len,
    color: state.type === 'storm' ? '#aebfd2' : '#bccad6',
    alpha: clamp(0.28 + state.rain * 0.36, 0.24, 0.66)
  };
}

function getDrop(rain, i, t, w, h) {
  const p = PARTICLE_SEEDS[i];
  return {
    x: Math.round(posMod(p.x * w + rain.drift * t * p.speed, w)),
    y: Math.round(posMod(p.y * h + rain.fallSpeed * t * p.speed, h)),
    steps: rain.getLength(p)
  };
}

function drawDrop(ctx, rain, { x, y, steps }) {
  for (let s = 0; s < steps; s++) ctx.fillRect(Math.round(x + (rain.slopeX * s) / steps), y + s, 1, 1);
}

/** Krople, które w ciemności przelatują przez światło latarki, pochodni albo lampy, na moment się zapalają. */
function renderLitDrops(ctx, state, severity, w, h, fx, fy, { flashlight, torch }, lamps) {
  const darkness = Math.max(severity.nightFactor, severity.downpourFactor * 0.5);
  const rain = darkness > 0.1 ? getRainSpec(state, severity, getWeatherWindVector(state)) : null;
  if (!rain || (!flashlight.active && !torch.active && !lamps.length)) return;
  const sources = lamps.map(({ x, y, r }) => ({ x, y, r, power: 0.7, color: '#ffcf94' }));
  if (torch.active) sources.push({ x: fx, y: fy, r: torch.range, power: 0.85, color: '#ffcf94' });
  if (flashlight.active) sources.push({ x: fx, y: fy, r: flashlight.range, power: 1.1 * flashlight.flicker, color: '#f2f0e2', cone: flashlight });
  ctx.save();
  for (const { x, y, r, power, color, cone } of sources) {
    // Własne krople wokół światła: w nim widać także te, które w mroku giną
    const count = Math.min(PARTICLE_SEEDS.length, Math.round(rain.count * (r / 190) * 0.75));
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const drop = getDrop(rain, i, state.visualTime || 0, r * 2, r * 2);
      drop.x += Math.round(x - r);
      drop.y += Math.round(y - r);
      const turn = cone ? Math.atan2(drop.y - y, drop.x - x) - cone.aimAngle : 0;
      const off = cone ? Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) / (cone.coneAngleRad * 0.5) : 0;
      if (off >= 1) continue;
      const alpha = (1 - Math.hypot(drop.x - x, drop.y - y) / r) * (1 - off * 0.5) * power * darkness;
      if (alpha < 0.06) continue;
      ctx.globalAlpha = Math.min(0.85, alpha);
      drawDrop(ctx, rain, drop);
    }
  }
  ctx.restore();
}

function renderPrecipitation(ctx, state, w, h) {
  const t = state.visualTime || 0;
  const wind = getWeatherWindVector(state);
  const severity = getWeatherSeverityInfo(state);

  // 2. Deszcz: lekki deszczyk, zwykły deszcz albo MEGA ULEWA
  const rain = getRainSpec(state, severity, wind);
  if (rain) {
    ctx.save();
    ctx.fillStyle = rain.color;
    ctx.globalAlpha = rain.alpha;
    for (let i = 0; i < rain.count; i++) drawDrop(ctx, rain, getDrop(rain, i, t, w, h));
    ctx.restore();
  }
  if (severity.isDownpour) {
    // Drobne pikselowe rozpryski na ziemi podczas ulewy
    const df = severity.downpourFactor;
    const splashCount = Math.min(MAX_RAIN_SPLASHES, Math.max(28, Math.round(32 + df * 36)));
    ctx.save();
    ctx.fillStyle = '#cad8e6';
    for (let i = 0; i < splashCount; i++) {
      const sp = SPLASH_SEEDS[i];
      const cycle = (t / sp.period + sp.offset) % 1;
      if (cycle > 0.52) continue;
      const sx = Math.round(posMod(sp.x * w + Math.floor(t / sp.period + sp.offset) * 37, w));
      const sy = Math.round(posMod(sp.y * h + Math.floor(t / sp.period + sp.offset) * 53, h));
      ctx.globalAlpha = (1 - cycle / 0.52) * (0.28 + df * 0.20);
      if (cycle < 0.22) {
        ctx.fillRect(sx, sy, 1, 1);
      } else {
        ctx.fillRect(sx - 1, sy, 1, 1);
        ctx.fillRect(sx + 1, sy, 1, 1);
      }
    }
    ctx.restore();
  }

  // 4. Śnieg (snow) — lekkie płatki 1×1 i 2×2 z kołysaniem
  if (state.snow > 0.02) {
    const flakeCount = Math.min(MAX_SNOW_FLAKES, Math.max(14, Math.round(state.snow * MAX_SNOW_FLAKES)));
    const fallSpeed = 34 + state.snow * 26;

    ctx.save();
    ctx.fillStyle = '#dde6ee';
    ctx.globalAlpha = clamp(0.45 + state.snow * 0.40, 0.38, 0.85);

    for (let i = 0; i < flakeCount; i++) {
      const p = PARTICLE_SEEDS[i];
      const sway = Math.sin(t * 2.1 + p.phase) * 9;
      const px = Math.round(posMod(p.x * w + wind.vx * t * 0.85 * p.speed + sway, w));
      const py = Math.round(posMod(p.y * h + fallSpeed * t * p.speed, h));
      ctx.fillRect(px, py, p.size, p.size);
    }
    ctx.restore();
  }

  // 5. Podmuchy liści i kurzu (windstorm lub narastający wiatr w FRONT_APPROACH)
  const windStrength =
    state.type === 'windstorm'
      ? clamp(0.45 + (state.intensity || 0.5) * 0.55, 0.35, 1)
      : (state.phase === 'FRONT_APPROACH' && state.approachProgress > 0.32)
        ? (state.approachProgress - 0.32) * 0.65
        : 0;

  if (windStrength > 0.05) {
    const count = Math.min(MAX_WIND_PARTICLES, Math.max(10, Math.round(windStrength * MAX_WIND_PARTICLES)));
    const colors = ['#8c7a5b', '#75684e', '#a39270'];
    const speedMul = state.type === 'windstorm' ? 3.2 : 1.8;

    ctx.save();
    ctx.globalAlpha = clamp(0.32 + windStrength * 0.42, 0.25, 0.78);

    for (let i = 0; i < count; i++) {
      const p = PARTICLE_SEEDS[i];
      const flutter = Math.sin(t * 5.2 + p.phase) * 5;
      const px = Math.round(posMod(p.x * w + wind.vx * t * speedMul * p.speed, w));
      const py = Math.round(posMod(p.y * h + wind.vy * t * speedMul * p.speed + flutter, h));
      ctx.fillStyle = colors[p.tone];
      ctx.fillRect(px, py, p.size + 1, 1);
    }
    ctx.restore();
  }
}

/**
 * Pogoda i pora dnia na przyciemnionym otoczeniu domu. Rysowana przed wnętrzem, więc pod dachem zostaje sucho.
 */
export function renderWeatherOutside(ctx, state, w, h) {
  if (!ctx || !state) return;
  const severity = getWeatherSeverityInfo(state);
  const wash = (rgb, alpha) => {
    if (alpha <= 0.005) return;
    ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  };
  ctx.save();
  wash('9, 13, 28', 0.55 * severity.nightFactor);
  wash('38, 52, 72', 0.30 * severity.downpourFactor);
  wash('158, 166, 160', 0.32 * severity.fogDensity);
  ctx.restore();
  renderPrecipitation(ctx, state, w, h);
  ctx.save();
  wash('200, 218, 240', 0.30 * clamp(state.lightningFlash || 0, 0, 1));
  ctx.restore();
}

/**
 * Rysuje warstwę atmosfery pogody (opady, wiatr, mgła, zasłona ulewy z kręgiem
 * widoczności wokół rodziny, błyski, tint palety).
 * We wnętrzu (`isInterior = true`) jest sucho i czytelnie — pomija opady/cząsteczki
 * oraz krąg ciemności na podłodze, stosując wyłącznie subtelny tint nastroju.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state
 * @param {number} viewW
 * @param {number} viewH
 * @param {boolean} [isInterior=false]
 * @param {{ x: number, y: number } | null} [focusPos=null] pozycja rodziny w px bufora 960×540
 * @param {{ flashlightOn?: boolean, flashlightCharge?: number, aimAngle?: number, torchOn?: boolean, torchBurnRatio?: number } | null} [lightInfo=null]
 */
export function renderWeatherAtmosphere(ctx, state, viewW, viewH, isInterior = false, focusPos = null, lightInfo = null) {
  if (!ctx || !state) return;

  const w = viewW || 960;
  const h = viewH || 540;
  const t = state.visualTime || 0;
  const wind = getWeatherWindVector(state);
  const severity = getWeatherSeverityInfo(state);
  const room = isInterior && lightInfo ? lightInfo.room : null;
  // Pod dachem mgła i deszcz nie skracają światła
  const light = computeVisibilityLightParams(room ? { visualTime: t } : state, lightInfo);
  const fx = (focusPos && Number.isFinite(focusPos.x)) ? focusPos.x : w * 0.5;
  const fy = (focusPos && Number.isFinite(focusPos.y)) ? focusPos.y : h * 0.5;

  if (!isInterior) {
    // 1. Odlot ptaków jako diegetyczny sygnał przed frontem
    renderDepartingBirds(ctx, state, w, h);

    renderPrecipitation(ctx, state, w, h);
  }

  // 6. Subtelny tint palety światła (we wnętrzu mocno złagodzony)
  const tint = getWeatherTintSpec(state);
  const tintAlpha = room && room.lit ? 0 : isInterior ? tint.a * 0.36 : tint.a;
  if (tintAlpha > 0.005) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgba(${tint.r}, ${tint.g}, ${tint.b}, ${tintAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 7–9. Warstwy widoczności: mgła, MEGA ulewa, ciemność nocy + wycinanie Latarki i Pochodni
  const fogDensity = severity.fogDensity;
  const hasFog = fogDensity > 0.005;
  const hasDownpour = !isInterior && severity.downpourFactor > 0;
  const hasNight = severity.nightFactor > 0.005;

  const dNorm = hasFog
    ? clamp((fogDensity - FOG_RISE_START_DENSITY) / (1 - FOG_RISE_START_DENSITY), 0, 1)
    : 0;
  const fogOuterAlpha = !hasFog
    ? 0
    : fogDensity < FOG_RISE_START_DENSITY
      ? lerp(0, FOG_LIGHT_ALPHA, fogDensity / FOG_RISE_START_DENSITY)
      : lerp(FOG_LIGHT_ALPHA, FOG_MILK_ALPHA, dNorm);
  const fogR0 = lerp(FOG_LIGHT_INNER_RADIUS, FOG_MILK_INNER_RADIUS, dNorm);
  const fogR1 = lerp(FOG_LIGHT_OUTER_RADIUS, FOG_MILK_OUTER_RADIUS, dNorm);
  const fogCr = Math.round(lerp(155, 164, dNorm));
  const fogCg = Math.round(lerp(162, 170, dNorm));
  const fogCb = Math.round(lerp(154, 164, dNorm));

  if (!isInterior && (hasFog || hasDownpour || hasNight)) {
    const maskBuffer = getLightMaskBuffer(w, h);
    const canDrawMask = Boolean(maskBuffer && typeof ctx.drawImage === 'function');

    if (canDrawMask) {
      const mctx = maskBuffer.ctx;
      mctx.save();
      mctx.globalCompositeOperation = 'source-over';
      mctx.clearRect(0, 0, w, h);

      // Wypełnienie aktywnych warstw zasłony (mgła -> ulewa -> noc)
      if (hasFog) {
        mctx.fillStyle = `rgba(${fogCr}, ${fogCg}, ${fogCb}, ${fogOuterAlpha.toFixed(3)})`;
        mctx.fillRect(0, 0, w, h);
      }
      if (hasDownpour) {
        const darkAlpha = lerp(DOWNPOUR_MIN_ALPHA, DOWNPOUR_MAX_ALPHA, severity.downpourFactor);
        mctx.fillStyle = `rgba(9, 14, 24, ${darkAlpha.toFixed(3)})`;
        mctx.fillRect(0, 0, w, h);
      }
      if (hasNight) {
        const nightAlpha = NIGHT_MAX_ALPHA * severity.nightFactor;
        mctx.fillStyle = `rgba(8, 10, 14, ${nightAlpha.toFixed(3)})`;
        mctx.fillRect(0, 0, w, h);
      }

      // Wycinanie światła przez destination-out
      mctx.globalCompositeOperation = 'destination-out';

      // Błyskawica na moment odsłania cały teren
      const flash = clamp(state.lightningFlash || 0, 0, 1);
      if (flash > 0.01) {
        mctx.fillStyle = `rgba(0, 0, 0, ${(LIGHTNING_REVEAL * flash).toFixed(3)})`;
        mctx.fillRect(0, 0, w, h);
      }

      // 1) Bazowy mały krąg widoczności pod nosem rodziny
      let baseInner = Infinity;
      let baseOuter = Infinity;
      if (hasFog) {
        baseInner = Math.min(baseInner, fogR0);
        baseOuter = Math.min(baseOuter, fogR1);
      }
      if (hasDownpour) {
        baseInner = Math.min(baseInner, DOWNPOUR_CLEAR_RADIUS);
        baseOuter = Math.min(baseOuter, DOWNPOUR_OUTER_RADIUS);
      }
      if (hasNight) {
        baseInner = Math.min(baseInner, NIGHT_CLEAR_RADIUS);
        baseOuter = Math.min(baseOuter, NIGHT_OUTER_RADIUS);
      }
      // Dzienną mgłę widać na kilka kroków. W ulewie i w nocy nic nie świeci samo z siebie, poza sceną postoju.
      const selfStrength = lightInfo && lightInfo.isScene
        ? SCENE_SELF_STRENGTH
        : clamp(1 - severity.nightFactor * 2, 0, 1) * (1 - clamp(severity.downpourFactor, 0, 1));
      if (lightInfo && lightInfo.isScene) cutRadialHole(mctx, fx, fy, SCENE_CLEAR_RADIUS, SCENE_OUTER_RADIUS, selfStrength);
      else if (Number.isFinite(baseInner) && Number.isFinite(baseOuter)) cutRadialHole(mctx, fx, fy, baseInner, baseOuter, selfStrength);

      // 2) Ciepły krąg Pochodni (360°, 100 px noc / 55 px mgła / 70 px ulewa + pulsowanie)
      if (light.torch.active && light.torch.range > 1) {
        const torchCutStrength = clamp(lerp(0.95, 0.72, light.fog), 0.65, 0.96);
        cutRadialHole(mctx, fx, fy, light.torch.range * 0.42, light.torch.range, torchCutStrength);
      }

      // 3) Stożek Latarki Ojca (48°..74°, zasięg 190..82 px, rozproszenie w mgle, migotanie < 15%)
      if (light.flashlight.active) {
        cutFlashlightCone(mctx, fx, fy, light.flashlight);
      }

      // 4) Domy z prądem widać z daleka
      const lamps = (lightInfo && lightInfo.lamps) || [];
      for (const lamp of lamps) cutRadialHole(mctx, lamp.x, lamp.y, lamp.r * 0.4, lamp.r, 0.85);

      mctx.restore();

      // Przeniesienie gotowej maski na główny bufor
      ctx.save();
      ctx.drawImage(maskBuffer.canvas, 0, 0);
      ctx.restore();
      const darkness = Math.max(severity.nightFactor, severity.downpourFactor);
      for (const lamp of (lightInfo && lightInfo.lamps) || []) {
        const glow = ctx.createRadialGradient(lamp.x, lamp.y, 2, lamp.x, lamp.y, lamp.r);
        glow.addColorStop(0, `rgba(255, 200, 110, ${(0.34 * darkness).toFixed(3)})`);
        glow.addColorStop(1, 'rgba(255, 180, 90, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(lamp.x - lamp.r, lamp.y - lamp.r, lamp.r * 2, lamp.r * 2);
      }
    } else {
      // Bezpieczny fallback bez DOM / OffscreenCanvas (np. czyste testy w Node.js)
      if (hasFog) {
        ctx.save();
        if (typeof ctx.createRadialGradient === 'function') {
          const clearStop = clamp(fogR0 / fogR1, 0.05, 0.85);
          const midStop = lerp(clearStop, 1.0, 0.72);
          const fogVeil = ctx.createRadialGradient(fx, fy, 0, fx, fy, fogR1);
          fogVeil.addColorStop(0.0, `rgba(${fogCr}, ${fogCg}, ${fogCb}, 0.000)`);
          fogVeil.addColorStop(clearStop * 0.75, `rgba(${fogCr}, ${fogCg}, ${fogCb}, 0.000)`);
          fogVeil.addColorStop(clearStop, `rgba(${fogCr}, ${fogCg}, ${fogCb}, ${(fogOuterAlpha * 0.08).toFixed(3)})`);
          fogVeil.addColorStop((clearStop + midStop) * 0.5, `rgba(${fogCr}, ${fogCg}, ${fogCb}, ${(fogOuterAlpha * 0.50).toFixed(3)})`);
          fogVeil.addColorStop(midStop, `rgba(${fogCr}, ${fogCg}, ${fogCb}, ${(fogOuterAlpha * 0.82).toFixed(3)})`);
          fogVeil.addColorStop(1.0, `rgba(${fogCr}, ${fogCg}, ${fogCb}, ${fogOuterAlpha.toFixed(3)})`);
          ctx.fillStyle = fogVeil;
          ctx.fillRect(0, 0, w, h);
        } else {
          ctx.fillStyle = `rgba(${fogCr}, ${fogCg}, ${fogCb}, ${fogOuterAlpha.toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.restore();
      }
      if (hasDownpour) {
        const darkAlpha = lerp(DOWNPOUR_MIN_ALPHA, DOWNPOUR_MAX_ALPHA, severity.downpourFactor);
        ctx.save();
        if (typeof ctx.createRadialGradient === 'function') {
          const clearStop = DOWNPOUR_CLEAR_RADIUS / DOWNPOUR_OUTER_RADIUS;
          const veil = ctx.createRadialGradient(fx, fy, 0, fx, fy, DOWNPOUR_OUTER_RADIUS);
          veil.addColorStop(0.0, 'rgba(9, 14, 24, 0.000)');
          veil.addColorStop(clearStop * 0.72, 'rgba(9, 14, 24, 0.000)');
          veil.addColorStop(clearStop, `rgba(9, 14, 24, ${(darkAlpha * 0.12).toFixed(3)})`);
          veil.addColorStop(0.78, `rgba(9, 14, 24, ${(darkAlpha * 0.74).toFixed(3)})`);
          veil.addColorStop(1.0, `rgba(9, 14, 24, ${darkAlpha.toFixed(3)})`);
          ctx.fillStyle = veil;
          ctx.fillRect(0, 0, w, h);
        } else {
          ctx.fillStyle = `rgba(9, 14, 24, ${(darkAlpha * 0.85).toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.restore();
      }
      if (hasNight) {
        const nightAlpha = NIGHT_MAX_ALPHA * severity.nightFactor;
        ctx.save();
        if (typeof ctx.createRadialGradient === 'function') {
          const clearStop = NIGHT_CLEAR_RADIUS / NIGHT_OUTER_RADIUS;
          const nightVeil = ctx.createRadialGradient(fx, fy, 0, fx, fy, NIGHT_OUTER_RADIUS);
          nightVeil.addColorStop(0.0, 'rgba(8, 10, 14, 0.000)');
          nightVeil.addColorStop(clearStop * 0.70, 'rgba(8, 10, 14, 0.000)');
          nightVeil.addColorStop(clearStop, `rgba(8, 10, 14, ${(nightAlpha * 0.12).toFixed(3)})`);
          nightVeil.addColorStop(0.76, `rgba(8, 10, 14, ${(nightAlpha * 0.72).toFixed(3)})`);
          nightVeil.addColorStop(1.0, `rgba(8, 10, 14, ${nightAlpha.toFixed(3)})`);
          ctx.fillStyle = nightVeil;
          ctx.fillRect(0, 0, w, h);
        } else {
          ctx.fillStyle = `rgba(8, 10, 14, ${nightAlpha.toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.restore();
      }
    }

  } else if (isInterior) {
    // Mgła zostaje na dworze; w pokoju tylko zabiera światło (`getRoomGloom`)
    if (!room && hasFog && typeof ctx.createRadialGradient === 'function') {
      const interiorOuterAlpha = fogOuterAlpha * FOG_INTERIOR_ALPHA_SCALE;
      ctx.save();
      const interiorFog = ctx.createRadialGradient(
        fx, fy, FOG_INTERIOR_INNER_RADIUS,
        fx, fy, FOG_INTERIOR_OUTER_RADIUS
      );
      interiorFog.addColorStop(0.0, `rgba(${fogCr}, ${fogCg}, ${fogCb}, 0.000)`);
      interiorFog.addColorStop(0.45, `rgba(${fogCr}, ${fogCg}, ${fogCb}, ${(interiorOuterAlpha * 0.45).toFixed(3)})`);
      interiorFog.addColorStop(1.0, `rgba(${fogCr}, ${fogCg}, ${fogCb}, ${interiorOuterAlpha.toFixed(3)})`);
      ctx.fillStyle = interiorFog;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    if (room) {
      // Nocą ciemno jest i w domu, i za ścianami; błyskawica wpada przez okna tylko trochę
      const flash = clamp(state.lightningFlash || 0, 0, 1);
      const darkness = (room.lit ? 0 : Math.max(1 - (1 - room.dark) * (1 - getRoomGloom(state)), ROOM_NIGHT_ALPHA * severity.nightFactor) * room.dim * (room.torches.length ? TORCHLIT_SHADE : 1)) * (1 - 0.3 * flash);
      const outside = NIGHT_MAX_ALPHA * severity.nightFactor * room.dim * (1 - LIGHTNING_REVEAL * flash);
      if (darkness > 0.02 || outside > 0.02) renderRoomDarkness(ctx, w, h, fx, fy, room, darkness, outside, light);
    } else if (hasNight) {
      ctx.save();
      ctx.fillStyle = `rgba(8, 10, 14, ${(0.22 * severity.nightFactor).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  // 9b. Efekty świetlne nad maską (subtelny klimat pochodni i rozproszenia backscatter w mgle)
  if (light.torch.active && light.torch.range > 1) {
    const glowR = light.torch.range * 0.92 * (room ? room.zoom : 1);
    const glowAlpha = clamp(TORCH_WARM_GLOW_ALPHA * (0.94 + (light.torch.pulse - 1) * 1.1), 0.09, 0.16);
    ctx.save();
    if (room) clipToLitArea(ctx, w, h, room);
    if (typeof ctx.createRadialGradient === 'function') {
      const torchGlow = ctx.createRadialGradient(fx, fy, 2, fx, fy, glowR);
      torchGlow.addColorStop(0.0, `rgba(255, 190, 105, ${glowAlpha.toFixed(3)})`);
      torchGlow.addColorStop(0.48, `rgba(255, 178, 92, ${(glowAlpha * 0.48).toFixed(3)})`);
      torchGlow.addColorStop(1.0, 'rgba(255, 170, 82, 0.000)');
      ctx.fillStyle = torchGlow;
      ctx.fillRect(
        Math.floor(fx - glowR),
        Math.floor(fy - glowR),
        Math.ceil(glowR * 2),
        Math.ceil(glowR * 2)
      );
    } else {
      ctx.fillStyle = `rgba(255, 190, 105, ${(glowAlpha * 0.5).toFixed(3)})`;
      ctx.fillRect(
        Math.floor(fx - glowR * 0.5),
        Math.floor(fy - glowR * 0.5),
        Math.ceil(glowR),
        Math.ceil(glowR)
      );
    }
    ctx.restore();
  }

  if (!isInterior && light.flashlight.active && light.flashlight.backscatterAlpha > 0.002) {
    const bsAlpha = light.flashlight.backscatterAlpha;
    const bsRange = Math.max(light.flashlight.nearRadius, light.flashlight.range * 0.92);
    const halfAngle = light.flashlight.coneAngleRad * 0.54;
    ctx.save();
    if (typeof ctx.createRadialGradient === 'function') {
      const bsGrad = ctx.createRadialGradient(fx, fy, 4, fx, fy, bsRange);
      bsGrad.addColorStop(0.0, `rgba(216, 224, 228, ${(bsAlpha * 0.95).toFixed(3)})`);
      bsGrad.addColorStop(0.45, `rgba(212, 220, 224, ${(bsAlpha * 0.62).toFixed(3)})`);
      bsGrad.addColorStop(0.82, `rgba(206, 214, 218, ${(bsAlpha * 0.22).toFixed(3)})`);
      bsGrad.addColorStop(1.0, 'rgba(206, 214, 218, 0.000)');
      ctx.fillStyle = bsGrad;
    } else {
      ctx.fillStyle = `rgba(214, 222, 226, ${(bsAlpha * 0.6).toFixed(3)})`;
    }
    if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function') {
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.arc(fx, fy, bsRange, light.flashlight.aimAngle - halfAngle, light.flashlight.aimAngle + halfAngle);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(
        Math.floor(fx - bsRange * 0.5),
        Math.floor(fy - bsRange * 0.5),
        Math.ceil(bsRange),
        Math.ceil(bsRange)
      );
    }
    ctx.restore();
  }

  if (!isInterior) renderLitDrops(ctx, state, severity, w, h, fx, fy, light, (lightInfo && lightInfo.lamps) || []);

  // 10. Sporadyczny daleki błysk podczas burzy (nad warstwą nocy, aby rozświetlał mrok)
  if (state.lightningFlash > 0.01) {
    const flashAlpha = (isInterior ? 0.06 : 0.16) * clamp(state.lightningFlash, 0, 1);
    ctx.save();
    ctx.fillStyle = `rgba(224, 236, 250, ${flashAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/** Gwiazdka 3×3 px z krótkim mignięciem; `base` to jasność między mignięciami. */
function drawGlint(ctx, x, y, seed, t, base) {
  const cycle = posMod(t * 0.58 + (seed % 997) / 997, 1);
  const flash = cycle < 0.24 ? Math.sin((cycle / 0.24) * Math.PI) : 0;
  const alpha = base + flash * 0.78;
  if (alpha < 0.02) return;
  ctx.fillStyle = '#e6d8a8';
  ctx.globalAlpha = alpha;
  ctx.fillRect(x, y, 1, 1);
  if (flash > 0.12) {
    ctx.fillRect(x - 1, y, 3, 1);
    ctx.fillRect(x, y - 1, 1, 3);
  }
  if (flash > 0.52) {
    ctx.fillStyle = '#fff5d6';
    ctx.globalAlpha = Math.min(1, alpha + 0.12);
    ctx.fillRect(x, y, 1, 1);
  }
}

/**
 * Rysuje subtelne, pulsujące pikselowe znaczniki zmysłowe (dźwięk / błysk) na krawędzi
 * kręgu widoczności w gęstej mgle, ulewie lub nocy, pomagając orientować się w terenie.
 * 100% deterministyczne (zero Math.random).
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number } | null} focusPos pozycja rodziny w px bufora 960×540
 * @param {Array<{ screenX: number, screenY: number, kind: 'sound' | 'glint', label?: string }>} cues
 * @param {number} timeSec czas animacji w sekundach
 * @param {number} [viewW=960]
 * @param {number} [viewH=540]
 */
export function renderDarknessSensoryCues(ctx, focusPos, cues, timeSec, viewW = 960, viewH = 540) {
  if (!ctx || !Array.isArray(cues) || cues.length === 0) return;

  const w = viewW || 960;
  const h = viewH || 540;
  const fx = (focusPos && Number.isFinite(focusPos.x)) ? focusPos.x : w * 0.5;
  const fy = (focusPos && Number.isFinite(focusPos.y)) ? focusPos.y : h * 0.5;
  const t = (typeof timeSec === 'number' && Number.isFinite(timeSec)) ? timeSec : 0;

  ctx.save();

  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    if (!cue || !Number.isFinite(cue.screenX) || !Number.isFinite(cue.screenY)) continue;

    const dx = cue.screenX - fx;
    const dy = cue.screenY - fy;
    const dist = Math.hypot(dx, dy);
    if (cue.kind === 'glint' && cue.onObject) {
      drawGlint(ctx, Math.round(cue.screenX), Math.round(cue.screenY), hash32((cue.seed | 0) ^ 0x51ed), t, 0);
      continue;
    }
    if (dist < SENSORY_MIN_DIST || dist > SENSORY_MAX_DIST) continue;

    const nx = dx / dist;
    const ny = dy / dist;
    const angle = Math.atan2(dy, dx);
    const distNorm = clamp((dist - SENSORY_MIN_DIST) / (SENSORY_MAX_DIST - SENSORY_MIN_DIST), 0, 1);
    const edgeR = lerp(SENSORY_EDGE_MIN_R, SENSORY_EDGE_MAX_R, distNorm);

    const mx = Math.round(clamp(fx + nx * edgeR, SENSORY_VIEW_MARGIN, Math.max(SENSORY_VIEW_MARGIN, w - SENSORY_VIEW_MARGIN)));
    const my = Math.round(clamp(fy + ny * edgeR, SENSORY_VIEW_MARGIN, Math.max(SENSORY_VIEW_MARGIN, h - SENSORY_VIEW_MARGIN)));

    const seed = hash32((Math.round(cue.screenX) * 73) ^ (Math.round(cue.screenY) * 193) ^ (i * 31));
    const phaseOffset = ((seed % 1000) / 1000) * Math.PI * 2;

    if (cue.kind === 'glint') {
      drawGlint(ctx, mx, my, seed, t, 0.16);
    } else {
      // 'sound': 2 drobne rozchodzące się łuki/fale dźwiękowe #d4c39a + mikro-podpis 8px monospace (alpha 0.35..0.75)
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.2 + phaseOffset);
      const alpha = lerp(0.35, 0.75, pulse);
      const waveShift = posMod(t * 1.4 + (seed % 311) / 311, 1) * 2.5;

      // Łuki skierowane w stronę rodziny (rozchodzą się od źródła dźwięku)
      const towardFocus = angle + Math.PI;
      const arcSpan = 0.65;

      if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function' && typeof ctx.stroke === 'function') {
        ctx.strokeStyle = '#d4c39a';
        ctx.lineWidth = 1;

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(mx, my, 3 + waveShift, towardFocus - arcSpan, towardFocus + arcSpan);
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.65;
        ctx.beginPath();
        ctx.arc(mx, my, 6 + waveShift, towardFocus - arcSpan * 0.9, towardFocus + arcSpan * 0.9);
        ctx.stroke();
      } else {
        // Fallback pikselowy dla prostych mocków Canvas
        ctx.fillStyle = '#d4c39a';
        ctx.globalAlpha = alpha;
        ctx.fillRect(mx - 1, my - 1, 3, 1);
        ctx.fillRect(mx - 2, my + 1, 5, 1);
      }

      if (cue.label && typeof ctx.fillText === 'function') {
        ctx.font = '8px monospace';
        ctx.fillStyle = '#d4c39a';
        ctx.globalAlpha = alpha;
        ctx.textBaseline = 'middle';

        let tx = mx;
        let ty = my;
        if (nx >= 0.25) {
          ctx.textAlign = 'left';
          tx = mx + 7;
        } else if (nx <= -0.25) {
          ctx.textAlign = 'right';
          tx = mx - 7;
        } else {
          ctx.textAlign = 'center';
          ty = ny >= 0 ? my + 9 : my - 9;
        }

        ctx.fillText(String(cue.label), Math.round(tx), Math.round(ty));
      }
    }
  }

  ctx.restore();
}

/**
 * [Dev / Panel Testowy] Przestawia porę dnia (0–23) w ramach bieżącego dnia gry,
 * przesuwając także bieżący cykl pogodowy, żeby nie nadpisać aktualnej pogody.
 */
export function setTimeOfDayForDev(state, targetHour = 11) {
  if (!state || !Number.isFinite(targetHour)) return;
  const h = ((targetHour % 24) + 24) % 24;
  const prev = Number.isFinite(state.gameHours) ? state.gameHours : 9;
  const dayStart = Math.floor(prev / 24) * 24;
  const next = dayStart + h;
  const delta = next - prev;
  state.gameHours = next;
  if (state._cycle && Number.isFinite(delta) && delta !== 0) {
    state._cycle.cycleStartHours += delta;
    state._cycle.approachStartHours += delta;
    state._cycle.frontStartHours += delta;
    state._cycle.frontEndHours += delta;
    state._cycle.cycleEndHours += delta;
  }
  syncDerivedFields(state);
}

/**
 * [Dev / Panel Testowy] Natychmiast ustawia stan pogody i synchronizuje `_cycle`,
 * dzięki czemu wybrana pogoda utrzymuje się w kolejnych klatkach `advanceWeather()`.
 *
 * @param {object} state
 * @param {'clear'|'drizzle'|'downpour'|'fog_rising'|'fog_milk'} preset
 */
export function setWeatherPresetForDev(state, preset = 'clear') {
  if (!state) return;
  const now = Number.isFinite(state.gameHours) ? state.gameHours : 9;
  state.frontIndex = (state.frontIndex || 0) + 1;
  state.forecast = null;
  if (preset === 'downpour' || preset === 'hail') state.wetness = 1; // po „pogodnie” widać, jak ziemia schnie

  const baseCycle = state._cycle || buildCycle(state.weatherSeed || 1337, state.frontIndex, now, 'clear', false, 0);
  const c = {
    ...baseCycle,
    windowType: 'clear',
    windowIntensity: 0.12,
    windowBarometer: 0.85,
    windowWindDir: 0.4,
    windowWindSpeed: 10,
    windowHours: 8,
    approachHours: 3,
    frontType: 'rain',
    frontIntensity: 0.65,
    frontBarometer: 0.35,
    frontWindDir: 0.9,
    frontWindSpeed: 28,
    frontHours: 10,
    decayType: 'clear',
    decayHours: 2,
    nextHeavyStreak: 0
  };

  if (preset === 'heat') {
    c.windowType = 'heat';
    c.windowIntensity = 0.7;
  }
  if (preset === 'clear' || preset === 'heat') {
    c.cycleStartHours = now - 0.5;
    c.approachStartHours = now + 6;
    c.frontStartHours = now + 9;
    c.frontEndHours = now + 17;
    c.cycleEndHours = now + 19;
  } else if (preset === 'drizzle') {
    // Późny FRONT_APPROACH przed deszczem => lekki deszczyk (drizzle)
    c.frontType = 'rain';
    c.frontIntensity = 0.72;
    c.approachHours = 3;
    c.cycleStartHours = now - 6;
    c.approachStartHours = now - 2.3;
    c.frontStartHours = now + 0.7;
    c.frontEndHours = now + 10;
    c.cycleEndHours = now + 12;
  } else if (preset === 'downpour') {
    // Aktywny środek MEGA ulewy / burzy
    c.frontType = 'storm';
    c.frontIntensity = 0.95;
    c.frontBarometer = 0.12;
    c.frontWindSpeed = 48;
    c.frontHours = 12;
    c.cycleStartHours = now - 8;
    c.approachStartHours = now - 5;
    c.frontStartHours = now - 2;
    c.frontEndHours = now + 10;
    c.cycleEndHours = now + 12;
  } else if (preset === 'front') {
    // Burza za trzy godziny: Matka zaraz ją wyczuje
    c.frontType = 'storm';
    c.frontWindSpeed = 48;
    c.cycleStartHours = now - 5;
    c.approachStartHours = now + 0.01;
    c.frontStartHours = now + 3;
    c.frontEndHours = now + 13;
    c.cycleEndHours = now + 15;
  } else if (preset === 'hail') {
    c.frontType = 'storm';
    c.frontIntensity = 0.8;
    c.frontWindSpeed = 40;
    c.hasHail = true;
    c.cycleStartHours = now - 8;
    c.approachStartHours = now - 3;
    c.frontStartHours = now - 0.1;
    c.frontEndHours = now + 9.9;
    c.cycleEndHours = now + 12;
  } else if (preset === 'fog_rising') {
    // Płynna rampa narastającej mgły (przed mlekiem)
    c.frontType = 'fog';
    c.frontIntensity = 0.95;
    c.frontHours = 12;
    c.approachHours = 3;
    c.cycleStartHours = now - 6;
    c.approachStartHours = now - 1.6;
    c.frontStartHours = now + 1.4;
    c.frontEndHours = now + 13.4;
    c.cycleEndHours = now + 15.4;
  } else if (preset === 'fog_milk') {
    // Gęste mleko (po przejściu początkowej rampy 2.5h frontu mgły)
    c.frontType = 'fog';
    c.frontIntensity = 0.98;
    c.frontHours = 14;
    c.cycleStartHours = now - 10;
    c.approachStartHours = now - 7;
    c.frontStartHours = now - 4.0;
    c.frontEndHours = now + 10;
    c.cycleEndHours = now + 12;
  }

  state._cycle = c;
  syncDerivedFields(state);
}

