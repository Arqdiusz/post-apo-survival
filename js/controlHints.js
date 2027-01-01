// controlHints.js — podpowiedzi sterowania: drobny podpis pod kwestią, zależny od urządzenia. Rodzina nigdy nie mówi o klawiszach.
// Treść trafia do pola `hint` w queueDialogue() (js/dialogue.js), rysuje ją js/dialogueView.js. Do Kroniki nie wchodzi.

/** Kolejność: `mouse` komputer, `touch` stukanie w ekran, `pad` joystick na telefonie. */
const HINTS = Object.freeze({
  walk: {
    mouse: 'ruch: WSAD albo kliknięcie · rodzina: Tab',
    touch: 'dotknij ziemi, żeby iść · „rodzina” po prawej',
    pad: 'joystick prowadzi · „rodzina” po prawej'
  },
  house: {
    mouse: 'szafki: E · nocleg: Tab',
    touch: 'szafki: dwa szybkie dotknięcia · nocleg: „rodzina”',
    pad: 'szafki: przycisk pod prawym kciukiem · nocleg: „rodzina”'
  },
  dark: {
    mouse: 'latarka: F',
    touch: '„zapal latarkę” po prawej',
    pad: '„zapal latarkę” po prawej'
  },
  axe: {
    mouse: 'naprawa: Tab, potem „sprzęt”',
    touch: 'naprawa: „rodzina”, potem „sprzęt”',
    pad: 'naprawa: „rodzina”, potem „sprzęt”'
  }
});

/** @param {keyof typeof HINTS} id @param {'mouse' | 'touch' | 'pad'} controls */
export const getControlHint = (id, controls) => HINTS[id][controls];
