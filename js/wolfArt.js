// wolfArt.js — rysunek wilka i tego, co go zapowiada: ślady, wrony, oczy odbijające światło, kamyk, krzyk.
// Tylko rysowanie w świecie gry (piksele 1:1). Zasady: js/wolf.js, przebieg sceny: js/wolfScene.js.

const FUR = Object.freeze({ back: '#2c2b29', body: '#4a4741', belly: '#6b6559', leg: '#3a3731', muzzle: '#857c6b', nose: '#11100e', ear: '#201f1d', eye: '#b08d3e', blood: '#7c2822' });

/**
 * @param {CanvasRenderingContext2D} c
 * @param {{ x: number, y: number, facing: number, pose: 'stand'|'walk'|'run'|'crouch'|'leap'|'waver'|'lie', phase: number, lift?: number, isHurt?: boolean }} wolf `lift` unosi go w skoku
 */
export function drawWolf(c, { x, y, facing, pose, phase, lift = 0, isHurt = false }) {
  const ox = Math.round(x);
  const oy = Math.round(y);
  const dir = facing < 0 ? -1 : 1;
  const top = oy - Math.round(lift);
  const px = (lx, ly, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(dir === 1 ? ox + lx : ox - lx - w + 1, top + ly, w, h);
  };
  c.fillStyle = 'rgba(14,15,12,0.34)';
  c.fillRect(ox - 5, oy, 10, 1);
  c.fillRect(ox - 4, oy + 1, 8, 1);

  if (pose === 'lie') {
    px(-5, -2, 9, 2, FUR.body);
    px(-4, -3, 6, 1, FUR.back);
    px(4, -2, 3, 1, FUR.muzzle);
    px(3, -3, 1, 1, FUR.ear);
    px(-7, -1, 2, 1, FUR.back);
    px(-1, 0, 4, 1, FUR.blood);
    return;
  }
  const low = pose === 'crouch' ? 1 : 0;
  const swing = pose === 'walk' || pose === 'run' ? Math.sin(phase) : 0;
  const step = swing > 0.2 ? 1 : swing < -0.2 ? -1 : 0;

  // Nogi: w biegu i skoku wyciągnięte, w przysiadzie podkulone
  if (pose === 'leap' || (pose === 'run' && step > 0)) {
    px(-6, -2, 2, 1, FUR.leg);
    px(-5, -3, 2, 1, FUR.leg);
    px(4, -2, 3, 1, FUR.leg);
    px(3, -3, 2, 1, FUR.leg);
  } else {
    const h = 3 - low;
    px(-4 + step, -h, 1, h, FUR.leg);
    px(-2 - step, -h, 1, h, FUR.back);
    px(2 - step, -h, 1, h, FUR.back);
    px(3 + step, isHurt ? -h - 1 : -h, 1, h, FUR.leg);
  }
  // Tułów: ciemny grzbiet, jaśniejszy brzuch, najeżony kark w przysiadzie
  px(-5, -6 + low, 8, 1, FUR.back);
  px(0, -7 + low, 4, 1, FUR.back);
  px(-5, -5 + low, 9, 1, FUR.body);
  px(-5, -4 + low, 2, 1, FUR.body);
  px(-1, -4 + low, 5, 1, FUR.body);
  px(1, -3 + low, 3, 1, FUR.belly);
  if (pose === 'crouch') px(0, -6, 3, 1, FUR.ear);
  if (isHurt) px(1, -4 + low, 1, 2, FUR.blood);
  // Ogon: spokojny w dół, podkulony przy wahaniu, w biegu i skoku poziomo
  if (pose === 'waver') {
    px(-5, -3, 1, 2, FUR.back);
    px(-4, -2, 1, 1, FUR.back);
  } else if (pose === 'leap' || pose === 'run') px(-8, -5, 3, 1, FUR.back);
  else {
    px(-6, -5 + low, 1, 2, FUR.back);
    px(-7, -4 + low, 1, 3, FUR.back);
  }
  // Głowa: nisko przed skokiem, przy wahaniu odwrócona do lasu
  const headY = { crouch: -5, leap: -8, waver: -8, run: -7 }[pose] ?? -8;
  if (pose === 'waver') {
    px(3, headY + 1, 3, 2, FUR.body);
    px(2, headY + 2, 1, 1, FUR.muzzle);
    px(3, headY, 1, 1, FUR.ear);
    px(5, headY, 1, 1, FUR.ear);
    return;
  }
  px(3, headY + 2, 2, 2, FUR.body);
  px(4, headY + 1, 3, 2, FUR.body);
  px(7, headY + 2, 2, 1, FUR.muzzle);
  px(8, headY + 2, 1, 1, FUR.nose);
  if (pose === 'crouch' || pose === 'leap') px(3, headY + 1, 2, 1, FUR.ear); // uszy położone
  else {
    px(4, headY - 1, 1, 2, FUR.ear);
    px(6, headY, 1, 1, FUR.ear);
  }
  px(6, headY + 1, 1, 1, FUR.eye);
  if (pose === 'crouch' || pose === 'leap') px(7, headY + 3, 2, 1, '#cfc6b2'); // zęby
}

