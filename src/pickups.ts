// Cose da prendere in volo: pesci in fila (archi da seguire col becco), pesci d'oro fuori traiettoria, anelli del vento
// che danno una spinta. Tutto deterministico (seed) e senza rendering: lo usa anche tools/tune.ts.
// Le quote crescono con la distanza: lontano dallo scivolo i pesci stanno dove arriva chi ha l'attrezzatura giusta.
import { GOAL } from "./config";
import type { Flyer } from "./sim";
import { rng } from "./world";

export type PickKind = "pesce" | "oro" | "anello";
export type Pick = { id: number; kind: PickKind; x: number; y: number; value: number };

// quota massima ragionevole a una certa distanza (dove si arriva con l'attrezzatura di quel momento)
export const reach = (x: number) => Math.min(2600, 7 + x * 0.1);

export function buildPickups(): Pick[] {
  const r = rng(4242);
  const out: Pick[] = [];
  let id = 0;
  // archi di pesci
  let x = 14;
  while (x < GOAL * 3.5) {
    const hmax = reach(x);
    const h = 1.6 + Math.pow(r(), 1.4) * hmax * 0.85;
    const n = 5 + Math.floor(r() * 4);
    const gap = 2.2 + x * 0.004; // fitti vicino allo scivolo, più larghi quando si va forte
    const amp = (r() - 0.4) * Math.min(14, 2 + h * 0.25); // arco in su o in giù: insegna a picchiare e tirare su
    const value = 1 + Math.floor(x / 300);
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : i / (n - 1);
      out.push({ id: id++, kind: "pesce", x: x + i * gap, y: Math.max(1.2, h + Math.sin(u * Math.PI) * amp), value });
    }
    x += n * gap + 10 + x * 0.04 + r() * (14 + x * 0.03);
  }
  // pesci d'oro: più in alto della traiettoria comoda
  x = 70;
  while (x < GOAL * 3.5) {
    const hmax = reach(x);
    out.push({ id: id++, kind: "oro", x, y: Math.max(4, hmax * (0.55 + r() * 0.6)), value: Math.round(12 + x / 35) });
    x += 160 + r() * 160 + x * 0.05;
  }
  // anelli del vento
  x = 55;
  while (x < GOAL * 3.5) {
    const hmax = reach(x);
    out.push({ id: id++, kind: "anello", x, y: 3 + r() * hmax * 0.7, value: 0 });
    x += 110 + r() * 140 + x * 0.04;
  }
  return out.sort((a, b) => a.x - b.x);
}

// raggio di presa in metri: il pinguino è disegnato almeno 1/15 dello schermo, quindi quando la camera si allarga
// (velocità, quota) anche i pesci si prendono da più lontano. Stessa formula della camera in main.ts, schermo nominale.
export function viewH(v: number, alt: number) {
  return Math.min(700, Math.max(26 + v * 0.5, alt * 1.6 + 20));
}
export const pickR = (v: number, alt: number) => Math.max(1.6, viewH(v, alt) / 15) * 0.6;

export const COMBO_GAP = 2.4; // secondi di simulazione tra due prese per tenere viva la serie
export const comboMult = (c: number) => 1 + Math.floor(c / 5); // ×2 dal 5°, ×3 dal 10°...
export const RING_BOOST = 1.16;

export type Haul = { fish: number; gold: number; rings: number; coins: number; combo: number; bestCombo: number; lastT: number };
export const newHaul = (): Haul => ({ fish: 0, gold: 0, rings: 0, coins: 0, combo: 0, bestCombo: 0, lastT: -99 });

export type Hit = { p: Pick; pay: number; combo: number };

// Prende quello che c'è vicino a Pino. Modifica f (anelli) e haul, restituisce le prese per gli effetti.
export function collect(f: Flyer, picks: Pick[], taken: Set<number>, haul: Haul): Hit[] {
  if (f.phase !== "air") return [];
  const v = Math.hypot(f.vx, f.vy);
  const R = pickR(v, f.y);
  // ricerca binaria del primo oggetto entro R
  let lo = 0;
  let hi = picks.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (picks[m].x < f.x - R * 1.4) lo = m + 1;
    else hi = m;
  }
  const hits: Hit[] = [];
  for (let i = lo; i < picks.length && picks[i].x <= f.x + R * 1.4; i++) {
    const p = picks[i];
    if (taken.has(p.id)) continue;
    const rr = p.kind === "anello" ? R * 1.4 : p.kind === "oro" ? R * 1.15 : R;
    if (Math.hypot(p.x - f.x, p.y - f.y) > rr) continue;
    taken.add(p.id);
    if (p.kind === "anello") {
      haul.rings++;
      const k = RING_BOOST;
      f.vx = f.vx * k + Math.cos(f.th) * 4;
      f.vy = f.vy * k + Math.sin(f.th) * 4 + 2;
      hits.push({ p, pay: 0, combo: haul.combo });
      continue;
    }
    haul.combo = f.t - haul.lastT <= COMBO_GAP ? haul.combo + 1 : 1;
    haul.lastT = f.t;
    haul.bestCombo = Math.max(haul.bestCombo, haul.combo);
    const pay = p.value * comboMult(haul.combo);
    haul.coins += pay;
    if (p.kind === "oro") haul.gold++;
    else haul.fish++;
    hits.push({ p, pay, combo: haul.combo });
  }
  return hits;
}
