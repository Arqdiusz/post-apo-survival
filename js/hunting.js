// hunting.js — łuk i polowanie na sarny w najmniejszym zakresie: jeden przedmiot, jedna akcja „Poluj”, jedna liczba wprawy.
// Liczby: docs/HUNTING_SPEC.md i docs/GAME_RULES.md. Mięso to zwykłe Jedzenie, strzał nikt nie liczy. Wynik zależy od numeru świata.

import { isLaidUp } from './injuries.js';
import { getSearchPlace } from './inventory.js';

const SHOT_MINUTES = 30;
export const COLLECT = Object.freeze({ minutes: 20, fatigue: 6 });
const SHOT_FATIGUE = 14;
/** Wypoczęty Ojciec ma siły na około trzy próby; potem musi odpocząć. Pierwsza lekcja nie czeka na pełne siły. */
const TOO_TIRED = 60;
const TOO_TIRED_LESSON = 85;
const CARCASS_HOURS = 24;
const COLLECT_REACH = 26;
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
  ['mother', 'Ugotuję z tego coś ciepłego.'],
  ['father', 'Nic się nie zmarnuje.']
];
export const MISS_LINES = [
  ['father', 'Już jej nie ma.'],
  ['mother', 'Nie szkodzi. Spróbujemy jeszcze raz.'],
  ['child', 'Uciekła? Tak szybko?'],
  ['father', 'Źle wymierzyłem. Moja wina.'],
  ['mother', 'Chodźcie. Nie stójmy tu.']
];

export const createHuntingState = () => ({ hasBow: false, tries: 0, carcasses: [], lesson: 'waiting' });

/** Łuk leży w pierwszym aucie albo szopie, które rodzina przeszuka w drodze; na ranczu jeszcze go nie ma. */
export const isBowPlace = (prop) => ['car', 'truck', 'shed'].includes(getSearchPlace(prop)) && !prop.id.startsWith('ranch_');

export function sanitizeHunting(raw) {
  return {
    hasBow: raw?.hasBow === true,
    tries: Number.isFinite(raw?.tries) ? Math.max(0, Math.floor(raw.tries)) : 0,
    /** Upolowane sarny, po które trzeba podejść: `{ x, y, facing, food, at }` */
    carcasses: (Array.isArray(raw?.carcasses) ? raw.carcasses : [])
      .filter((c) => c && [c.x, c.y, c.at].every(Number.isFinite) && c.food > 0 && c.food <= 3)
      .map(({ x, y, facing, food, at }) => ({ x, y, facing: facing < 0 ? -1 : 1, food: Math.floor(food), at })),
    /** Pierwsza lekcja (js/huntLesson.js); kto już strzelał, nie potrzebuje jej. */
    lesson: raw?.lesson === 'done' || (raw?.lesson !== 'waiting' && raw?.tries > 0) ? 'done' : 'waiting'
  };
}

export const getHuntingSkill = (tries) => SKILLS.find((s) => tries >= s.from);
export const getHuntingRange = (distance) => RANGES.find((r) => distance <= r.to);

/** Powód, dla którego Ojciec teraz nie strzeli, albo `null`. */
export function getHuntObstacle(hunting, father, nightFactor) {
  if (nightFactor > DARK_FROM) return 'Za ciemno, żeby strzelać.';
  if (isLaidUp(father)) return 'Ojciec nie ustoi na tej nodze.';
  if (father.health < TOO_WEAK || father.illness?.stage === 'acute') return 'Ojciec jest za słaby, żeby naciągnąć łuk.';
  if (father.fatigue >= (hunting.lesson === 'waiting' ? TOO_TIRED_LESSON : TOO_TIRED)) return 'Ojcu drżą ręce ze zmęczenia. Najpierw musi odpocząć.';
  return null;
}

/** Sarny, które jeszcze leżą; po dobie zabiera je las. */
export const getCarcasses = (hunting, gameHours) => hunting.carcasses.filter((c) => gameHours - c.at < CARCASS_HOURS);

/** Upolowana sarna w zasięgu ręki albo `null`. */
export function getCarcassInReach(hunting, gameHours, x, y) {
  const getDistance = (c) => Math.hypot(c.x - x, c.y - y);
  return getCarcasses(hunting, gameHours).filter((c) => getDistance(c) <= COLLECT_REACH).sort((a, b) => getDistance(a) - getDistance(b))[0] ?? null;
}

/** @param {{ isRain: boolean, isMurky: boolean }} weather `isMurky`: mgła albo śnieg */
export function getHitChance(tries, distance, { isRain, isMurky }) {
  const weather = isMurky ? -0.12 : isRain ? -0.08 : 0;
  return Math.max(0.1, Math.min(0.7, getHuntingSkill(tries).accuracy + getHuntingRange(distance).bonus + weather));
}

