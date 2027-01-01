// hunting.js — łuk i polowanie na sarny w najmniejszym zakresie: jeden przedmiot, jedna akcja „Poluj”, jedna liczba wprawy.
// Liczby: docs/HUNTING_SPEC.md i docs/GAME_RULES.md. Mięso to zwykłe Jedzenie, strzał nikt nie liczy. Wynik zależy od numeru świata.

const MISS_MINUTES = 30;
const HIT_EXTRA_MINUTES = 20;
const MISS_FATIGUE = 6;
const HIT_EXTRA_FATIGUE = 4;
const GAP_HOURS = 24;
const TOO_TIRED = 85;
const TOO_WEAK = 25;
const DARK_FROM = 0.7;
const SKILLS = [
  { from: 11, label: 'wprawna ręka', accuracy: 0.45, food: 3 },
  { from: 6, label: 'pewna ręka', accuracy: 0.4, food: 3 },
  { from: 3, label: 'coraz pewniej', accuracy: 0.35, food: 2 },
  { from: 0, label: 'pierwsze próby', accuracy: 0.3, food: 2 }
];
const RANGES = [
  { to: 160, label: 'blisko', bonus: 0.1 },
  { to: 320, label: 'średnio', bonus: 0 },
  { to: Infinity, label: 'daleko', bonus: -0.15 }
];

export const HIT_LINES = [
  ['father', 'Dobry strzał. Będzie co jeść.'],
  ['mother', 'Dziękujemy, sarno.'],
  ['child', 'Trafione! A nie bolało jej?'],
  ['mother', 'Będzie z tego kolacja.'],
  ['father', 'Nic się nie zmarnuje.']
];
export const MISS_LINES = [
  ['father', 'Poszła w las.'],
  ['mother', 'Nie szkodzi. Spróbujemy jutro.'],
  ['child', 'Uciekła? Tak szybko?'],
  ['father', 'Źle wymierzyłem. Moja wina.'],
  ['mother', 'Chodźcie. Nie stójmy tu.']
];

const BOW_KINDS = ['workbench', 'crate', 'bookshelf'];

export const createHuntingState = () => ({ hasBow: false, tries: 0, lastAt: null });

/**
 * Łuk leży tam, gdzie ktoś trzymałby go latami: w piwnicy przy warsztacie, potem przy skrzyniach albo półce.
 * Część mebli jest splądrowana (`searchable: false`), więc liczą się tylko te do przeszukania.
 * @param {number} level kondygnacja (-1: piwnica)
 */
export function isBowFurniture(item, level, furniture) {
  if (level !== -1) return false;
  const rest = furniture.filter((f) => f.searchable);
  const spot = BOW_KINDS.map((kind) => rest.find((f) => f.kind === kind)).find(Boolean) ?? rest[0];
  return item === spot;
}

/** Kto ominął piwnicę na ranczu, znajdzie go w pierwszej przeszukanej szopie albo stodole po drodze. */
export const isBowShed = (prop) => prop.kind === 'shed' && !prop.id.startsWith('ranch_');

export function sanitizeHunting(raw) {
  return {
    hasBow: raw?.hasBow === true,
    tries: Number.isFinite(raw?.tries) ? Math.max(0, Math.floor(raw.tries)) : 0,
    lastAt: Number.isFinite(raw?.lastAt) ? raw.lastAt : null
  };
}

export const getHuntingSkill = (tries) => SKILLS.find((s) => tries >= s.from);
export const getHuntingRange = (distance) => RANGES.find((r) => distance <= r.to);

/** Powód, dla którego Ojciec teraz nie strzeli, albo `null`. */
export function getHuntObstacle(hunting, father, gameHours, nightFactor) {
  if (hunting.lastAt !== null && gameHours - hunting.lastAt < GAP_HOURS) return 'Na dziś wystarczy polowania.';
  if (nightFactor > DARK_FROM) return 'Za ciemno, żeby strzelać.';
  if (father.health < TOO_WEAK || father.illness?.stage === 'acute') return 'Ojciec jest za słaby, żeby naciągnąć łuk.';
  if (father.fatigue >= TOO_TIRED) return 'Ojcu drżą ręce ze zmęczenia.';
  return null;
}

/** @param {{ isRain: boolean, isMurky: boolean }} weather `isMurky`: mgła albo śnieg */
export function getHitChance(tries, distance, { isRain, isMurky }) {
  const weather = isMurky ? -0.12 : isRain ? -0.08 : 0;
  return Math.max(0.1, Math.min(0.7, getHuntingSkill(tries).accuracy + getHuntingRange(distance).bonus + weather));
}

