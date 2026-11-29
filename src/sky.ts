// Il cielo pieno di gag: gabbiani bassi, albatri, nuvole, aerei, mongolfiere, jet, palloni sonda, UFO, un satellite.
// Ogni cosa ha la sua fascia di quota: più si sale, più sono strane. Posizioni deterministiche (seed),
// le cose che volano si muovono col tempo del volo. Passarci vicino fa scattare la gag una volta per volo.
import { SPR } from "./art";
import { GOAL } from "./config";
import { rng } from "./world";

export type GagKind = "gabbiano" | "albatro" | "nuvola" | "aereo" | "mongolfiera" | "jet" | "sonda" | "ufo" | "satellite";
export type Gag = {
  id: number;
  kind: GagKind;
  x0: number;
  y: number;
  vx: number; // m/s di simulazione (negativo = viene incontro)
  size: number; // larghezza in "pinguini" (il pinguino è disegnato ingrandito, le gag pure)
  frame: number; // sprite (per le nuvole, quale)
  bob: number; // fase dell'ondeggiamento
};

// indice nel foglio sky.png: 0 gabbiano su, 1 gabbiano giù, 2 albatro, 3 aereo, 4 mongolfiera, 5 jet, 6 sonda, 7 ufo, 8 satellite
const SKY_FRAME: Record<Exclude<GagKind, "nuvola">, number> = { gabbiano: 0, albatro: 2, aereo: 3, mongolfiera: 4, jet: 5, sonda: 6, ufo: 7, satellite: 8 };

type Band = { kind: GagKind; every: [number, number]; y: [number, number]; vx: [number, number]; size: [number, number]; from?: number };
const BANDS: Band[] = [
  { kind: "gabbiano", every: [60, 160], y: [6, 130], vx: [6, 12], size: [1.2, 1.5], from: 30 },
  { kind: "albatro", every: [260, 520], y: [70, 450], vx: [10, 16], size: [2.6, 3.2], from: 150 },
  { kind: "nuvola", every: [140, 320], y: [140, 2600], vx: [0, 0], size: [4, 7.5], from: 60 },
  { kind: "aereo", every: [900, 1600], y: [260, 900], vx: [-30, -20], size: [4, 4.6], from: 400 },
  { kind: "mongolfiera", every: [900, 1700], y: [350, 1300], vx: [1, 3], size: [4.5, 5.5], from: 500 },
  { kind: "jet", every: [700, 1300], y: [1300, 2900], vx: [-90, -60], size: [9, 11], from: 1200 },
  { kind: "sonda", every: [800, 1500], y: [1700, 3200], vx: [0, 1], size: [2.6, 3], from: 1500 },
  { kind: "ufo", every: [1200, 2200], y: [2200, 3400], vx: [-6, 6], size: [3.6, 4.2], from: 2500 },
  { kind: "satellite", every: [2500, 4000], y: [2800, 3600], vx: [-3, -1], size: [4, 4.6], from: 3000 },
];

export function buildGags(): Gag[] {
  const out: Gag[] = [];
  let id = 0;
  BANDS.forEach((b, bi) => {
    const r = rng(1000 + bi * 77);
    const pick = (a: [number, number]) => a[0] + r() * (a[1] - a[0]);
    let x = (b.from ?? 0) + r() * b.every[0];
    while (x < GOAL * 6) {
      out.push({ id: id++, kind: b.kind, x0: x, y: pick(b.y), vx: pick(b.vx), size: pick(b.size), frame: Math.floor(r() * 4), bob: r() * 6.28 });
      x += pick(b.every);
    }
  });
  return out;
}

export const gagX = (g: Gag, t: number) => g.x0 + g.vx * t;
export const gagY = (g: Gag, t: number) => g.y + Math.sin(t * (g.kind === "gabbiano" ? 3 : 0.8) + g.bob) * (g.kind === "nuvola" ? 0 : g.size * 0.08);

// cosa dice / fa ogni gag
export const GAG_LINES: Record<GagKind, string[]> = {
  gabbiano: ["SQUAAK!", "Ehi, il mio posto!", "Un pinguino?!", "Restituisci il pesce!"],
  albatro: ["Non male, pivello", "Segui la mia scia", "Ali vere, queste"],
  nuvola: ["pfff", "Umido!", "Non si vede niente!"],
  aereo: ["Ehi, pinguino!", "Precedenza a destra!", "Foto ricordo!"],
  mongolfiera: ["Guarda, vola!", "Mamma, un pinguino!", "Saluta Pino!"],
  jet: ["Torre, abbiamo un pinguino", "Allacciate le cinture", "Pinguino a ore tre"],
  sonda: ["Dati: 1 pinguino", "Bip. Anomalia.", "Temperatura: brrr"],
  ufo: ["Bip bop?", "Portatelo dal capo", "Che creatura buffa"],
  satellite: ["Segnale perso", "Pinguino in orbita?!", "Houston..."],
};

export function hasSkyArt() {
  return !!SPR.cielo?.[0];
}

// sprite e frame da disegnare
export function gagSprite(g: Gag, clock: number) {
  if (g.kind === "nuvola") return SPR.nuvole?.[g.frame % (SPR.nuvole?.length || 1)] ?? null;
  let f = SKY_FRAME[g.kind];
  if (g.kind === "gabbiano" && Math.sin(clock * 9 + g.bob) < 0) f = 1;
  return SPR.cielo?.[f] ?? null;
}
