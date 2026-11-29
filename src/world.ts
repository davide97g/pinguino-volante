// Il mondo: profilo del ghiaccio, igloo con i nidi, foche, oggetti in volo. Tutto deterministico (seed).
import { GOAL, MILESTONES } from "./config";

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

// il lago gelato (si scivola) e due tratti di mare aperto (si rimbalza, o si nuota)
const LAKE = [1240, 1480] as const;
export const WATERS = [
  [2380, 2520],
  [3600, 3760],
] as const;
// le balene affiorano nel mare aperto: lo spruzzo spinge in alto
export const WHALES = [2455, 3690];
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const flatBand = (a: number, b: number, x: number) => smooth(a - 60, a, x) * (1 - smooth(b, b + 60, x));

// Si scende dal monte della colonia verso il mare: pendio ripido all'inizio, poi dune di neve, poi la banchisa.
export function ground(x: number): number {
  if (x < 0) return 0;
  const descent = 150 * (Math.exp(-x / 650) - 1) - x * 0.004;
  const amp = smooth(60, 400, x) * (1 - 0.6 * smooth(3200, 4200, x));
  let hills = amp * (9 * Math.sin(x / 61 + 0.4) + 3.5 * Math.sin(x / 23 + 2) + 16 * Math.sin(x / 260 + 1.3));
  // lago e mare: piatti
  let flat = flatBand(LAKE[0], LAKE[1], x);
  for (const [a, b] of WATERS) flat = Math.max(flat, flatBand(a, b, x));
  hills *= 1 - flat;
  // il ghiacciaio: una gobba
  hills += 45 * Math.exp(-(((x - 2050) / 220) ** 2));
  // ai piedi della Montagna dell'Aurora: piano
  const plain = smooth(GOAL - 150, GOAL - 60, x) * (1 - smooth(GOAL + 120, GOAL + 200, x));
  const h = descent + hills;
  return h * (1 - plain) + (150 * (Math.exp(-GOAL / 650) - 1) - GOAL * 0.004) * plain;
}
export const slope = (x: number) => (ground(x + 0.25) - ground(x - 0.25)) / 0.5;
export const isIce = (x: number) => x > LAKE[0] && x < LAKE[1];
export const isWater = (x: number) => WATERS.some(([a, b]) => x > a && x < b);
export const LAKE_RANGE = LAKE;
const nearFlat = (x: number, m: number) => (x > LAKE[0] - m && x < LAKE[1] + m) || WATERS.some(([a, b]) => x > a - m && x < b + m);

// ---------- igloo con il nido del pulcino in cima (il bersaglio del krill) ----------
export type Igloo = {
  x: number; // centro
  w: number; // larghezza (diametro)
  h: number; // altezza della cupola
  base: number; // y del terreno (minimo sotto l'igloo)
  cx: number; // nido: spostamento dal centro
  ch: number; // altezza del pilastrino del nido sopra la cupola
  steam: boolean; // lo sfiatatoio fuma: il vapore caldo spinge su
  tint: number;
  served: number; // 0 no, 1 sull'igloo, 2 nel nido (per run)
};

export function buildIgloos(): Igloo[] {
  const r = rng(1225);
  const out: Igloo[] = [];
  let x = 40;
  while (x < GOAL + 400) {
    const nearMark = MILESTONES.some((m) => Math.abs(m.x - x) < 45 && m.x > 300);
    if (!nearFlat(x, 30) && !nearMark && x < GOAL - 200) {
      // un villaggio: 2–5 igloo vicini
      const n = 2 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) {
        const w = 6 + r() * 5;
        const hx = x + w / 2;
        const base = Math.min(ground(hx - w / 2), ground(hx), ground(hx + w / 2));
        out.push({
          x: hx,
          w,
          h: w * (0.42 + r() * 0.14),
          base,
          cx: (r() - 0.5) * w * 0.4,
          ch: 1.4 + r() * 1.2,
          steam: r() < 0.6,
          tint: r(),
          served: 0,
        });
        x += w + 2 + r() * 6;
      }
    }
    x += 60 + r() * 130;
  }
  return out;
}

