// controlHints.js — podpowiedzi sterowania: jedno krótkie, ciche zdanie na dole ekranu, osobno od tego, co mówi rodzina.
// Zależy od urządzenia. Gdy na ekranie i tak widać przycisk albo joystick, podpowiedzi nie ma.
// Rysuje je wspólny podpis z js/film.js (#lesson-hint).

/** `mouse` komputer, `touch` stukanie w ekran, `pad` joystick na telefonie. */
const HINTS = Object.freeze({
  walk: { mouse: 'idź klawiszami WSAD albo kliknij ziemię', touch: 'dotknij ziemi, żeby iść' },
  house: { mouse: 'przenocujesz w panelu rodziny: Tab', touch: 'przenocujesz w panelu „rodzina”', pad: 'przenocujesz w panelu „rodzina”' },
  dark: { mouse: 'latarkę zapala F' },
  axe: { mouse: 'siekierę naprawisz w panelu rodziny: Tab', touch: 'siekierę naprawisz w panelu „rodzina”', pad: 'siekierę naprawisz w panelu „rodzina”' }
});
const WAIT_SEC = 1.6; // najpierw gracz czyta, co ktoś powiedział
const SHOW_SEC = 6;

/** @param {() => 'mouse' | 'touch' | 'pad'} getControls */
export function createControlHints(getControls) {
  let text = '';
  let sec = 0;
  return {
    /** @param {keyof typeof HINTS} id */
    show(id) {
      text = HINTS[id][getControls()] ?? '';
      sec = 0;
    },
    /** Tekst na teraz. Pod menu i w scenach czas stoi, żeby podpowiedź nie minęła niezauważona. */
    update(dt, isHidden) {
      if (!text || isHidden) return '';
      sec += dt;
      if (sec > WAIT_SEC + SHOW_SEC) text = '';
      return sec > WAIT_SEC ? text : '';
    }
  };
}
