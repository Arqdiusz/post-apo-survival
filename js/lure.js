// lure.js — „błysk w oddali”: drzwi szopy albo blacha kontenera łapią światło w nocy, mgle i ulewie.
// Ma kusić, żeby zejść z drogi w trudnych warunkach. Nie sugeruje ludzi: to tylko metal.
// Czysty widok i proste reguły; żadnego nowego łupu, błyskają obiekty, które i tak stoją w świecie.

export const LURE = Object.freeze({
  range: 620, // z tej odległości widać błysk
  minDist: 60, // tuż obok nie jest już potrzebny
  cycleSec: 7
});

/** Szopa, stodoła, warsztat (`shelterOnly`) albo kontener. */
export function isLure(o) {
  return o.shelterOnly === true || o.kind === 'container';
}

/** Punkt, który błyska: drzwi budynku albo środek kontenera. */
export function getLurePoint(o) {
  if (!o.door) return { x: o.x, y: o.y };
  const lx = o.door.offsetX;
  const ly = o.d / 2;
  const ca = Math.cos(o.angle);
  const sa = Math.sin(o.angle);
  return { x: o.x + lx * ca - ly * sa, y: o.y + lx * sa + ly * ca };
}

/** Jasność błysku 0..1: krótkie mignięcie, a zaraz po nim słabsze drugie (drzwi kołyszą się na wietrze). */
export function getLureGlow(o, dist, timeSec) {
  if (dist > LURE.range || dist < LURE.minDist) return 0;
  const t = (timeSec + Math.abs(o.x * 0.37 + o.y * 0.11)) % LURE.cycleSec;
  const flash = (start, length) => (t > start && t < start + length ? Math.sin(((t - start) / length) * Math.PI) : 0);
  return Math.max(flash(0, 0.7), 0.55 * flash(1, 0.5));
}

/** Chłodny błysk metalu nad warstwą mroku; poza kadrem przysuwa się do krawędzi widocznego obrazu. */
export function renderLureLight(ctx, screenX, screenY, glow, fog, view) {
  if (glow < 0.03) return;
  const pad = 14;
  const x = Math.round(Math.max(view.x + pad, Math.min(view.x + view.w - pad, screenX)));
  const y = Math.round(Math.max(view.y + pad, Math.min(view.y + view.h - pad, screenY)));
  const r = 14 + 18 * fog; // mgła rozlewa światło
  const halo = ctx.createRadialGradient(x, y, 1, x, y, r);
  halo.addColorStop(0, `rgba(214,226,230,${(0.42 * glow).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(190,206,214,0)');
  ctx.save();
  ctx.fillStyle = halo;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = glow;
  ctx.fillStyle = '#eef4f2';
  const arm = Math.round(1 + 4 * glow);
  ctx.fillRect(x - arm, y, arm * 2 + 1, 1);
  ctx.fillRect(x, y - Math.ceil(arm / 2), 1, Math.ceil(arm / 2) * 2 + 1);
  ctx.fillRect(x - 1, y - 1, 3, 3);
  ctx.restore();
}
