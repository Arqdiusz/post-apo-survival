// startScreen.js — ekran startowy: tytuł na tle świata widzianego z większej odległości, wybór drogi.
// Po wyborze kamera zbliża się do rodziny (`zoomFrames` w js/game.js), a dopiero potem rusza gra.
// Style są w css/ui.css (#start-screen).

const SKIP_KEY = 'postapo_skip_start';
const START_KEYS = new Set(['Enter', ' ', 'e', 'E']);

/** O tyle szerzej niż w grze widać świat za ekranem startowym. */
export const START_VIEW_SCALE = 1.25;
const ZOOM_SEC = 1.6;
/** Wejście do domu zaczyna się, gdy kamera jest już blisko. */
const ENTER_FROM_SEC = 0.9;
const ENTER_SEC = 1.1;
/** Nowa droga po przeładowaniu: chwila widoku z daleka przed zbliżeniem. */
const NEW_GAME_PAUSE_MS = 500;

/** Po „Nowa droga” strona ładuje się od nowa i pokazuje samo zbliżenie, bez pytań. */
function consumeSkip() {
  try {
    const isSkipped = sessionStorage.getItem(SKIP_KEY) === '1';
    sessionStorage.removeItem(SKIP_KEY);
    return isSkipped;
  } catch {
    return false;
  }
}

/**
 * @param {{ saveLabel: string, isSkipped: boolean, isKnown: boolean, difficulties: { id: string, name: string, hint: string }[], getDifficulty: () => string, onDifficulty: (id: string) => void, onNewGame: (hasLessons: boolean) => void, onSkipLessons: () => void, onLeave: () => void }} options
 *   `saveLabel` opisuje zapis, pusty oznacza brak zapisu; `isKnown`: lekcje już tu ktoś widział, więc można je pominąć; `onLeave` woła się tuż przed zbliżeniem kamery.
 */
export function createStartScreen({ saveLabel, isSkipped, isKnown, difficulties, getDifficulty, onDifficulty, onNewGame, onSkipLessons, onLeave }) {
  const root = document.getElementById('start-screen');
  const goBtn = document.getElementById('start-go');
  const newBtn = document.getElementById('start-new');
  const knownBtn = document.getElementById('start-known');
  const isNewGame = consumeSkip();
  /** 'open' (widok z daleka), 'zoom' (zbliżenie) albo 'done' (gra). */
  let phase = isSkipped ? 'done' : 'open';
  let zoomSec = 0;
  let isNewArmed = false;

  function close() {
    if (phase !== 'open') return;
    onLeave();
    phase = 'zoom';
    root.classList.add('is-leaving');
    goBtn.blur();
  }

  /** Posuwa zbliżenie; bez animacji, gdy system prosi o ograniczenie ruchu. */
  function advance(dt, isIndoors) {
    if (phase !== 'zoom') return;
    zoomSec += dt;
    const total = isIndoors ? ENTER_FROM_SEC + ENTER_SEC : ZOOM_SEC;
    if (zoomSec < total && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    phase = 'done';
    root.hidden = true;
    document.body.classList.remove('is-starting');
  }

  root.hidden = phase === 'done' || isNewGame;
  document.body.classList.toggle('is-starting', phase === 'open');
  if (phase === 'open' && isNewGame) setTimeout(close, NEW_GAME_PAUSE_MS);
  goBtn.querySelector('span').textContent = saveLabel ? 'idziemy dalej' : 'ruszamy';
  goBtn.querySelector('small').textContent = saveLabel;
  newBtn.hidden = !saveLabel;
  // Przy zapisanej grze „znam już drogę” pokazuje się dopiero po „nowa droga”, z tym samym ostrzeżeniem
  knownBtn.hidden = !isKnown || Boolean(saveLabel);

  // Trudność wybiera się przed nową drogą; później zmienia się ją w menu
  const choice = document.getElementById('start-difficulty');
  choice.hidden = Boolean(saveLabel);
  const choiceButtons = difficulties.map(({ id, name }) => {
    const btn = document.createElement('button');
    Object.assign(btn, { type: 'button', textContent: name });
    btn.setAttribute('data-ui-hit', 'true');
    btn.addEventListener('click', () => {
      onDifficulty(id);
      syncChoice();
      btn.blur();
    });
    return btn;
  });
  choice.querySelector('p').append('trudność ', ...choiceButtons);
  function syncChoice() {
    const active = difficulties.findIndex(({ id }) => id === getDifficulty());
    choiceButtons.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === active)));
    choice.querySelector('small').textContent = difficulties[active].hint;
  }
  syncChoice();

  function startAnew(hasLessons) {
    try {
      sessionStorage.setItem(SKIP_KEY, '1');
    } catch {
      // Tryb prywatny: po prostu jeszcze raz pokaże się ekran startowy
    }
    onNewGame(hasLessons);
  }

  goBtn.addEventListener('click', close);
  newBtn.addEventListener('click', () => {
    if (!isNewArmed) {
      isNewArmed = true;
      newBtn.textContent = 'obecna droga przepadnie, na pewno?';
      knownBtn.hidden = !isKnown;
      choice.hidden = false;
      return;
    }
    startAnew(true);
  });
  knownBtn.addEventListener('click', () => {
    if (saveLabel) {
      startAnew(false);
      return;
    }
    onSkipLessons();
    close();
  });
  // Skróty gry (Tab, P, F) nie mogą działać pod ekranem startowym
  window.addEventListener('keydown', (e) => {
    if (phase === 'done') return;
    e.stopImmediatePropagation();
    if (!START_KEYS.has(e.key) || root.contains(document.activeElement)) return;
    e.preventDefault();
    close();
  }, true);

  const part = (from, length) => Math.max(0, Math.min(1, (zoomSec - from) / length));
  return {
    /** Gra stoi, póki widać ekran startowy i póki kamera się zbliża. */
    isOpen: () => phase !== 'done',
    isFarView: () => phase === 'open',
    getZoom: () => part(0, ZOOM_SEC),
    getEntry: () => (phase === 'open' ? 0 : part(ENTER_FROM_SEC, ENTER_SEC)),
    advance
  };
}
