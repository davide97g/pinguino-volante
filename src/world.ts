// Il mondo: un solo pendio innevato che diventa banchisa fino all'orizzonte. Tutto deterministico (seed).
import { GOAL } from "./config";

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Si scende dal monte verso il mare: pendio ripido all'inizio, poi dune di neve sempre più basse.
export function ground(x: number): number {
  if (x < 0) return 0;
  const descent = 150 * (Math.exp(-x / 650) - 1) - x * 0.004;
  const amp = smooth(60, 400, x) * (1 - 0.6 * smooth(3200, 4200, x));
  const dunes = amp * (9 * Math.sin(x / 61 + 0.4) + 3.5 * Math.sin(x / 23 + 2) + 16 * Math.sin(x / 260 + 1.3));
  // una gobba di ghiacciaio a metà strada
  return descent + dunes + 45 * Math.exp(-(((x - 2050) / 220) ** 2));
}
export const slope = (x: number) => (ground(x + 0.25) - ground(x - 0.25)) / 0.5;

// guglie di ghiaccio e scogli innevati: solo paesaggio
export type Spire = { x: number; h: number; w: number; tone: number };
export function buildSpires(): Spire[] {
  const r = rng(77);
  const out: Spire[] = [];
  let x = 10;
  while (x < GOAL * 1.6) {
    out.push({ x, h: 2.5 + r() * 5, w: 1.6 + r() * 1.8, tone: r() });
    x += 8 + r() * (x < 1000 ? 26 : 44);
  }
  return out;
}
