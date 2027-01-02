// childCrawl.js — Dziecko wchodzi tam, gdzie dorosły się nie zmieści: zgniecione auto, szopa z zawalonym wejściem.
// - Stan zapisany: `survivalState.crawls`; pierwsze dwa wejścia uczą gracza: najpierw bez ryzyka, potem z ostrzeżeniem Matki.
// - Logika: isShedJammed(), createJammedGap(); karty i skutki ma js/interactions.js, zasady ryzyka js/verticalAccess.js.
// - Scena: createChildCrawl(): Dziecko podchodzi, znika w środku, coś słychać, wraca. Ta sama scena pokazuje też
//   Ojca i Matkę przy zwykłym zdarzeniu podczas szukania (js/searchScenes.js).

import { createTalkPlayer } from './childTalk.js';
import { updateFacing } from './family.js';
import { createGap } from './verticalAccess.js';

const JAMMED_SHARE = 0.12;

/** `car`: pierwsze auto już było; `shedId`: szopa z pierwszym ostrzeżeniem Matki. */
export const createCrawlState = () => ({ car: false, shedId: null });
export const sanitizeCrawls = (raw) => ({ car: raw?.car === true, shedId: typeof raw?.shedId === 'string' ? raw.shedId : null });

/** Szopa w drodze z zapadniętym dachem. Rancho jest zawsze otwarte. `hash` zależy od miejsca i numeru świata. */
export const isShedJammed = (building, hash) => building.shelterOnly === true && !building.id.startsWith('ranch_') && (hash % 1000) / 1000 < JAMMED_SHARE;

/** Co czeka w zawalonej szopie. Przy pierwszej Matka zawsze ostrzega, a Dziecko wraca najwyżej z zadrapaniami. */
export function createJammedGap(rnd, isFirst) {
  const gap = createGap(rnd);
  if (gap.resource === 'meds') gap.resource = 'parts'; // leków nikt nie trzymał w szopie
  return isFirst ? { ...gap, kind: 'scratch', worry: true, resource: 'parts', amount: 3 } : gap;
}

export const CAR_CRAWL = Object.freeze({
  minutes: 10,
  fatigue: 3,
  morale: 3,
  resource: 'food',
  amount: 2,
  title: 'Zgniecione auto',
  text: 'Dach siadł prawie na fotele, a drzwi ani drgną, nawet pod łomem. Z tyłu leży plecak, ale przez puste okno wchodzi tylko ręka Ojca. „Ja się zmieszczę!”, mówi Dziecko.',
  found: 'W plecaku były dwie puszki.'
});

export const JAMMED_SHED = Object.freeze({
  title: 'Zawalone wejście',
  text: 'Dach siadł na drzwi. Nisko w ścianie brakuje dwóch desek, a następnej nie wolno ruszyć, bo trzyma resztę dachu. Zmieści się tylko Dziecko. Można też odgruzować drzwi.',
  worry: 'Matka łapie Dziecko za rękaw. „Poczekaj. Te belki ledwo się trzymają, może ci się coś stać.” Jeśli pójdzie, może wrócić z ranami.'
});

const say = (...lines) => ({ lines: lines.map(([speakerRole, text]) => ({ speakerRole, text })) });
/** `inside`: rozmowa przez ścianę, `after`: po powrocie, `hint`: czego to uczy. */
export const CRAWL_SCENES = Object.freeze({
  car: {
    inside: say(['father', 'I jak, dosięgniesz?'], ['child', 'Mam! Zaczepił się… Już.']),
    after: say(['child', 'Patrzcie, puszki!'], ['mother', 'Bez ciebie byśmy tego nie wyjęli.']),
    hint: 'Dziecko zmieści się tam, gdzie dorośli nie wejdą'
  },
  firstShed: {
    inside: say(['mother', 'Powoli. Mów do nas.'], ['child', 'Są skrzynki… Coś tu trzeszczy.']),
    after: say(['child', 'Mam. Tylko ręka mnie szczypie.'], ['mother', 'Pokaż. Mogło być dużo gorzej.']),
    hint: 'gdy Matka ostrzega, Dziecku naprawdę może się coś stać'
  },
  shed: { inside: say(['mother', 'Powoli. Mów do nas.']), after: null, hint: '' }
});

const WALK_SPEED = 26; // px na sekundę
const CRACK_SEC = 0.9;
const QUIET_SEC = 0.7;
const HINT_SEC = 6;
const DEPTH = 15; // tyle przed Ojcem jest wejście

/**
 * @param {object} options
 * @param {ReturnType<import('./film.js').createFilm>} options.film
 * @param {() => object} options.getFather
 * @param {(role: string) => object} options.getPerson postać, którą scena prowadzi
 * @param {() => boolean} options.isBusy otwarta karta: podpowiedź czeka
 * @param {() => void} options.onHold zatrzymuje rodzinę
 */
