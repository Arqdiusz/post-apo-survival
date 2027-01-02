import { drawDrop } from './drops.js';
// wildlife.js — żywa natura na zewnątrz (W2): stada pikselowych ptaków reagujące na pogodę
// oraz płochliwe jelenie na skraju lasu. Czysta atmosfera ekosystemu, zero walki i mobów.
// Deterministyczne PRNG (mulberry32), pixel art 1:1 dla rozdzielczości logicznej 960×540.

export const WILDLIFE_CONFIG = Object.freeze({
  viewW: 960,
  viewH: 540,
  defaultSeed: 'post-apo-road-trip',
  maxDt: 0.25,

  // Ptaki (klucze na niebie + ostrzeganie przed frontem pogodowym)
  calmFlockTargetMin: 1,
  calmFlockTargetMax: 2,
  calmBirdsMin: 4,
  calmBirdsMax: 8,
  migrateBirdsMin: 8,
  migrateBirdsMax: 12,
  frontApproachThreshold: 0.45,
  birdCircleSpeedMin: 16,
  birdCircleSpeedMax: 24,
  birdGlideSpeedMin: 26,
  birdGlideSpeedMax: 38,
  birdMigrateSpeedMin: 68,
  birdMigrateSpeedMax: 86,
  birdSevereEscapeSpeed: 108,
  birdAltitudeMin: 36,
  birdAltitudeMax: 56,
  birdSpawnDistMin: 340,
  birdSpawnDistMax: 520,
  birdDespawnDist: 780,
  birdCalmSpawnDelayMin: 3.5,
  birdCalmSpawnDelayMax: 8.5,
  // Od czasu do czasu jeden ptak przelatuje nisko, tuż nad rodziną, i odzywa się
  loneSpawnDist: 650, // poza kadrem także na szerokim telefonie
  loneDelayMin: 35,
  loneDelayMax: 80,
  loneAltitude: 22,
  loneSpeed: 62,
  loneCallDist: 170,
  birdMigrateSpawnDelayMin: 1.6,
  birdMigrateSpawnDelayMax: 3.8,
  birdCircleLifeMin: 10,
  birdCircleLifeMax: 20,
  birdCullMargin: 64,

  // Płochliwe jelenie na skraju lasu
  deerTargetMin: 1,
  deerTargetMax: 2,
  deerSpawnDistMin: 350,
  deerSpawnDistMax: 650,
  deerMinSeparation: 95,
  deerSpawnAttempts: 20,
  deerAlertDist: 115,
  deerAlertReleaseDist: 145,
  deerFleeDist: 75,
  deerGrazeWalkSpeed: 13,
  deerFleeSpeedMin: 82,
  deerFleeSpeedMax: 96,
  deerDespawnIdleDist: 900,
  deerDespawnFleeDist: 620,
  deerSpawnCooldownMin: 3.0,
  deerSpawnCooldownMax: 7.0,
  deerCullMargin: 24,

  // Domyślna strefa wykluczenia podwórza rancza (chunk 0,0)
  ranchYardCenterX: 500,
  ranchYardCenterY: 265,
  ranchYardRx: 230,
  ranchYardRy: 155,
});

const PALETTE = Object.freeze({
  birdBodies: ['#2c2a27', '#38342f', '#45403a'],
  birdWingTip: '#544e46',
  birdShadow: 'rgba(0, 0, 0, 0.18)',

  deerBody: '#7a6248',
  deerBack: '#574431',
  deerHead: '#6e573f',
  deerLeg: '#473626',
  deerRump: '#cfc3ab',
  deerAntler: '#9c8c72',
  deerShadow: 'rgba(0, 0, 0, 0.28)',
});

const SEVERE_WEATHER_TYPES = new Set(['storm', 'snow', 'windstorm']);

/** Upolowana sarna: leży na boku, nogi w bok, jasny brzuch. */
function drawCarcass(ctx, { x, y, facing }) {
  const px = (lx, ly, w, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x) + (facing < 0 ? -lx - w + 1 : lx), Math.round(y) + ly, w, 1);
  };
  px(-4, 1, 9, PALETTE.deerShadow);
  px(-3, -2, 5, PALETTE.deerBack);
  px(-3, -1, 6, PALETTE.deerBody);
  px(-2, 0, 4, PALETTE.deerBody);
  px(-4, -1, 1, PALETTE.deerRump);
  px(3, 0, 2, PALETTE.deerHead);
  px(-4, 1, 2, PALETTE.deerLeg);
  px(1, 1, 2, PALETTE.deerLeg);
}

/** Konwertuje seed (string lub liczba) do niezerowego 32-bitowego uint (FNV-1a). */
function seedToUint32(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (seed >>> 0) || 0x9e3779b9;
  }
  const str = String(seed ?? WILDLIFE_CONFIG.defaultSeed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 0x9e3779b9;
}

