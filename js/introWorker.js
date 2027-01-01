// introWorker.js — czołówka w osobnym wątku: układanie świata zajmuje główny wątek na sekundy, a ruch zostaje płynny.
// Wiadomości przychodzą z js/intro.js.

import { createIntroPlayer } from './introPlayer.js';

let player = null;
self.onmessage = ({ data }) => {
  if (data.canvas) player = createIntroPlayer({ canvas: data.canvas, isStill: data.isStill, onStart: () => self.postMessage('start'), onEnd: () => self.postMessage('end') });
  if (data.size) player.resize(...data.size);
  if (data.state) player.setState(data.state);
};
