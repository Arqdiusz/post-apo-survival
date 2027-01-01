// huntLesson.js — pierwsza lekcja polowania, tuż po znalezieniu łuku. Uczy świat i rodzina, nie okienka z instrukcją.
// Kolejne chwile: Dziecko zauważa sarnę, podejście do kropkowanej linii, strzał z bliska, rozmowa po wszystkim.
// - Stan zapisany: `hunting.lesson` ('waiting' | 'done'); przerwana lekcja zaczyna się później od nowa.
// - Logika: createHuntLesson(); samą sarnę ustawia i prowadzi js/wildlife.js (`isStaged`), strzał js/hunting.js.

import { createTalkPlayer } from './childTalk.js';

/** Stąd Ojciec ma pewną rękę; sarna podnosi głowę dopiero bliżej. */
export const LESSON_REACH = 150;
/** Tu zatrzymuje się rodzina, gdy gracz dotknie samej sarny. */
export const LESSON_STAND = 138;
export const LESSON_SHOT = Object.freeze({ drawSec: 1.5, flightSec: 1 });

const READY_SEC = 3;      // spokój po znalezieniu łuku, zanim pojawi się sarna
const RETRY_SEC = 12;     // po przerwanej lekcji
const TOO_FAR = 430;
const LOOK_SEC = 3.2;
const WRAP_SEC = 7;
const LINE_DOTS = 130;
const FILM_PHASES = ['spot', 'look', 'plan', 'shot', 'after'];

const say = (...lines) => ({ lines: lines.map(([speakerRole, text]) => ({ speakerRole, text })) });
const TALKS = {
  spot: say(['child', 'Cicho. Tam dalej coś stoi.']),
  plan: say(['father', 'Sarna. Pasie się i jeszcze nas nie słyszy.']),
  approach: say(['father', 'Stąd nie trafię. Podejdźmy, ale powoli.']),
  aim: say(['mother', 'Stójcie. Bliżej nas usłyszy.'], ['father', 'Stąd trafię.']),
  scared: [
    say(['child', 'Uciekła!'], ['father', 'Nic się nie stało, stanęła dalej. Tym razem zatrzymamy się wcześniej.']),
    say(['mother', 'Znowu za blisko. Dajmy jej więcej miejsca.'])
  ],
  after: say(['mother', 'Dziękujemy, sarno.'], ['child', 'A bolało ją?'], ['father', 'Krótko. Dlatego podeszliśmy tak blisko.'], ['father', 'Następnym razem mogę spudłować.'])
};
const AIM_HINTS = {
  touch: ['dotknij sarny', 'teraz „poluj”'],
  pad: ['„poluj” pod prawym kciukiem', '„poluj” pod prawym kciukiem'],
  mouse: ['kliknij sarnę', 'teraz „poluj” albo E']
};

/**
 * @param {object} options
 * @param {() => {x: number, y: number}} options.getHunter
 * @param {() => object} options.getHunting zapisany stan łuku
 * @param {() => boolean} options.isCalm czy teraz jest dobra chwila: dwór, dzień, pogoda, sprawny Ojciec
 * @param {() => object | null} options.stageDeer stawia spokojną sarnę na widoku albo zwraca `null`
 * @param {(deer: object) => void} options.releaseDeer oddaje ją zwykłemu życiu
 * @param {() => {hasTarget: boolean, shotPoint: object | null}} options.getHunt
 * @param {() => 'touch' | 'pad' | 'mouse'} options.getControls
 * @param {() => void} options.onHold zatrzymuje rodzinę
 */
