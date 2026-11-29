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

// La banchisa: piatta come un tavolo, come nei vecchi giochi di lancio. Lo scivolo sta su un dirupo a x < 0.
export function ground(x: number): number {
  void x;
  return 0;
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