/** Deterministyczny generator PRNG Mulberry32 zwracający wartości z [0, 1). */
export function mulberry32(seed) {
  let a = seedToUint32(seed);
  return function nextRand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

function randInt(rng, min, max) {
  return Math.floor(min + rng() * (max - min + 1));
}

function normalizeAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(a, b, t) {
  const diff = normalizeAngle(b - a);
  return a + diff * t;
}

function isInsideRanchYard(x, y) {
  const dx = (x - WILDLIFE_CONFIG.ranchYardCenterX) / WILDLIFE_CONFIG.ranchYardRx;
  const dy = (y - WILDLIFE_CONFIG.ranchYardCenterY) / WILDLIFE_CONFIG.ranchYardRy;
  return dx * dx + dy * dy <= 1;
}

function isDeerPointBlocked(x, y, isBlockedFn) {
  if (isInsideRanchYard(x, y)) return true;
  if (typeof isBlockedFn === 'function' && isBlockedFn(x, y)) return true;
  return false;
}

const BIRD_SHADOW_SCALE = 0.5;
const STAGED_STOP_DIST = 225; // tu staje spłoszona sarna z lekcji
const EVENING_FROM = 17.5;
const NIGHT_FROM = 20.5;
const MORNING_FROM = 5;
const EVENING_ANGLE = 2.9; // na zachód

function parseWeather(weatherInfo) {
  if (!weatherInfo || typeof weatherInfo !== 'object') {
    return {
      hour: 12,
      phase: 'WINDOW',
      approachProgress: 0,
      windDir: 0.35,
      type: 'clear',
      intensity: 0,
      isSevere: false,
      isFrontWarning: false,
    };
  }
  const phase = String(weatherInfo.phase || 'WINDOW');
  const approachProgress = Number.isFinite(weatherInfo.approachProgress)
    ? weatherInfo.approachProgress
    : 0;
  const windDir = Number.isFinite(weatherInfo.windDir)
    ? weatherInfo.windDir
    : (weatherInfo.wind && Number.isFinite(weatherInfo.wind.dir) ? weatherInfo.wind.dir : 0.35);
  const type = String(weatherInfo.type || 'clear');
  const intensity = Number.isFinite(weatherInfo.intensity) ? weatherInfo.intensity : 0;

  const isSevere =
    phase === 'FRONT_ACTIVE' ||
    (SEVERE_WEATHER_TYPES.has(type) && phase !== 'WINDOW' && phase !== 'FRONT_APPROACH');
  const isFrontWarning =
    !isSevere &&
    phase === 'FRONT_APPROACH' &&
    approachProgress > WILDLIFE_CONFIG.frontApproachThreshold;

  return {
    phase,
    approachProgress,
    windDir,
    type,
    intensity,
    isSevere,
    isFrontWarning,
    hour: Number.isFinite(weatherInfo.gameHours) ? weatherInfo.gameHours % 24 : 12,
  };
}

/**
 * Inicjalizuje deterministyczny stan żywej natury (klucze ptaków + płochliwe jelenie).
 * @param {string|number} worldSeed
 */
export function createWildlifeState(worldSeed = WILDLIFE_CONFIG.defaultSeed) {
  const baseSeed = seedToUint32(worldSeed);
  const birdRng = mulberry32((baseSeed ^ 0x51a7b3c1) >>> 0);
  const deerRng = mulberry32((baseSeed ^ 0x2f9c4e17) >>> 0);

  return {
    seed: baseSeed,
    time: 0,
    nextId: 1,
    birdRng,
    deerRng,
    flocks: [],
    deers: [],
    flockSpawnTimer: 0,
    loneRng: mulberry32((baseSeed ^ 0x6c0a3e55) >>> 0),
    loneTimer: 20,
    /** Prawda przez jedną klatkę, gdy samotny ptak jest tuż nad rodziną (wtedy słychać krakanie). */
    isCalling: false,
    deerSpawnTimer: 0,
    calmFlockTarget: randInt(
      birdRng,
      WILDLIFE_CONFIG.calmFlockTargetMin,
      WILDLIFE_CONFIG.calmFlockTargetMax
    ),
    deerTarget: randInt(
      deerRng,
      WILDLIFE_CONFIG.deerTargetMin,
      WILDLIFE_CONFIG.deerTargetMax
    ),
    lastWeatherPhase: 'WINDOW',
    migrationAngle: 0.35,
  };
}

function createBirdFormationOffsets(rng, count, mode) {
  const offsets = [];
  for (let i = 0; i < count; i++) {
    if (mode === 'migrate') {
      // Zwarta formacja klucza V wzdłuż osi lotu (u = przód/tył, v = lewo/prawo)
      if (i === 0) {
        offsets.push({ u: 0, v: 0 });
      } else {
        const rank = Math.ceil(i / 2);
        const side = i % 2 === 1 ? -1 : 1;
        offsets.push({
          u: -rank * 9 - randRange(rng, -1.5, 1.5),
          v: side * (rank * 7 + randRange(rng, -1.5, 2.0)),
        });
      }
    } else {
      // Luźna naturalna grupka
      offsets.push({
        u: randRange(rng, -24, 24),
        v: randRange(rng, -20, 20),
      });
    }
  }
  return offsets;
}

function spawnFlock(state, leaderX, leaderY, mode, forcedAngle) {
  const rng = state.birdRng;
  const isMigrate = mode === 'migrate';
  const count = isMigrate
    ? randInt(rng, WILDLIFE_CONFIG.migrateBirdsMin, WILDLIFE_CONFIG.migrateBirdsMax)
    : randInt(rng, WILDLIFE_CONFIG.calmBirdsMin, WILDLIFE_CONFIG.calmBirdsMax);

  const altitude = randRange(rng, WILDLIFE_CONFIG.birdAltitudeMin, WILDLIFE_CONFIG.birdAltitudeMax);
  const angle = Number.isFinite(forcedAngle) ? forcedAngle : randRange(rng, -Math.PI, Math.PI);

  let cx;
  let cy;
  if (mode === 'circle') {
    const a = randRange(rng, 0, Math.PI * 2);
    const r = randRange(rng, 140, 320);
    cx = leaderX + Math.cos(a) * r;
    cy = leaderY + Math.sin(a) * r;
  } else {
    // Pojawia się na nawietrznej krawędzi widoku i przelatuje w pobliżu kamery
    const spawnDist = randRange(rng, WILDLIFE_CONFIG.birdSpawnDistMin, WILDLIFE_CONFIG.birdSpawnDistMax);
    const perpOffset = randRange(rng, -170, 170);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    cx = leaderX - cosA * spawnDist - sinA * perpOffset;
    cy = leaderY - sinA * spawnDist + cosA * perpOffset;
  }

  const speed = isMigrate
    ? randRange(rng, WILDLIFE_CONFIG.birdMigrateSpeedMin, WILDLIFE_CONFIG.birdMigrateSpeedMax)
    : mode === 'circle'
      ? randRange(rng, WILDLIFE_CONFIG.birdCircleSpeedMin, WILDLIFE_CONFIG.birdCircleSpeedMax)
      : randRange(rng, WILDLIFE_CONFIG.birdGlideSpeedMin, WILDLIFE_CONFIG.birdGlideSpeedMax);

  const turnDir = rng() < 0.5 ? -1 : 1;
  const offsets = createBirdFormationOffsets(rng, count, mode);
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  const birds = offsets.map((off, idx) => {
    const orbitR = randRange(rng, 18, 42);
    const orbitAngle = (idx / count) * Math.PI * 2 + randRange(rng, -0.35, 0.35);
    const bx = mode === 'circle'
      ? cx + Math.cos(orbitAngle) * orbitR
      : cx + off.u * cosA - off.v * sinA;
    const by = mode === 'circle'
      ? cy + Math.sin(orbitAngle) * orbitR
      : cy + off.u * sinA + off.v * cosA;
    return {
      x: bx,
      y: by,
      formU: off.u,
      formV: off.v,
      orbitR,
      orbitAngle,
      orbitSpeed: randRange(rng, 0.45, 0.72) * turnDir,
      wingPhase: randRange(rng, 0, Math.PI * 2),
      wingFreq: isMigrate ? randRange(rng, 7.5, 9.5) : randRange(rng, 4.5, 6.5),
      color: PALETTE.birdBodies[randInt(rng, 0, PALETTE.birdBodies.length - 1)],
      wide: rng() < 0.55,
    };
  });

  const flock = {
    id: state.nextId++,
    mode, // 'circle' | 'glide' | 'migrate' | 'flee_storm'
    cx,
    cy,
    angle,
    speed,
    altitude,
    driftAngle: randRange(rng, -Math.PI, Math.PI),
    lifeTimer: mode === 'circle'
      ? randRange(rng, WILDLIFE_CONFIG.birdCircleLifeMin, WILDLIFE_CONFIG.birdCircleLifeMax)
      : 40,
    birds,
  };

  state.flocks.push(flock);
  return flock;
}

function convertFlockToMigrate(flock, targetAngle, speed, rng) {
  flock.mode = 'migrate';
  flock.angle = targetAngle;
  flock.speed = Math.max(flock.speed, speed);

  const offsets = createBirdFormationOffsets(rng, flock.birds.length, 'migrate');
  for (let i = 0; i < flock.birds.length; i++) {
    flock.birds[i].formU = offsets[i].u;
    flock.birds[i].formV = offsets[i].v;
    flock.birds[i].wingFreq = Math.max(flock.birds[i].wingFreq, 8.0);
  }
}

function updateFlocks(state, dt, leaderX, leaderY, weather) {
  const rng = state.birdRng;

  // Wyznacz spójny kierunek odlotu przed frontem (zgodny z wiatrem)
  if (weather.isFrontWarning || weather.isSevere) {
    state.migrationAngle = weather.windDir;
  }

  // Reakcja istniejących kluczy na zmianę pogody
  for (let i = 0; i < state.flocks.length; i++) {
    const flock = state.flocks[i];
    if (weather.isSevere) {
      if (flock.mode !== 'flee_storm') {
        flock.mode = 'flee_storm';
        flock.angle = state.migrationAngle;
        flock.speed = WILDLIFE_CONFIG.birdSevereEscapeSpeed;
        for (let b = 0; b < flock.birds.length; b++) {
          flock.birds[b].wingFreq = 10.5;
        }
      }
    } else if (weather.isFrontWarning) {
      if (flock.mode !== 'migrate') {
        const migSpeed = randRange(
          rng,
          WILDLIFE_CONFIG.birdMigrateSpeedMin,
          WILDLIFE_CONFIG.birdMigrateSpeedMax
        );
        convertFlockToMigrate(flock, state.migrationAngle, migSpeed, rng);
      } else {
        flock.angle = lerpAngle(flock.angle, state.migrationAngle, Math.min(1, dt * 2.5));
      }
    }
  }

  // Aktualizacja ruchu kluczy i poszczególnych ptaków
  for (let i = state.flocks.length - 1; i >= 0; i--) {
    const flock = state.flocks[i];
    flock.lifeTimer -= dt;

    if (flock.mode === 'circle') {
      const driftSpeed = 6;
      flock.cx += Math.cos(flock.driftAngle) * driftSpeed * dt;
      flock.cy += Math.sin(flock.driftAngle) * driftSpeed * dt;
      flock.driftAngle += Math.sin(state.time * 0.25 + flock.id) * 0.08 * dt;

      for (let b = 0; b < flock.birds.length; b++) {
        const bird = flock.birds[b];
        bird.orbitAngle += bird.orbitSpeed * dt;
        const tx = flock.cx + Math.cos(bird.orbitAngle) * bird.orbitR;
        const ty = flock.cy + Math.sin(bird.orbitAngle) * bird.orbitR * 0.78;
        const blend = Math.min(1, dt * 4.5);
        bird.x += (tx - bird.x) * blend;
        bird.y += (ty - bird.y) * blend;
        bird.wingPhase += dt * bird.wingFreq;
      }

      if (flock.lifeTimer <= 0) {
        flock.mode = 'glide';
        flock.angle = flock.driftAngle;
        flock.speed = randRange(rng, WILDLIFE_CONFIG.birdGlideSpeedMin, WILDLIFE_CONFIG.birdGlideSpeedMax);
      }
    } else {
      const vx = Math.cos(flock.angle) * flock.speed;
      const vy = Math.sin(flock.angle) * flock.speed;
      flock.cx += vx * dt;
      flock.cy += vy * dt;

      const cosA = Math.cos(flock.angle);
      const sinA = Math.sin(flock.angle);
      const blend = Math.min(1, dt * (flock.mode === 'migrate' ? 4.0 : 2.8));

      for (let b = 0; b < flock.birds.length; b++) {
        const bird = flock.birds[b];
        const sway = Math.sin(state.time * 2.1 + b * 1.3 + flock.id) * (flock.mode === 'migrate' ? 1.2 : 2.4);
        const tx = flock.cx + bird.formU * cosA - (bird.formV + sway) * sinA;
        const ty = flock.cy + bird.formU * sinA + (bird.formV + sway) * cosA;
        bird.x += (tx - bird.x) * blend;
        bird.y += (ty - bird.y) * blend;
        bird.wingPhase += dt * bird.wingFreq;
      }
    }

    // Usuń klucz, gdy odleciał daleko poza kamerę i oddala się od lidera
    const dx = flock.cx - leaderX;
    const dy = flock.cy - leaderY;
    const dist = Math.hypot(dx, dy);
    const movingAway =
      flock.mode !== 'circle' &&
      (dx * Math.cos(flock.angle) + dy * Math.sin(flock.angle) > 0);
    if (
      (dist > WILDLIFE_CONFIG.birdDespawnDist && (movingAway || flock.mode === 'circle')) ||
      dist > WILDLIFE_CONFIG.birdDespawnDist * 1.45
    ) {
      state.flocks.splice(i, 1);
    }
  }

  // Spawn nowych kluczy (podczas silnej burzy/śnieżycy ptaki chowają się i nie latają)
  if (weather.isSevere) {
    state.flockSpawnTimer = Math.max(state.flockSpawnTimer, 2.0);
    return;
  }

  state.flockSpawnTimer -= dt;
  if (weather.isFrontWarning) {
    const hasLargeMigrate = state.flocks.some(
      (f) => f.mode === 'migrate' && f.birds.length >= WILDLIFE_CONFIG.migrateBirdsMin
    );
    if (!hasLargeMigrate && state.flockSpawnTimer <= 0) {
      spawnFlock(state, leaderX, leaderY, 'migrate', state.migrationAngle);
      state.flockSpawnTimer = randRange(
        rng,
        WILDLIFE_CONFIG.birdMigrateSpawnDelayMin,
        WILDLIFE_CONFIG.birdMigrateSpawnDelayMax
      );
    }
  } else if (state.flocks.filter((flock) => !flock.isLone).length < state.calmFlockTarget && state.flockSpawnTimer <= 0) {
    // Przed zmrokiem wszystkie klucze ciągną w jedną stronę, na nocleg; po ciemku nikt nie lata
    const { hour } = weather;
    const isEvening = hour >= EVENING_FROM && hour < NIGHT_FROM;
    const isNight = hour >= NIGHT_FROM || hour < MORNING_FROM;
    const mode = isEvening || rng() >= 0.48 ? 'glide' : 'circle';
    if (!isNight) spawnFlock(state, leaderX, leaderY, mode, isEvening ? EVENING_ANGLE + randRange(rng, -0.15, 0.15) : NaN);
    state.calmFlockTarget = randInt(
      rng,
      WILDLIFE_CONFIG.calmFlockTargetMin,
      WILDLIFE_CONFIG.calmFlockTargetMax
    );
    state.flockSpawnTimer = randRange(
      rng,
      WILDLIFE_CONFIG.birdCalmSpawnDelayMin,
      WILDLIFE_CONFIG.birdCalmSpawnDelayMax
    );
  }
}

/** Od czasu do czasu jeden nisko lecący ptak przecina kadr tuż obok rodziny. */
function updateLoneBird(state, dt, leaderX, leaderY, weather) {
  state.isCalling = false;
  const lone = state.flocks.find((flock) => flock.isLone);
  if (lone) {
    if (!lone.hasCalled && Math.hypot(lone.cx - leaderX, lone.cy - leaderY) < WILDLIFE_CONFIG.loneCallDist) {
      lone.hasCalled = true;
      state.isCalling = true;
    }
    return;
  }
  const isDay = weather.hour >= MORNING_FROM && weather.hour < NIGHT_FROM;
  if (weather.isSevere || weather.isFrontWarning || !isDay) return;
  state.loneTimer -= dt;
  if (state.loneTimer > 0) return;
  const rng = state.loneRng;
  state.loneTimer = randRange(rng, WILDLIFE_CONFIG.loneDelayMin, WILDLIFE_CONFIG.loneDelayMax);
  const side = rng() < 0.5 ? 1 : -1;
  const angle = (side > 0 ? 0 : Math.PI) + randRange(rng, -0.3, 0.3);
  const flock = spawnFlock(state, leaderX, leaderY, 'glide', angle);
  const bird = flock.birds[0];
  Object.assign(flock, { isLone: true, birds: [bird], altitude: WILDLIFE_CONFIG.loneAltitude, speed: WILDLIFE_CONFIG.loneSpeed });
  flock.cx = leaderX - side * WILDLIFE_CONFIG.loneSpawnDist;
  flock.cy = leaderY + randRange(rng, -110, 40);
  Object.assign(bird, { x: flock.cx, y: flock.cy, formU: 0, formV: 0, wide: true });
}

function trySpawnDeer(state, leaderX, leaderY, isBlockedFn) {
  const rng = state.deerRng;
  for (let attempt = 0; attempt < WILDLIFE_CONFIG.deerSpawnAttempts; attempt++) {
    const angle = randRange(rng, 0, Math.PI * 2);
    const dist = randRange(rng, WILDLIFE_CONFIG.deerSpawnDistMin, WILDLIFE_CONFIG.deerSpawnDistMax);
    const x = leaderX + Math.cos(angle) * dist;
    const y = leaderY + Math.sin(angle) * dist;

    if (isDeerPointBlocked(x, y, isBlockedFn)) continue;

    let tooClose = false;
    for (let i = 0; i < state.deers.length; i++) {
      const other = state.deers[i];
      if (Math.hypot(x - other.x, y - other.y) < WILDLIFE_CONFIG.deerMinSeparation) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const deer = {
      id: state.nextId++,
      x,
      y,
      state: 'graze', // 'graze' | 'alert' | 'flee'
      facing: rng() < 0.5 ? -1 : 1,
      hasAntlers: rng() < 0.42,
      headDown: rng() < 0.65,
      grazeTimer: randRange(rng, 2.2, 5.0),
      walkTimer: 0,
      walkAngle: randRange(rng, 0, Math.PI * 2),
      alertTimer: 0,
      fleeAngle: angle,
      fleeBias: randRange(rng, -0.26, 0.26),
      fleeSpeed: randRange(rng, WILDLIFE_CONFIG.deerFleeSpeedMin, WILDLIFE_CONFIG.deerFleeSpeedMax),
      animPhase: randRange(rng, 0, Math.PI * 2),
    };
    state.deers.push(deer);
    return deer;
  }
  return null;
}

/** Spokojna sarna na widoku, do pierwszej lekcji polowania: pasie się w miejscu, a spłoszona staje kawałek dalej. */
export function stageDeer(state, x, y, facing) {
  const deer = {
    id: state.nextId++, x, y, facing, state: 'graze', isStaged: true, hasAntlers: false, headDown: true, grazeTimer: 3,
    walkTimer: 0, walkAngle: 0, alertTimer: 0, fleeAngle: 0, fleeBias: 0, fleeSpeed: WILDLIFE_CONFIG.deerFleeSpeedMax, animPhase: 0
  };
  state.deers.push(deer);
  return deer;
}

/** Płoszy sarnę: ucieka w przeciwną stronę niż punkt (x, y). */
export function scareDeer(deer, x, y) {
  deer.state = 'flee';
  deer.headDown = false;
  deer.fleeAngle = normalizeAngle(Math.atan2(deer.y - y, deer.x - x) + deer.fleeBias);
}

function tryMoveDeer(deer, dx, dy, isBlockedFn) {
  const nx = deer.x + dx;
  const ny = deer.y + dy;
  if (!isDeerPointBlocked(nx, ny, isBlockedFn)) {
    deer.x = nx;
    deer.y = ny;
    return true;
  }
  return false;
}

function updateDeers(state, dt, leaderX, leaderY, weather, isBlockedFn) {
  const rng = state.deerRng;

  for (let i = state.deers.length - 1; i >= 0; i--) {
    const deer = state.deers[i];
    const dx = deer.x - leaderX;
    const dy = deer.y - leaderY;
    const dist = Math.hypot(dx, dy);

    // Przejścia stanów: graze -> alert (< 115 px) -> flee (< 75 px)
    if (dist < WILDLIFE_CONFIG.deerFleeDist) {
      if (deer.state !== 'flee') {
        deer.state = 'flee';
        deer.headDown = false;
        const awayAngle = dist > 0.001 ? Math.atan2(dy, dx) : deer.fleeAngle;
        deer.fleeAngle = normalizeAngle(awayAngle + deer.fleeBias);
      }
    } else if (deer.state !== 'flee') {
      if (dist < WILDLIFE_CONFIG.deerAlertDist) {
        deer.state = 'alert';
        deer.headDown = false;
        deer.walkTimer = 0;
        deer.alertTimer = 1.6;
        if (Math.abs(leaderX - deer.x) > 2) {
          deer.facing = leaderX < deer.x ? -1 : 1;
        }
      } else if (deer.state === 'alert' && dist > WILDLIFE_CONFIG.deerAlertReleaseDist) {
        deer.alertTimer -= dt;
        if (deer.alertTimer <= 0) {
          deer.state = 'graze';
          deer.headDown = true;
          deer.grazeTimer = randRange(rng, 2.0, 4.5);
        }
      }
    }

    // Zachowanie w bieżącym stanie
    if (deer.state === 'graze') {
      if (deer.walkTimer > 0) {
        deer.walkTimer -= dt;
        const step = WILDLIFE_CONFIG.deerGrazeWalkSpeed * dt;
        const mx = Math.cos(deer.walkAngle) * step;
        const my = Math.sin(deer.walkAngle) * step;
        if (tryMoveDeer(deer, mx, my, isBlockedFn)) {
          if (Math.abs(mx) > 0.01) deer.facing = mx >= 0 ? 1 : -1;
          deer.animPhase += dt * 5.2;
          deer.headDown = false;
        } else {
          deer.walkTimer = 0;
        }
      } else {
        deer.grazeTimer -= dt;
        if (deer.grazeTimer <= 0) {
          if (!deer.isStaged && rng() < 0.42) {
            deer.walkAngle = randRange(rng, 0, Math.PI * 2);
            deer.walkTimer = randRange(rng, 0.8, 1.9);
            deer.headDown = false;
          } else {
            deer.headDown = !deer.headDown;
            deer.grazeTimer = randRange(rng, 2.2, 5.2);
          }
        }
      }
    } else if (deer.state === 'alert') {
      deer.headDown = false;
      if (Math.abs(leaderX - deer.x) > 2) {
        deer.facing = leaderX < deer.x ? -1 : 1;
      }
    } else if (deer.state === 'flee') {
      deer.headDown = false;
      // Utrzymuj kierunek ucieczki z dala od rodziny
      if (dist < 180 && dist > 0.001) {
        const awayAngle = Math.atan2(dy, dx);
        deer.fleeAngle = lerpAngle(deer.fleeAngle, awayAngle + deer.fleeBias, Math.min(1, dt * 3.0));
      }

      const step = deer.fleeSpeed * dt;
      let moved = tryMoveDeer(
        deer,
        Math.cos(deer.fleeAngle) * step,
        Math.sin(deer.fleeAngle) * step,
        isBlockedFn
      );
      if (!moved) {
        const altOffsets = [0.55, -0.55, 1.1, -1.1];
        for (let k = 0; k < altOffsets.length; k++) {
          const tryA = deer.fleeAngle + altOffsets[k];
          if (tryMoveDeer(deer, Math.cos(tryA) * step, Math.sin(tryA) * step, isBlockedFn)) {
            deer.fleeAngle = normalizeAngle(tryA);
            moved = true;
            break;
          }
        }
      }
      if (!moved) {
        // Awaryjnie ucieka nawet przez pobocze, by nie utknąć w miejscu
        deer.x += Math.cos(deer.fleeAngle) * step;
        deer.y += Math.sin(deer.fleeAngle) * step;
      }
      if (Math.abs(Math.cos(deer.fleeAngle)) > 0.05) {
        deer.facing = Math.cos(deer.fleeAngle) >= 0 ? 1 : -1;
      }
      deer.animPhase += dt * 14.5;
    }

    if (deer.isStaged) {
      if (deer.state === 'flee' && Math.hypot(deer.x - leaderX, deer.y - leaderY) > STAGED_STOP_DIST) deer.state = 'graze';
      continue;
    }

    // Usuń jelenia po ucieczce poza kamerę lub gdy gracz oddalił się bardzo daleko
    const newDist = Math.hypot(deer.x - leaderX, deer.y - leaderY);
    if (
      (deer.state === 'flee' && newDist > WILDLIFE_CONFIG.deerDespawnFleeDist) ||
      newDist > WILDLIFE_CONFIG.deerDespawnIdleDist
    ) {
      state.deers.splice(i, 1);
      state.deerSpawnTimer = Math.max(
        state.deerSpawnTimer,
        randRange(rng, WILDLIFE_CONFIG.deerSpawnCooldownMin, WILDLIFE_CONFIG.deerSpawnCooldownMax)
      );
    }
  }

  // Deterministyczny spawn 1–2 jeleni na skraju widoku (350–650 px)
  state.deerSpawnTimer -= dt;
  const maxDeers = weather.isSevere ? 1 : state.deerTarget;
  if (state.deers.length < maxDeers && state.deerSpawnTimer <= 0) {
    trySpawnDeer(state, leaderX, leaderY, isBlockedFn);
    if (state.deers.length < maxDeers) {
      // Przy pierwszym uruchomieniu pozwól na szybkie uzupełnienie drugiego slotu
      state.deerSpawnTimer = state.time < 0.5
        ? 0
        : randRange(rng, WILDLIFE_CONFIG.deerSpawnCooldownMin, WILDLIFE_CONFIG.deerSpawnCooldownMax);
    } else {
      state.deerTarget = randInt(rng, WILDLIFE_CONFIG.deerTargetMin, WILDLIFE_CONFIG.deerTargetMax);
      state.deerSpawnTimer = randRange(
        rng,
        WILDLIFE_CONFIG.deerSpawnCooldownMin,
        WILDLIFE_CONFIG.deerSpawnCooldownMax
      );
    }
  }
}

/**
 * Aktualizuje ptaki (w tym reakcję na pogodę) oraz płochliwe jelenie.
 * @param {object} state - stan z createWildlifeState
 * @param {number} dt - krok czasu w sekundach
 * @param {number} leaderX - pozycja X lidera rodziny (współrzędne świata)
 * @param {number} leaderY - pozycja Y lidera rodziny (współrzędne świata)
 * @param {object} [weatherInfo] - { phase, approachProgress, windDir, type, intensity }
 * @param {function} [isBlockedFn] - opcjonalna funkcja (x, y) => boolean
 */
export function updateWildlife(state, dt, leaderX = 480, leaderY = 270, weatherInfo = null, isBlockedFn = null) {
  if (!state) return;
  const safeDt = Math.min(Math.max(Number(dt) || 0, 0), WILDLIFE_CONFIG.maxDt);
  if (safeDt <= 0) return;

  state.time += safeDt;
  const weather = parseWeather(weatherInfo);
  state.lastWeatherPhase = weather.phase;

  updateFlocks(state, safeDt, leaderX, leaderY, weather);
  updateLoneBird(state, safeDt, leaderX, leaderY, weather);
  updateDeers(state, safeDt, leaderX, leaderY, weather, isBlockedFn);
}

function drawDeerPixelArt(ctx, deer) {
  const x = Math.round(deer.x);
  const y = Math.round(deer.y);
  const dir = deer.facing >= 0 ? 1 : -1;

  // Pomocnik rysujący piksele w układzie lokalnym jelenia (+lx = przód, -lx = zad)
  const px = (lx, ly, w, h, color) => {
    const rx = dir === 1 ? x + lx : x - lx - w + 1;
    ctx.fillStyle = color;
    ctx.fillRect(rx, y + ly, w, h);
  };

  const isMoving = deer.state === 'flee' || (deer.state === 'graze' && deer.walkTimer > 0);
  const stride = isMoving ? Math.sin(deer.animPhase) : 0;
  const bobY = deer.state === 'flee' && stride > 0.25 ? -1 : 0;

  // Subtelny cień pod kopytami przesunięty lekko w lewo-dół
  ctx.fillStyle = PALETTE.deerShadow;
  ctx.fillRect(x - 4, y, 6, 1);
  ctx.fillRect(x - 3, y + 1, 5, 1);

  // Nóżki w ruchu (cienkie 1 px)
  if (deer.state === 'flee') {
    const spread = stride >= 0 ? 1 : 0;
    px(-2 - spread, -1 + bobY, 1, 2 - (bobY ? 1 : 0), PALETTE.deerLeg);
    px(-1, -1 + bobY, 1, 1, PALETTE.deerLeg);
    px(1 + spread, -1 + bobY, 1, 2 - (bobY ? 1 : 0), PALETTE.deerLeg);
    px(0, -1 + bobY, 1, 1, PALETTE.deerLeg);
  } else if (isMoving) {
    const step = stride >= 0 ? 1 : 0;
    px(-2 + step, -1, 1, 2, PALETTE.deerLeg);
    px(-1 - step, -1, 1, 2, PALETTE.deerLeg);
    px(1 - step, -1, 1, 2, PALETTE.deerLeg);
    px(0 + step, -1, 1, 2, PALETTE.deerLeg);
  } else {
    px(-2, -1, 1, 2, PALETTE.deerLeg);
    px(-1, -1, 1, 1, PALETTE.deerLeg);
    px(1, -1, 1, 2, PALETTE.deerLeg);
  }

  // Tułów (#7a6248) i ciemniejszy grzbiet (#574431) — łącznie ok. 7×6 px
  px(-2, -3 + bobY, 4, 2, PALETTE.deerBody);
  px(-2, -4 + bobY, 4, 1, PALETTE.deerBack);

  // Jasne lusterko z tyłu (w ucieczce wyraźniejszy, uniesiony ogonek)
  if (deer.state === 'flee') {
    px(-3, -4 + bobY, 1, 2, PALETTE.deerRump);
  } else {
    // Co jakiś czas machnie ogonem: po tym najłatwiej wypatrzyć ją w trawie
    const isTailUp = deer.state === 'graze' && deer.grazeTimer % 1.7 < 0.14;
    px(-3, (isTailUp ? -4 : -3) + bobY, 1, 1, PALETTE.deerRump);
  }

  // Szyja, głowa i uszy/poroże zależnie od stanu
  if (deer.state === 'graze' && deer.headDown) {
    px(2, -2, 1, 1, PALETTE.deerBody);
    px(3, -1, 1, 1, PALETTE.deerHead);
  } else if (deer.state === 'alert') {
    px(2, -5, 1, 2, PALETTE.deerBody);
    px(3, -5, 1, 1, PALETTE.deerHead);
    px(2, -6, 1, 1, PALETTE.deerBack);
    if (deer.hasAntlers) {
      px(3, -6, 1, 1, PALETTE.deerAntler);
    }
  } else if (deer.state === 'flee') {
    px(2, -4 + bobY, 1, 2, PALETTE.deerBody);
    px(3, -5 + bobY, 1, 1, PALETTE.deerHead);
    px(2, -5 + bobY, 1, 1, PALETTE.deerBack);
    if (deer.hasAntlers) {
      px(3, -6 + bobY, 1, 1, PALETTE.deerAntler);
    }
  } else {
    // Spokojna postawa z podniesioną głową w stanie 'graze'
    px(2, -4, 1, 2, PALETTE.deerBody);
    px(3, -4, 1, 1, PALETTE.deerHead);
    if (deer.hasAntlers) {
      px(2, -5, 1, 1, PALETTE.deerAntler);
    }
  }
}

/**
 * Rysuje warstwę naziemną żywej natury: cienie ptaków na ziemi (przesunięte w lewo-dół)
 * oraz jelenie (Y-sortowane). Oczekuje `ctx` w przestrzeni świata (po `ctx.translate(-camX, -camY)`),
 * identycznie jak `renderWorldEntities` w `js/engine.js`.
 */
export function renderWildlifeGround(ctx, state, camX, camY, viewW = WILDLIFE_CONFIG.viewW, viewH = WILDLIFE_CONFIG.viewH) {
  if (!ctx || !state) return;

  const minBirdX = camX - WILDLIFE_CONFIG.birdCullMargin;
  const maxBirdX = camX + viewW + WILDLIFE_CONFIG.birdCullMargin;
  const minBirdY = camY - WILDLIFE_CONFIG.birdCullMargin;
  const maxBirdY = camY + viewH + WILDLIFE_CONFIG.birdCullMargin;

  // 1) Cienie ptaków na ziemi (przesunięte w lewo-dół względem wysokości lotu)
  ctx.fillStyle = PALETTE.birdShadow;
  for (let f = 0; f < state.flocks.length; f++) {
    const flock = state.flocks[f];
    if (!state.sun) break; // po zachodzie i pod gęstymi chmurami ptaki nie rzucają cienia
    const sdx = flock.altitude * state.sun.x * BIRD_SHADOW_SCALE;
    const sdy = flock.altitude * state.sun.y * BIRD_SHADOW_SCALE;

    for (let b = 0; b < flock.birds.length; b++) {
      const bird = flock.birds[b];
      const sx = Math.round(bird.x + sdx);
      const sy = Math.round(bird.y + sdy);
      if (sx < minBirdX || sx > maxBirdX || sy < minBirdY || sy > maxBirdY) continue;

      const wingUp = (Math.floor(bird.wingPhase) & 1) === 0;
      ctx.fillRect(sx - 1, sy, wingUp ? 3 : 2, 1);
    }
  }

  for (const c of state.carcasses ?? []) drawCarcass(ctx, c);
  for (const d of state.drops ?? []) drawDrop(ctx, d.x, d.y);

  // 2) Jelenie (widoczne w kamerze, posortowane po Y)
  const minDeerX = camX - WILDLIFE_CONFIG.deerCullMargin;
  const maxDeerX = camX + viewW + WILDLIFE_CONFIG.deerCullMargin;
  const minDeerY = camY - WILDLIFE_CONFIG.deerCullMargin;
  const maxDeerY = camY + viewH + WILDLIFE_CONFIG.deerCullMargin;

  const visibleDeers = [];
  for (let i = 0; i < state.deers.length; i++) {
    const deer = state.deers[i];
    if (deer.x < minDeerX || deer.x > maxDeerX || deer.y < minDeerY || deer.y > maxDeerY) continue;
    visibleDeers.push(deer);
  }

  if (visibleDeers.length > 1) {
    visibleDeers.sort((a, b) => a.y - b.y);
  }

  for (let i = 0; i < visibleDeers.length; i++) {
    drawDeerPixelArt(ctx, visibleDeers[i]);
  }
}

/**
 * Rysuje warstwę nieba żywej natury: stada pikselowych ptaków (3–4 px rozpiętości,
 * 2-klatkowa animacja machania skrzydełkami) wysoko nad koronami drzew.
 * Oczekuje `ctx` w przestrzeni świata (po `ctx.translate(-camX, -camY)`).
 */
export function renderWildlifeSky(ctx, state, camX, camY, viewW = WILDLIFE_CONFIG.viewW, viewH = WILDLIFE_CONFIG.viewH) {
  if (!ctx || !state) return;

  const minX = camX - WILDLIFE_CONFIG.birdCullMargin;
  const maxX = camX + viewW + WILDLIFE_CONFIG.birdCullMargin;
  const minY = camY - WILDLIFE_CONFIG.birdCullMargin;
  const maxY = camY + viewH + WILDLIFE_CONFIG.birdCullMargin;

  for (let f = 0; f < state.flocks.length; f++) {
    const flock = state.flocks[f];
    for (let b = 0; b < flock.birds.length; b++) {
      const bird = flock.birds[b];
      const bx = Math.round(bird.x);
      const by = Math.round(bird.y);
      if (bx < minX || bx > maxX || by < minY || by > maxY) continue;

      const wingUp = (Math.floor(bird.wingPhase) & 1) === 0;
      const bodyW = bird.wide ? 2 : 1;

      // Korpus ptaka
      ctx.fillStyle = bird.color;
      ctx.fillRect(bx - (bird.wide ? 1 : 0), by, bodyW, 1);

      // 2-klatkowe skrzydełka (rozpiętość 3–4 px)
      ctx.fillStyle = PALETTE.birdWingTip;
      if (wingUp) {
        ctx.fillRect(bx - (bird.wide ? 2 : 1), by - 1, 1, 1);
        ctx.fillRect(bx + 1, by - 1, 1, 1);
      } else {
        ctx.fillRect(bx - (bird.wide ? 2 : 1), by + 1, 1, 1);
        ctx.fillRect(bx + 1, by + 1, 1, 1);
      }
    }
  }
}