export function createHuntLesson({ getHunter, getHunting, isCalm, stageDeer, releaseDeer, getHunt, getControls, onHold }) {
  const talk = createTalkPlayer();
  const bars = document.createElement('div');
  bars.id = 'cine-bars';
  const hint = document.createElement('div');
  hint.id = 'lesson-hint';
  document.body.append(bars, hint);
  /** 'idle' → 'spot' → 'look' (sarna z bliska) → 'plan' → 'approach' ⇄ 'aim' → 'shot' → 'after' → 'wrap' → 'idle' */
  let phase = 'idle';
  let deer = null;
  let scares = 0;
  let sec = 0;
  let wait = READY_SEC;
  let camera = null; // { x, y, zoom } w świecie, tylko w ujęciach filmowych

  const isCinematic = () => FILM_PHASES.includes(phase);
  const getDistance = () => Math.hypot(deer.x - getHunter().x, deer.y - getHunter().y);

  function enter(next, lines = null) {
    phase = next;
    sec = 0;
    if (lines) talk.play(lines);
    if (isCinematic()) onHold();
  }

  function abort() {
    releaseDeer(deer);
    deer = null;
    talk.stop();
    wait = RETRY_SEC;
    enter('idle');
  }

  function getHint() {
    if (phase === 'approach') return 'podejdź do kropkowanej linii';
    if (phase === 'aim') return AIM_HINTS[getControls()][getHunt().hasTarget ? 1 : 0];
    if (phase === 'wrap') return 'jedna próba na dobę · z bliska trafia się częściej';
    return '';
  }

  /** Dokąd patrzy kamera i jak blisko; bez ujęcia wraca do zwykłego kadru. */
  function getShotPlan() {
    const father = getHunter();
    if (phase === 'look') return { x: deer.x, y: deer.y - 4, zoom: 6, speed: 2.4 };
    if (phase === 'plan') return { x: (father.x + deer.x) / 2, y: (father.y + deer.y) / 2, zoom: 2, speed: 2.6 };
    if (phase === 'shot') {
      const point = getHunt().shotPoint;
      return point ? { ...point, zoom: 3, speed: point.isFlying ? 9 : 4 } : { x: father.x, y: father.y, zoom: 2, speed: 9 };
    }
    return { x: father.x, y: father.y - 6, zoom: phase === 'after' || phase === 'spot' ? 2 : 1, speed: 3.4 };
  }

  function moveCamera(dt, isInstant) {
    const plan = getShotPlan();
    if (!camera) {
      if (plan.zoom === 1) return;
      camera = { x: getHunter().x, y: getHunter().y, zoom: 1 };
    }
    const k = isInstant ? 1 : 1 - Math.exp(-dt * plan.speed);
    camera.x += (plan.x - camera.x) * k;
    camera.y += (plan.y - camera.y) * k;
    camera.zoom += (plan.zoom - camera.zoom) * k;
    // Pełna krotność pikseli, gdy ujęcie stoi
    if (Math.abs(camera.zoom - plan.zoom) < 0.01) camera.zoom = plan.zoom;
    if (camera.zoom === 1) camera = null;
  }

  function step(dt) {
    sec += dt;
    if (phase === 'idle') {
      const { hasBow, lesson } = getHunting();
      if (!hasBow || lesson !== 'waiting') return;
      wait = isCalm() ? wait - dt : Math.max(wait, READY_SEC);
      if (wait > 0) return;
      deer = stageDeer();
      wait = 1;
      if (!deer) return;
      scares = 0;
      enter('spot', TALKS.spot);
    } else if (phase === 'spot') {
      if (!talk.isActive()) enter('look');
    } else if (phase === 'look') {
      // Sarna skubie trawę, podnosi głowę, nasłuchuje i wraca do jedzenia
      deer.headDown = sec < 1.3 || sec > 2.6;
      if (sec > LOOK_SEC) enter('plan', TALKS.plan);
    } else if (phase === 'plan') {
      if (!talk.isActive()) enter('approach', TALKS.approach);
    } else if (phase === 'approach' || phase === 'aim') {
      const distance = getDistance();
      if (!isCalm() || distance > TOO_FAR) abort();
      else if (deer.state === 'flee') {
        if (phase !== 'approach' || sec > 0.5) {
          enter('approach', TALKS.scared[Math.min(scares, TALKS.scared.length - 1)]);
          scares++;
        }
        sec = 0;
      } else if (phase === 'approach' && distance <= LESSON_REACH) {
        onHold();
        enter('aim', TALKS.aim);
      } else if (phase === 'aim' && distance > LESSON_REACH + 25) enter('approach', TALKS.approach);
    } else if (phase === 'after') {
      if (!talk.isActive()) enter('wrap');
    } else if (phase === 'wrap' && sec > WRAP_SEC) enter('idle');
  }

  return {
    isActive: () => phase !== 'idle' && phase !== 'wrap',
    isCinematic,
    /** Kwestia i podpis dla js/dialogueView.js. */
    talk,
    /** W lekcji liczy się tylko ta jedna sarna i dopiero z bliska. */
    filterDeers: (deers) => (phase === 'idle' || phase === 'wrap' ? deers : phase === 'aim' ? [deer] : []),
    /** Dotknięta sarna jest za daleko: rodzina podejdzie na dobrą odległość, zamiast ją spłoszyć. */
    getStandPoint(x, y) {
      if (phase !== 'approach' || deer.state === 'flee' || Math.hypot(deer.x - x, deer.y - y) > LESSON_STAND) return null;
      const father = getHunter();
      const part = LESSON_STAND / Math.max(LESSON_STAND, getDistance());
      return { x: deer.x + (father.x - deer.x) * part, y: deer.y + (father.y - deer.y) * part };
    },
    skip() {
      if (phase === 'look') sec = LOOK_SEC;
      else if (phase !== 'shot') talk.next();
    },
    /** Cisza, a sarna podnosi głowę. */
    onShoot() {
      talk.stop();
      Object.assign(deer, { headDown: false, grazeTimer: 9 });
      enter('shot');
    },
    /** Strzał rozliczony, w ciemności: sarny już nie ma, kamera stoi przy rodzinie. */
    onShotDone() {
      getHunting().lesson = 'done';
      deer = null;
      enter('after');
      moveCamera(0, true);
      talk.play(TALKS.after);
    },
    restart() {
      if (phase !== 'idle') abort();
      wait = 1;
    },
    update(dt) {
      if (phase !== 'idle') talk.update(dt);
      step(dt);
    },
    /** Kadr filmowy, pasy i podpowiedź. Zwraca wycinek bufora `{ x, y, zoom }` albo `null`. */
    present(dt, isHidden, { camX, camY, w, h }) {
      moveCamera(dt, false);
      document.body.classList.toggle('is-cinematic', isCinematic());
      const text = isHidden ? '' : getHint();
      if (text && hint.textContent !== text) hint.textContent = text;
      hint.classList.toggle('is-shown', Boolean(text));
      if (!camera) return null;
      const viewW = w / camera.zoom;
      const viewH = h / camera.zoom;
      return {
        x: Math.round(Math.max(0, Math.min(w - viewW, camera.x - camX - viewW / 2))),
        y: Math.round(Math.max(0, Math.min(h - viewH, camera.y - camY - viewH / 2))),
        zoom: camera.zoom
      };
    },
    /** Linia na ziemi: dokąd trzeba dojść. Najmocniej widać ją od strony rodziny. */
    renderLine(c, timeSec) {
      if ((phase !== 'approach' && phase !== 'aim') || deer.state === 'flee') return;
      const father = getHunter();
      const toFather = Math.atan2(father.y - deer.y, father.x - deer.x);
      const shown = Math.min(1, sec / 0.8) * (phase === 'aim' ? Math.max(0, 1 - sec / 1.2) : 1);
      for (let i = 0; i < LINE_DOTS; i++) {
        const angle = (i / LINE_DOTS) * Math.PI * 2;
        const near = Math.max(0, Math.cos(angle - toFather)) ** 3;
        const alpha = shown * near * (0.72 + 0.2 * Math.sin(timeSec * 3 - i * 0.5));
        if (alpha < 0.03) continue;
        c.fillStyle = `rgba(240,214,150,${alpha.toFixed(2)})`;
        c.fillRect(Math.round(deer.x + Math.cos(angle) * LESSON_REACH), Math.round(deer.y + Math.sin(angle) * LESSON_REACH), 2, 1);
      }
      if (phase !== 'aim' || getHunt().shotPoint) return;
      // Narożniki wokół sarny, jak przy rzeczach do przeszukania
      const half = 9 + Math.round(Math.sin(timeSec * 4));
      c.fillStyle = 'rgba(240,214,150,0.85)';
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const x = Math.round(deer.x) + sx * half;
          const y = Math.round(deer.y) - 3 + sy * (half - 2);
          c.fillRect(sx < 0 ? x : x - 2, y, 3, 1);
          c.fillRect(x, sy < 0 ? y : y - 2, 1, 3);
        }
      }
    }
  };
}