export function createChildCrawl({ film, getFather, getPerson, isBusy, onHold }) {
  const talk = createTalkPlayer();
  /** 'idle' → 'go' → 'quiet' → 'inside' → 'crack' → 'back' → 'after' → 'hint' → 'idle' */
  let phase = 'idle';
  let sec = 0;
  let scene = null;
  let door = null;
  let home = null;
  let onDone = null;
  let fate = 'safe';

  const getActor = () => getPerson(scene.role ?? 'child');
  const isActive = () => phase !== 'idle' && phase !== 'hint';
  /** @param {string} next */
  const enter = (next, lines = null) => {
    phase = next;
    sec = 0;
    if (lines) talk.play(lines);
  };

  /** Prowadzi Dziecko do punktu; `true`, gdy doszło. */
  function walkTo(target, dt) {
    const child = getActor();
    const dx = target.x - child.x;
    const dy = target.y - child.y;
    const left = Math.hypot(dx, dy);
    const stride = WALK_SPEED * dt;
    child.isMoving = left > stride;
    if (!child.isMoving) {
      Object.assign(child, { x: target.x, y: target.y });
      return true;
    }
    child.walkPhase += dt * 11;
    updateFacing(child, dx, dy);
    child.x += (dx / left) * stride;
    child.y += (dy / left) * stride;
    return false;
  }

  function comeBack() {
    getActor().isHidden = false;
    enter('back');
  }

  return {
    isActive,
    talk,
    /**
     * @param {keyof typeof CRAWL_SCENES | object} id scena stąd albo z getSearchScene()
     * @param {{x: number, y: number}} place auto albo szopa
     * @param {() => void} done skutki, po rozmowie
     * @param {'safe' | 'scratch' | 'death'} [outcome] w bezpiecznym miejscu nic się nie osuwa, po śmierci nikt nie wraca
     */
    play(id, place, done, outcome = 'safe') {
      const father = getFather();
      scene = CRAWL_SCENES[id] ?? id;
      const child = getActor();
      const reach = Math.hypot(place.x - father.x, place.y - father.y) || 1;
      const part = Math.min(1, DEPTH / reach);
      door = { x: father.x + (place.x - father.x) * part, y: father.y + (place.y - father.y) * part };
      home = { x: child.x, y: child.y, facing: child.facing };
      onDone = done;
      fate = outcome;
      onHold();
      enter('go');
    },
    /** @param {boolean} [isTap] dotknięcie poza kwestią: komentarz dalej czeka na × */
    skip(isTap = false) {
      if (talk.isActive()) {
        if (!isTap || !talk.view.isHeld) talk.next();
      } else if (scene?.isQuick && isActive()) {
        // Krótką scenkę da się przewinąć prosto do komentarza
        Object.assign(getActor(), home, { isHidden: false, isMoving: false });
        enter('after', scene.after);
      }
    },
    update(dt) {
      if (phase === 'idle') return;
      if (phase === 'hint' && isBusy()) return;
      talk.update(dt);
      sec += dt;
      if (phase === 'go' && walkTo(door, dt)) {
        getActor().isHidden = scene.isInside ?? true;
        enter('quiet');
      } else if (phase === 'quiet' && scene.isQuick) {
        // Kto nie wchodzi do środka, szarpie się na miejscu
        if (!getActor().isHidden) getActor().x = door.x + Math.round(Math.sin(sec * 14) * 0.7);
        if (sec <= scene.workSec) return;
        if (scene.breaks) enter('crack');
        else comeBack();
      } else if (phase === 'quiet' && sec > QUIET_SEC) enter('inside', scene.inside);
      else if (phase === 'inside' && !talk.isActive()) {
        if (fate !== 'safe') enter('crack');
        else comeBack();
      } else if (phase === 'crack' && sec > CRACK_SEC + QUIET_SEC) {
        comeBack();
        if (fate === 'death') {
          Object.assign(getActor(), home);
          enter('idle');
          onDone();
        }
      } else if (phase === 'back' && walkTo(home, dt)) {
        getActor().facing = home.facing;
        enter('after', scene.after);
      } else if (phase === 'after' && !talk.isActive()) {
        enter('hint');
        onDone();
      } else if (phase === 'hint' && (sec > HINT_SEC || !scene.hint)) enter('idle');
    },
    /** Ujęcie dla js/film.js. */
    getView: (isHidden) => ({
      isCinematic: isActive(),
      text: phase === 'hint' && !isHidden && !isBusy() ? scene.hint : '',
      shakeX: phase === 'crack' && sec < CRACK_SEC ? Math.sin(sec * 70) * 2.4 * (1 - sec / CRACK_SEC) : 0
    }),
    moveCamera(dt) {
      film.aim(isActive() ? { x: (door.x + home.x) / 2, y: (door.y + home.y) / 2 - 6, zoom: scene.isQuick ? 5 : 4, speed: scene.isQuick ? 4 : 2.8 } : null, dt);
    },
    /** Kurz z wejścia: trochę, gdy Dziecko szpera, dużo, gdy coś się osuwa. */
    renderDust(c) {
      if (phase !== 'quiet' && phase !== 'inside' && phase !== 'crack') return;
      const isCrack = phase === 'crack';
      const count = isCrack ? 26 : 5;
      for (let i = 0; i < count; i++) {
        const life = isCrack ? sec / (CRACK_SEC + QUIET_SEC) : (sec * 0.5 + i / count) % 1;
        const angle = i * 2.4;
        const spread = (isCrack ? 7 + (i % 5) * 3 : 5) * Math.sqrt(life);
        const alpha = (1 - life) * (isCrack ? 0.7 : 0.35);
        if (alpha < 0.03) continue;
        c.fillStyle = `rgba(190,172,136,${alpha.toFixed(2)})`;
        const size = isCrack && i % 3 === 0 ? 2 : 1;
        c.fillRect(Math.round(door.x + Math.cos(angle) * spread), Math.round(door.y - 4 + Math.sin(angle) * spread * 0.6 - life * 5), size, size);
      }
    }
  };
}
