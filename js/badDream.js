// badDream.js — „Zły sen”: przebieg sekwencji i jej obraz. Nie zna DOM ani zapisu gry.
// Zamiast ekranu przegranej: odbarwienie -> błysk -> pobudka w ostatnim bezpiecznym odpoczynku.

export const BAD_DREAM_TIMING = Object.freeze({
  fadeSec: 0.9,  // świat traci kolor i ciemnieje
  flashSec: 0.25, // krótki biały błysk; na jego szczycie odtwarzamy odpoczynek
  wakeSec: 1.1   // obraz wraca
});

export const BAD_DREAM_LINES = Object.freeze({
  father: 'Ojciec budzi się gwałtownie. To był tylko sen.',
  mother: 'Matka budzi się gwałtownie. To był tylko sen.'
});

export function createBadDreamState() {
  return { active: false, elapsed: 0, dreamerRole: 'father', woke: false };
}

/** Uruchamia sen. Gdy załamało się Dziecko, śni Matka; w pozostałych przypadkach załamany rodzic. */
export function startBadDream(state, collapsedRole) {
  state.active = true;
  state.elapsed = 0;
  state.woke = false;
  state.dreamerRole = collapsedRole === 'father' ? 'father' : 'mother';
}

/** Przesuwa sekwencję. Zwraca `true` dokładnie raz: w chwili, gdy trzeba odtworzyć odpoczynek. */
export function updateBadDream(state, dt) {
  if (!state.active) return false;
  const { fadeSec, flashSec, wakeSec } = BAD_DREAM_TIMING;
  state.elapsed += dt;
  if (state.elapsed >= fadeSec + flashSec + wakeSec) state.active = false;
  if (!state.woke && state.elapsed >= fadeSec + flashSec) {
    state.woke = true;
    return true;
  }
  return false;
}

export function renderBadDream(ctx, state, w, h) {
  if (!state.active) return;
  const { fadeSec, flashSec, wakeSec } = BAD_DREAM_TIMING;
  const t = state.elapsed;
  ctx.save();
  if (t < fadeSec + flashSec) {
    const fade = Math.min(1, t / fadeSec);
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = `rgba(128, 128, 128, ${fade.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(11, 11, 9, ${(fade * 0.7).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }
  const white = t < fadeSec
    ? 0
    : t < fadeSec + flashSec
      ? (t - fadeSec) / flashSec
      : Math.max(0, 1 - (t - fadeSec - flashSec) / wakeSec);
  if (white > 0) {
    ctx.fillStyle = `rgba(232, 222, 196, ${white.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}