/** Wynik próby. Ta sama próba w tym samym świecie daje ten sam los, więc wczytanie gry go nie zmienia. */
export function resolveHunt({ seed, tries, distance, weather, isSure = false }) {
  let h = Math.imul(seed ^ Math.imul(tries + 1, 0x9e3779b1), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  const roll = ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  const isHit = isSure || roll < getHitChance(tries, distance, weather);
  return {
    isHit,
    food: isHit ? getHuntingSkill(tries).food : 0,
    minutes: SHOT_MINUTES,
    fatigue: SHOT_FATIGUE,
    line: (isHit ? HIT_LINES : MISS_LINES)[tries % HIT_LINES.length]
  };
}

/** Łuk w rękach strzelca i strzała w locie; `sec` od naciągnięcia cięciwy. */
export function drawBowShot(c, shot) {
  const { from, to, sec, drawSec, endSec } = shot;
  const angle = Math.atan2(to.y - from.y + 6, to.x - from.x);
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  const dot = (x, y, along, across, color) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x + ux * along - uy * across), Math.round(y + uy * along + ux * across), 1, 1);
  };
  // Cięciwa idzie do tyłu, chwilę stoi i wraca, gdy strzała wylatuje
  const pull = sec < drawSec ? 3 * Math.min(1, sec / (drawSec * 0.6)) : 0;
  const hand = { x: from.x + ux * 3, y: from.y - 6 + uy * 3 };
  for (let i = -4; i <= 4; i++) {
    dot(hand.x, hand.y, -pull * (1 - Math.abs(i) / 4) - 1, i, 'rgba(207,195,171,0.7)');
    dot(hand.x, hand.y, 1.6 - (i * i) / 7, i, '#6b4a2b');
  }
  const t = (sec - drawSec) / (endSec - drawSec);
  const tip = t <= 0
    ? { x: hand.x + ux * (4 - pull), y: hand.y + uy * (4 - pull) }
    : { x: from.x + (to.x - from.x) * t, y: from.y - 6 + (to.y - from.y + 6) * t - Math.sin(t * Math.PI) * 9 };
  for (let i = 0; i < 6; i++) dot(tip.x, tip.y, -i, 0, i < 4 ? '#8a744f' : '#cfc3ab');
}

const DRAW_SEC = 0.35;
const ARROW_SEC = 0.45;
const DARK_SEC = 1.1;
const TAP_RADIUS_PX = 26;

/**
 * Wybór sarny dotknięciem, przycisk „poluj” przy niej i lot strzały.
 * @param {{ getDeers: () => object[], getHunter: () => {x: number, y: number}, isAutoAim: () => boolean, onShoot: (deer: object, distance: number) => object, onDone: (deer: object, result: object) => void }} options
 *   `onShoot` zwraca wynik z `resolveHunt` (i ewentualnie własne `drawSec`, `flightSec`), `onDone` rozlicza go, gdy strzała doleci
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
  let gather = null;
  const getDistance = (deer) => Math.hypot(deer.x - getHunter().x, deer.y - getHunter().y);

  function shoot() {
    if (!target || shot || gather) return;
    const from = { ...getHunter() };
    const result = onShoot(target, getDistance(target));
    if (result) {
      const { drawSec = DRAW_SEC, flightSec = ARROW_SEC } = result;
      shot = { deer: target, from, to: { x: target.x, y: target.y - 3 }, result, sec: 0, drawSec, endSec: drawSec + flightSec, isDone: false };
    }
    target = null;
  }
  btn.addEventListener('click', shoot);

  return {
    shoot,
    hasTarget: () => Boolean(target),
    isBusy: () => Boolean(shot || gather),
    /** Zbieranie sarny: ekran na chwilę ciemnieje, w ciemności mija czas i działa `onDark`. */
    gather(onDark) {
      if (shot || gather) return;
      target = null;
      gather = { sec: 0, onDark };
    },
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
      if (gather) {
        gather.sec += dt;
        if (gather.onDark && gather.sec >= DARK_SEC / 2) {
          gather.onDark();
          gather.onDark = null;
        }
        if (gather.sec >= DARK_SEC) gather = null;
        return;
      }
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
      if (!shot.isDone && shot.sec >= shot.endSec) {
        shot.isDone = true;
        onDone(shot.deer, shot.result);
      }
      if (shot.isDone) shot = null;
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
    /** Na czym skupić wzrok: najpierw Ojciec z łukiem, potem lecąca strzała. Bez strzału `null`. */
    getShotPoint() {
      if (!shot) return null;
      const t = Math.max(0, Math.min(1, (shot.sec - shot.drawSec) / (shot.endSec - shot.drawSec)));
      return { x: shot.from.x + (shot.to.x - shot.from.x) * t, y: shot.from.y - 6 + (shot.to.y - shot.from.y + 6) * t, isFlying: t > 0 };
    },
    /** Łuk w rękach Ojca i strzała w świecie gry. */
    renderArrow(c) {
      if (!shot || shot.sec >= shot.endSec) return;
      drawBowShot(c, shot);
    },
    /** Ściemnienie przy zbieraniu sarny. */
    getDarkness() {
      return gather ? Math.min(1, Math.sin((gather.sec / DARK_SEC) * Math.PI) * 1.3) : 0;
    }
  };
}
