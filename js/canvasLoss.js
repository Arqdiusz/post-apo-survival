// canvasLoss.js — telefon potrafi skasować obrazki gry (teren, cienie, korony), gdy przeglądarka jest w tle.
// Po powrocie zamawia ich narysowanie od nowa. Nie zna gry: dostaje płótna do obserwacji i funkcję odświeżającą.

/** Krótsze zniknięcie (pasek powiadomień) nie kasuje obrazków. */
const MIN_HIDDEN_MS = 1000;
/** Przywracanie płócien trwa chwilę i zgłasza się osobno dla każdego, więc zgłoszenia łączą się w jedno. */
const SETTLE_MS = 150;
/** Przeglądarka bywa, że kasuje je dopiero po powrocie i bez zgłoszenia, więc przez chwilę sprawdzamy sam teren. */
const CHECK_TIMES_MS = [700, 2000, 5000, 10000];

/**
 * @param {HTMLCanvasElement[]} canvases płótna, których przywrócenie oznacza utratę wszystkich
 * @param {() => HTMLCanvasElement | null} getSample gotowy kawałek terenu: nigdy nie ma czystej czerni
 * @param {() => void} onLost rysuje wszystko od nowa
 */
export function watchCanvasLoss(canvases, getSample, onLost) {
  let hiddenAt = 0;
  let settleTimer = 0;
  let checkTimers = [];
  const probe = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });

  function isBlank() {
    const sample = getSample();
    if (!sample) return false;
    probe.clearRect(0, 0, 1, 1);
    probe.drawImage(sample, sample.width >> 1, sample.height >> 1, 1, 1, 0, 0, 1, 1);
    const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
    return r + g + b === 0;
  }

  const redrawSoon = () => {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(onLost, SETTLE_MS);
  };
  for (const canvas of canvases) canvas.addEventListener('contextrestored', redrawSoon);

  document.addEventListener('visibilitychange', () => {
    checkTimers.forEach(clearTimeout);
    checkTimers = [];
    if (document.visibilityState === 'hidden') {
      hiddenAt = performance.now();
      return;
    }
    if (performance.now() - hiddenAt < MIN_HIDDEN_MS) return;
    onLost();
    checkTimers = CHECK_TIMES_MS.map((ms) => setTimeout(() => {
      if (isBlank()) onLost();
    }, ms));
  });
}