// quota della cupola a distanza d dal centro
function dome(h: Igloo, d: number) {
  const u = Math.min(1, Math.abs(d) / (h.w / 2));
  return h.base + h.h * Math.sqrt(1 - u * u);
}
export function nestTop(h: Igloo) {
  return { x: h.x + h.cx, y: dome(h, h.cx) + h.ch };
}
// lo sfiatatoio: sull'altro lato della cupola, il vapore spinge su
export function ventTop(h: Igloo) {
  const sx = h.cx > 0 ? -h.w * 0.22 : h.w * 0.22;
  return { x: h.x + sx, y: dome(h, sx) + 0.9 };
}
export function domeY(h: Igloo, x: number) {
  const d = x - h.x;
  if (Math.abs(d) > h.w / 2 + 0.3) return -Infinity;
  return dome(h, d);
}

// ---------- foche sdraiate: ci si rimbalza sopra ----------
export type Seal = { x: number; y: number; flip: boolean; t: number };
export function buildSeals(): Seal[] {
  const r = rng(4242);
  const out: Seal[] = [];
  // il gruppetto della prima tappa
  for (const x of [168, 184, 203]) out.push({ x, y: ground(x), flip: r() < 0.5, t: r() * 6 });
  let x = 260;
  while (x < GOAL - 250) {
    const nearMark = MILESTONES.some((m) => Math.abs(m.x - x) < 30 && m.x > 300);
    if (!nearMark && !isWater(x)) out.push({ x, y: ground(x), flip: r() < 0.5, t: r() * 6 });
    x += 120 + r() * 220;
  }
  return out;
}
export const SEAL_H = 1.3;
export const SEAL_W = 2.2; // mezza lunghezza

export type ItemKind = "fish" | "star" | "skua";
export type Item = { kind: ItemKind; x: number; y: number; vx: number; t: number; taken: boolean };

// Oggetti per un run: pesciolini in arco, stelle polari, skua. Più in alto e più avanti si guadagna di più.
export function buildItems(seed: number): Item[] {
  const r = rng(seed * 7919 + 17);
  const items: Item[] = [];
  let x = 30;
  while (x < GOAL + 600) {
    const g = ground(x);
    const roll = r();
    if (roll < 0.55) {
      // arco di pesciolini
      const n = 4 + Math.floor(r() * 5);
      const alt = 5 + r() * (14 + x * 0.045);
      const arc = 2 + r() * 5;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const ix = x + i * 3.2;
        items.push({ kind: "fish", x: ix, y: Math.max(ground(ix) + 3, g + alt + Math.sin(t * Math.PI) * arc), vx: 0, t: r() * 6, taken: false });
      }
      x += n * 3.2;
    } else if (roll < 0.67) {
      items.push({ kind: "star", x, y: g + 8 + r() * (20 + x * 0.04), vx: 0, t: r() * 6, taken: false });
    } else if (roll < 0.85 && x > 120) {
      // skua di pattuglia
      const n = 1 + Math.floor(r() * 3);
      const alt = 8 + r() * (25 + x * 0.04);
      for (let i = 0; i < n; i++)
        items.push({ kind: "skua", x: x + i * 4 + r() * 2, y: g + alt + (r() - 0.5) * 6, vx: -2 - r() * 3, t: r() * 6, taken: false });
    }
    x += 25 + r() * (x < 600 ? 30 : 55);
  }
  return items;
}

// guglie di ghiaccio e scogli innevati lungo la strada
export type Spire = { x: number; h: number; w: number; tone: number };
export function buildSpires(): Spire[] {
  const r = rng(77);
  const out: Spire[] = [];
  let x = -60;
  while (x < GOAL + 500) {
    if (!nearFlat(x, 4) && !(x > GOAL - 160 && x < GOAL + 160)) out.push({ x, h: 2.5 + r() * 5, w: 1.6 + r() * 1.8, tone: r() });
    x += 8 + r() * (x < 1000 ? 26 : 44);
  }
  return out;
}
