// film.js — wspólny kadr filmowy dla krótkich scen w świecie: pasy, zbliżenie kamery, jedna podpowiedź na dole.
// Sceny (js/huntLesson.js, js/childCrawl.js) podają tylko, dokąd patrzeć; obraz wycina z bufora js/game.js.

/** @typedef {{ x: number, y: number, zoom: number, speed: number }} FilmPlan punkt w świecie, krotność i tempo dojazdu */

/**
 * @param {() => {x: number, y: number}} getStart skąd rusza kamera, gdy ujęcie się zaczyna
 * @param {() => void} onCloseQuiet krzyżyk przy cichej podpowiedzi sterowania
 */
export function createFilm(getStart, onCloseQuiet) {
  const bars = document.createElement('div');
  bars.id = 'cine-bars';
  const hint = document.createElement('div');
  hint.id = 'lesson-hint';
  const hintText = document.createElement('span');
  const hintClose = document.createElement('button');
  Object.assign(hintClose, { type: 'button', className: 'note-x', ariaLabel: 'Zamknij' });
  hintClose.setAttribute('data-ui-hit', 'true');
  hint.append(hintText, hintClose);
  /** Podpowiedź zamknięta krzyżykiem; wraca dopiero, gdy po drodze była inna. */
  let closedText = '';
  hintClose.addEventListener('click', () => {
    if (hint.classList.contains('is-quiet')) onCloseQuiet();
    else closedText = hintText.textContent;
  });
  document.body.append(bars, hint);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let camera = null;

  /** @param {FilmPlan | null} plan `null`: powrót do zwykłego kadru */
  function aim(plan, dt, isInstant = false) {
    const { x, y, zoom, speed } = plan ?? { ...getStart(), zoom: 1, speed: 3.4 };
    if (!camera) {
      if (zoom === 1) return;
      camera = { ...getStart(), zoom: 1 };
    }
    const k = isInstant || reducedMotion.matches ? 1 : 1 - Math.exp(-dt * speed);
    camera.x += (x - camera.x) * k;
    camera.y += (y - camera.y) * k;
    camera.zoom += (zoom - camera.zoom) * k;
    // Pełna krotność pikseli, gdy ujęcie stoi
    if (Math.abs(camera.zoom - zoom) < 0.01) camera.zoom = zoom;
    if (camera.zoom === 1) camera = null;
  }

  return {
    aim,
    /** Ktoś prosił system o mniej ruchu. */
    isStill: () => reducedMotion.matches,
    isClosed(text) {
      if (text && text !== closedText) closedText = '';
      return Boolean(text) && text === closedText;
    },
    /** Pasy i podpowiedź. Zwraca wycinek bufora `{ x, y, zoom }` albo `null`. */
    present({ isCinematic, text, isQuiet = false, shakeX = 0 }, { camX, camY, w, h }) {
      document.body.classList.toggle('is-cinematic', isCinematic);
      if (text) {
        if (hintText.textContent !== text) hintText.textContent = text;
        hint.classList.toggle('is-quiet', isQuiet);
      }
      hint.classList.toggle('is-shown', Boolean(text));
      if (!camera) return null;
      const viewW = w / camera.zoom;
      const viewH = h / camera.zoom;
      const shake = reducedMotion.matches ? 0 : shakeX;
      return {
        x: Math.round(Math.max(0, Math.min(w - viewW, camera.x - camX - viewW / 2 + shake))),
        y: Math.round(Math.max(0, Math.min(h - viewH, camera.y - camY - viewH / 2))),
        zoom: camera.zoom
      };
    }
  };
}