/** Oczy nad warstwą mroku: odbijają światło latarki, pochodni albo księżyca. */
export function drawWolfEyes(c, { x, y, facing, pose }, sec) {
  if (pose === 'lie' || (sec % 3.7) < 0.14) return; // mrugnięcie
  const dir = facing < 0 ? -1 : 1;
  const ex = Math.round(x) + 6 * dir;
  const ey = Math.round(y) + (pose === 'crouch' ? -4 : -7);
  const glow = c.createRadialGradient(ex, ey, 0, ex, ey, 6);
  glow.addColorStop(0, 'rgba(226,190,92,0.5)');
  glow.addColorStop(1, 'rgba(226,190,92,0)');
  c.fillStyle = glow;
  c.fillRect(ex - 6, ey - 6, 12, 12);
  c.fillStyle = '#f0d27c';
  c.fillRect(ex, ey, 1, 1);
  c.fillRect(ex - 2 * dir, ey, 1, 1);
}

/** Ślady łap przecinające drogę rodziny; `shown` 0..1 to jak długi odcinek już widać. */
export function drawWolfTracks(c, { x, y, angle }, shown, isSnowy) {
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  const count = Math.round(13 * shown);
  for (let i = 0; i < count; i++) {
    const along = (i - 6) * 8;
    const side = i % 2 ? 2 : -2;
    const px = Math.round(x + ux * along - uy * side + Math.sin(i * 2.1));
    const py = Math.round(y + uy * along + ux * side);
    c.fillStyle = isSnowy ? 'rgba(74,90,104,0.85)' : 'rgba(24,20,14,0.72)';
    c.fillRect(px, py, 2, 2);
    c.fillRect(px - 1, py - 1, 1, 1);
    c.fillRect(px + 2, py - 1, 1, 1);
    if (!isSnowy) {
      c.fillStyle = 'rgba(190,172,136,0.28)';
      c.fillRect(px, py + 2, 2, 1);
    }
  }
}

/** Wrony zrywają się z drzew i lecą w stronę przeciwną do wilka. `sec` od startu. */
export function drawCrows(c, { x, y, angle }, sec) {
  for (let i = 0; i < 7; i++) {
    const t = sec - i * 0.13;
    if (t < 0) continue;
    const spread = angle + (i - 3) * 0.16;
    const way = 12 * t + 26 * t * t;
    const px = Math.round(x + (i % 3) * 7 - 7 + Math.cos(spread) * way);
    const py = Math.round(y - 22 - (i % 2) * 6 + Math.sin(spread) * way - 30 * Math.min(1, t));
    const isUp = Math.sin(t * 17 + i * 1.7) > 0;
    c.fillStyle = '#191a18';
    c.fillRect(px - 2, py, 5, 2);
    c.fillRect(px - 5, py + (isUp ? -2 : 2), 4, 1);
    c.fillRect(px + 2, py + (isUp ? -2 : 2), 4, 1);
    c.fillRect(px - 3, py + (isUp ? -1 : 1), 2, 1);
    c.fillRect(px + 2, py + (isUp ? -1 : 1), 2, 1);
    c.fillStyle = 'rgba(14,15,12,0.16)';
    c.fillRect(px - 2, py + 40, 5, 1);
  }
}

/** Kamyk po łuku; `t` 0..1. Po upadku podnosi trochę kurzu. */
export function drawPebble(c, from, to, t) {
  if (t <= 0) return;
  if (t < 1) {
    const x = Math.round(from.x + (to.x - from.x) * t);
    const y = Math.round(from.y - 5 + (to.y - from.y + 5) * t - Math.sin(t * Math.PI) * 14);
    c.fillStyle = '#d8d0bd';
    c.fillRect(x, y, 2, 1);
    c.fillStyle = '#8d8575';
    c.fillRect(x, y + 1, 2, 1);
    return;
  }
  const life = (t - 1) * 2.2;
  if (life > 1) return;
  for (let i = 0; i < 7; i++) {
    c.fillStyle = `rgba(190,172,136,${(0.6 * (1 - life)).toFixed(2)})`;
    c.fillRect(Math.round(to.x + Math.cos(i * 0.9) * 6 * life), Math.round(to.y - Math.abs(Math.sin(i * 0.9)) * 5 * life), 1, 1);
  }
}

/** Krzyk: krótkie łuki rozchodzące się w stronę wilka. */
export function drawShout(c, from, angle, t) {
  if (t <= 0 || t >= 1) return;
  for (let ring = 0; ring < 3; ring++) {
    const k = t * 1.6 - ring * 0.25;
    if (k <= 0 || k >= 1) continue;
    c.fillStyle = `rgba(232,222,196,${(0.75 * (1 - k)).toFixed(2)})`;
    const r = 5 + k * 20;
    for (let i = -4; i <= 4; i++) c.fillRect(Math.round(from.x + Math.cos(angle + i * 0.11) * r), Math.round(from.y - 6 + Math.sin(angle + i * 0.11) * r), 1, 1);
  }
}

/** Zamach nożem: jasna smuga przed Ojcem. */
export function drawSlash(c, at, angle, t) {
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < 9; i++) {
    const a = angle - 1 + (i / 8) * 2;
    if (i / 8 > t * 1.5) break;
    c.fillStyle = `rgba(226,228,222,${(0.9 * (1 - t)).toFixed(2)})`;
    c.fillRect(Math.round(at.x + Math.cos(a) * 7), Math.round(at.y - 5 + Math.sin(a) * 6), 1, 1);
  }
}
