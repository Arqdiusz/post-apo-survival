// startScreen.js — ekran startowy: tytuł na tle świata, wybór drogi i zachęta do gry w poziomie.
// Zachęta tylko podpowiada: w pionie gra działa tak samo. Style są w css/looks.css (#start-screen).

const SKIP_KEY = 'postapo_skip_start';
const START_KEYS = new Set(['Enter', ' ', 'e', 'E']);

/** Po „Nowa droga” strona ładuje się od nowa i ma od razu zacząć grę. */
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
 * @param {{ saveLabel: string, isSkipped: boolean, onNewGame: () => void, onRotate: () => void }} options
 *   `saveLabel` opisuje zapis, pusty oznacza brak zapisu.
 */
export function createStartScreen({ saveLabel, isSkipped, onNewGame, onRotate }) {
  const root = document.getElementById('start-screen');
  const goBtn = document.getElementById('start-go');
  const newBtn = document.getElementById('start-new');
  let isOpen = !consumeSkip() && !isSkipped;
  let isNewArmed = false;

  function close() {
    isOpen = false;
    root.classList.add('is-leaving');
    document.body.classList.remove('is-starting');
    goBtn.blur();
  }

  root.hidden = !isOpen;
  document.body.classList.toggle('is-starting', isOpen);
  goBtn.querySelector('span').textContent = saveLabel ? 'idziemy dalej' : 'ruszamy';
  goBtn.querySelector('small').textContent = saveLabel;
  newBtn.hidden = !saveLabel;

  goBtn.addEventListener('click', close);
  newBtn.addEventListener('click', () => {
    if (!isNewArmed) {
      isNewArmed = true;
      newBtn.textContent = 'obecna droga przepadnie, na pewno?';
      return;
    }
    try {
      sessionStorage.setItem(SKIP_KEY, '1');
    } catch {
      // Tryb prywatny: po prostu jeszcze raz pokaże się ekran startowy
    }
    onNewGame();
  });
  document.getElementById('start-rotate').addEventListener('click', onRotate);
  root.addEventListener('transitionend', () => {
    if (!isOpen) root.hidden = true;
  });
  // Skróty gry (Tab, P, F) nie mogą działać pod ekranem startowym
  window.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    e.stopImmediatePropagation();
    if (!START_KEYS.has(e.key) || root.contains(document.activeElement)) return;
    e.preventDefault();
    close();
  }, true);

  return { isOpen: () => isOpen };
}
