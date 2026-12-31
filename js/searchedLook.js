// searchedLook.js — wygląd obiektów świata PO przeszukaniu (W2.4). Czysty widok: tylko rysuje.
// Zasada: bryła zostaje ta sama, ale przygasa i widać na niej otwarte, puste wnętrze.
// Zebrane drewno znika, zostaje po nim płaski ślad bez kolizji (patrz clearsWhenSearched).

const DIM = 'rgba(16,14,11,0.30)';
const INSIDE = '#0f0c09';
const INSIDE_EDGE = '#2f271e';
const WOOD_LEAF = '#8a6d4b';
const WOOD_LEAF_DARK = '#4d3b29';
const METAL_LEAF = '#8b8a7e';
const METAL_LEAF_DARK = '#4a4a43';
const BARK = '#4d3927';
const BARK_LIGHT = '#7a5d42';
const SAWDUST = '#a88a5e';

/** Każdy wpis to lista [kolor, x, y, szer., wys.] w lokalnym układzie obiektu. */
const LOOKS = {
  // Wrak na ranczu: podniesiona maska, otwarte drzwi, pusty bagażnik
  wreck: [
    [DIM, -9, -5, 18, 9],
    [INSIDE, 5, -3, 3, 5],
    [METAL_LEAF, 9, -4, 2, 7],
    [INSIDE, -8, -3, 3, 5],
    [METAL_LEAF_DARK, -2, 4, 5, 1],
    [METAL_LEAF, -2, 5, 5, 1]
  ],
  // Ciężarówka: tylne drzwi naczepy na oścież, kabina otwarta
  roadside_truck: [
    [DIM, -21, -7, 42, 14],
    [INSIDE, -21, -5, 7, 10],
    [INSIDE_EDGE, -15, -5, 1, 10],
    [METAL_LEAF, -26, -8, 6, 2],
    [METAL_LEAF, -26, 6, 6, 2],
    [INSIDE, 11, 4, 5, 2],
    [METAL_LEAF, 11, 7, 5, 1]
  ],
  // Auto z przyczepą: pusta skrzynia przyczepki, otwarte drzwi auta
  car_trailer: [
    [DIM, -16, -6, 31, 12],
    [INSIDE_EDGE, -14, -3, 8, 7],
    [INSIDE, -13, -2, 6, 5],
    [METAL_LEAF, -17, -3, 2, 7],
    [INSIDE, 5, 3, 4, 2],
    [METAL_LEAF, 5, 6, 4, 1]
  ],
  // Kontener: wrota na oścież
  container: [
    [DIM, -15, -6, 30, 12],
    [INSIDE, 6, -4, 9, 8],
    [INSIDE_EDGE, 5, -4, 1, 8],
    [METAL_LEAF, 14, -8, 6, 2],
    [METAL_LEAF, 14, 6, 6, 2]
  ],
  // Skrzynie: puste, wieka zdjęte i rzucone obok
  crate_pile: [
    [INSIDE_EDGE, -5, -3, 5, 5],
    [INSIDE, -4, -2, 3, 3],
    [INSIDE_EDGE, 1, -1, 4, 4],
    [INSIDE, 2, 0, 2, 2],
    [WOOD_LEAF_DARK, -8, 5, 7, 2],
    [WOOD_LEAF, -8, 4, 7, 1],
    [WOOD_LEAF, 7, -3, 1, 5]
  ],
  // Samotna szopa: drzwi otwarte na zewnątrz
  shed: [
    [DIM, -16, -10, 32, 21],
    [INSIDE, -4, 6, 8, 5],
    [WOOD_LEAF_DARK, 4, 9, 7, 4],
    [WOOD_LEAF, 4, 9, 7, 2]
  ],
  tractor: [
    [DIM, -6, -5, 12, 10],
    [INSIDE, 0, -2, 4, 4],
    [METAL_LEAF, 0, -4, 4, 1]
  ],
  machinery: [
    [DIM, -7, -4, 14, 7],
    [INSIDE, -4, -2, 6, 3],
    [METAL_LEAF, -4, 4, 6, 1]
  ],
  // Zebrane szczapy: kora, trociny i dwa patyki na ziemi
  woodpile: [
    ['rgba(38,29,20,0.42)', -6, -2, 12, 5],
    [BARK, -5, -1, 4, 1],
    [BARK_LIGHT, 1, 1, 3, 1],
    [SAWDUST, -2, 1, 1, 1],
    [SAWDUST, 3, -1, 1, 1],
    [BARK, 4, 2, 1, 1]
  ],
  // Pocięty pień: krótki kikut i trociny
  fallen_log: [
    ['rgba(38,29,20,0.36)', -4, -1, 9, 3],
    ['#2d2319', -6, -2, 3, 4],
    ['#a38963', -4, -1, 1, 2],
    [SAWDUST, -1, 0, 2, 1],
    [SAWDUST, 2, 1, 1, 1],
    [BARK_LIGHT, 3, -1, 2, 1]
  ]
};

/** Czy po zebraniu obiekt znika z mapy razem z kolizją (drewno), zamiast zostać jako pusta bryła. */
export function clearsWhenSearched(prop) {
  return prop.searchableWood === true;
}

/** Kolider obiektu; drewno jest oznaczone, żeby po zebraniu dało się przejść (`clearedBy`). */
export function getPropCollider(prop) {
  if (!prop.collider || !clearsWhenSearched(prop)) return prop.collider;
  return { ...prop.collider, clearedBy: prop.id };
}

function drawLook(c, look, x, y, angle) {
  c.save();
  c.translate(x, y);
  if (angle) c.rotate(angle);
  for (const [color, lx, ly, w, h] of look) {
    c.fillStyle = color;
    c.fillRect(lx, ly, w, h);
  }
  c.restore();
}

/** Rysuje przeszukany obiekt otoczenia. */
export function drawSearchedProp(c, prop) {
  if (!clearsWhenSearched(prop)) prop.draw(c);
  // Wraki przydrożne różnią się sylwetką (poiType); pozostałe obiekty opisuje sam rodzaj
  const look = (prop.kind === 'wreck' && LOOKS[prop.poiType]) || LOOKS[prop.kind];
  if (look) drawLook(c, look, prop.x, prop.y, prop.angle);
}

/** Dorysowuje ślad przeszukania na budynku bez wnętrza (wiata, silos na ranczu). */
export function drawSearchedBuilding(c, b) {
  if (b.kind === 'silo') {
    // Otwarty właz u podstawy
    drawLook(c, [[INSIDE_EDGE, -4, -2, 8, 8], [INSIDE, -3, -1, 6, 7], [METAL_LEAF_DARK, 4, 0, 5, 6], [METAL_LEAF, 4, 0, 5, 2]], b.x, b.y, 0);
    return;
  }
  if (!b.door) return;
  const hd = Math.floor(b.d / 2);
  const dx = Math.round(b.door.offsetX - b.door.w / 2);
  const dy = hd - b.door.h;
  drawLook(c, [
    [INSIDE, dx, dy, b.door.w, b.door.h],
    [WOOD_LEAF_DARK, dx + b.door.w, dy + 2, b.door.w - 1, b.door.h],
    [WOOD_LEAF, dx + b.door.w, dy + 2, b.door.w - 1, 2]
  ], b.x, b.y, b.angle);
}