/** Wynik próby. Ta sama próba w tym samym świecie daje ten sam los, więc wczytanie gry go nie zmienia. */
export function resolveHunt({ seed, tries, distance, weather }) {
  let h = Math.imul(seed ^ Math.imul(tries + 1, 0x9e3779b1), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  const roll = ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  const isHit = roll < getHitChance(tries, distance, weather);
  return {
    isHit,
    food: isHit ? getHuntingSkill(tries).food : 0,
    minutes: MISS_MINUTES + (isHit ? HIT_EXTRA_MINUTES : 0),
    fatigue: MISS_FATIGUE + (isHit ? HIT_EXTRA_FATIGUE : 0),
    line: (isHit ? HIT_LINES : MISS_LINES)[tries % HIT_LINES.length]
  };
}

const ARROW_SEC = 0.45;
const DARK_SEC = 1.1;
const TAP_RADIUS_PX = 26;

/**
 * Wybór sarny dotknięciem, przycisk „poluj” przy niej i lot strzały.
 * @param {{ getDeers: () => object[], getHunter: () => {x: number, y: number}, isAutoAim: () => boolean, onShoot: (deer: object, distance: number) => object, onDone: (deer: object, result: object) => void }} options
 *   `onShoot` zwraca wynik z `resolveHunt`, `onDone` rozlicza go, gdy strzała doleci (po trafieniu: w ciemności)
 */
export function createHunt({ getDeers, getHunter, isAutoAim, onShoot, onDone }) {
  const btn = document.createElement('button');
  btn.id = 'hunt-btn';
  btn.type = 'button';
  btn.hidden = true;
  btn.setAttribute('data-ui-hit', 'true');
  document.body.appendChild(btn);
  let target = null;
  let shot = null;
  const getDistance = (deer) => Math.hypot(deer.x - getHunter().x, deer.y - getHunter().y);

  function shoot() {
    if (!target || shot) return;
    const from = { ...getHunter() };
    const result = onShoot(target, getDistance(target));
    if (result) shot = { deer: target, from, to: { x: target.x, y: target.y - 3 }, result, sec: 0, isDone: false };
    target = null;
  }
  btn.addEventListener('click', shoot);

  return {
    shoot,
    hasTarget: () => Boolean(target),
    isShooting: () => Boolean(shot),
    clear() {
      target = null;
    },
    /** Zaznacza sarnę pod palcem. `bufferPerPx`: ile pikseli świata mieści się w pikselu okna. */
    selectAt(x, y, bufferPerPx) {
      const reach = Math.max(12, TAP_RADIUS_PX * bufferPerPx);
      target = getDeers().filter((d) => d.state !== 'flee' && Math.hypot(d.x - x, d.y - 3 - y) < reach)
        .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0] ?? null;
      return Boolean(target);
    },
    update(dt) {
      if (target && (target.state === 'flee' || !getDeers().includes(target))) target = null;
      if (!shot) {
        // Joystick nie dotyka świata, więc bliska sarna zaznacza się sama
        if (isAutoAim()) {
          target = getDeers().filter((d) => d.state !== 'flee' && getDistance(d) <= RANGES[0].to)
            .sort((a, b) => getDistance(a) - getDistance(b))[0] ?? null;
        }
        return;
      }
      shot.sec += dt;
      if (!shot.isDone && shot.sec >= ARROW_SEC + (shot.result.isHit ? DARK_SEC / 2 : 0)) {
        shot.isDone = true;
        onDone(shot.deer, shot.result);
      }
      if (shot.sec >= ARROW_SEC + (shot.result.isHit ? DARK_SEC : 0)) shot = null;
    },
    /**
     * @param {(p: {x: number, y: number}) => {x: number, y: number}} toWindow punkt świata w pikselach okna
     * @returns {boolean} czy można teraz strzelić
     */
    sync(toWindow, isHidden) {
      btn.hidden = !target || isHidden;
      if (btn.hidden) return false;
      const label = `poluj · ${getHuntingRange(getDistance(target)).label}`;
      if (btn.textContent !== label) btn.textContent = label;
      const p = toWindow(target);
      const x = Math.max(8, Math.min(window.innerWidth - btn.offsetWidth - 8, p.x - btn.offsetWidth / 2));
      const y = Math.max(8, Math.min(window.innerHeight - 60, p.y + 8));
      btn.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      return true;
    },
    /** Strzała w świecie gry. */
    renderArrow(c) {
      if (!shot || shot.sec >= ARROW_SEC) return;
      const t = shot.sec / ARROW_SEC;
      const { from, to } = shot;
      const angle = Math.atan2(to.y - from.y + 6, to.x - from.x);
      const x = from.x + (to.x - from.x) * t;
      const y = from.y - 6 + (to.y - from.y + 6) * t - Math.sin(t * Math.PI) * 9;
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i < 4 ? '#8a744f' : '#cfc3ab';
        c.fillRect(Math.round(x - Math.cos(angle) * i), Math.round(y - Math.sin(angle) * i), 1, 1);
      }
    },
    /** Ściemnienie po trafieniu: wtedy mija czas, a sarna znika. */
    getDarkness() {
      if (!shot || !shot.result.isHit || shot.sec < ARROW_SEC) return 0;
      return Math.min(1, Math.sin(((shot.sec - ARROW_SEC) / DARK_SEC) * Math.PI) * 1.3);
    }
  };
}
