// Pino disegnato con gli sprite generati: stesse coordinate di rider.ts (40 = 1 m, y in giù, origine sul sedile).
// Ordine: ali dietro, razzo sotto la slitta, poi la slitta (in volo) o Pino, poi il davanti della slitta.
import { SPR, type Sprite } from "./art";
import type { Pose } from "./rider";

const U = 40;
// dove sta Pino nella slitta (punto in basso al centro del corpo), per livello della slitta
const FLY_X = [-2, -2, -4, -4, -2, -4];
const FLY_Y = [7, 6, 5, 5, 1, 5];
const SIT_X = [-2, -2, -4, -4, -4, -4];
const SIT_Y = [20, 18, 18, 18, 14, 18];

// aggancio di ogni cosa per volare (indice del negozio): larghezza in metri, punto dello sprite (0..1) che va
// sul corpo di Pino, a quale punto del corpo (schiena o centro, misurati sul contorno dello sprite), uno scarto fine
// (unità), rotazione, quanto sbatte al vento. Gli anelli delle cinghie stanno dietro il corpo: la metà bassa sparisce
// dietro la schiena e la cinghia sembra allacciata.
type At = "back" | "center" | "hand" | "head" | "neck";
// sit: scarto in più da seduto; front: disegnato davanti al corpo (tenuto in mano)
type Rig = { w: number; ax: number; ay: number; at: At; dx: number; dy: number; rot: number; flap: number; sit?: [number, number]; front?: boolean };
// v12: oggetti senza cinghie (art/raw/wings3.png). (ax, ay) = il nodo o la radice, misurati sullo sprite; il punto
// scende di qualche unità dentro la schiena, così nodo e radice spariscono dietro il corpo.
const root = (w: number, ax: number, ay: number, dy = 6, rot = -0.06, flap = 0.8): Rig => ({ w, ax, ay, at: "back", dx: 0, dy, rot, flap, sit: [2, 2 - dy] });
const RIG: Rig[] = [
  root(1.6, 0.86, 0.93, 8, -0.04, 0.6), // aereo di carta: i fili finiscono in un nodo
  { w: 1.7, ax: 0.95, ay: 0.72, at: "neck", dx: -2, dy: 0, rot: -0.05, flap: 1, sit: [0, 0] }, // coda della sciarpa (il giro al collo è SPR.sciarpa)
  { w: 1.9, ax: 0.74, ay: 0.96, at: "hand", dx: 10, dy: 2, rot: 0.55, flap: 1.2, front: true, sit: [-8, -2] }, // ombrello tenuto dalla pinna
  root(2.4, 0.95, 0.94, 8, -0.04, 0.8), // aquilone
  root(3.0, 0.95, 0.95, 8, -0.02, 0.4), // parapendio
  root(2.2, 0.94, 0.9), // tela cerata
  root(2.8, 0.96, 0.93, 8, -0.04, 0.5), // deltaplano: il fermo della barra
  root(3.2, 0.61, 0.92, 6, -0.02, 0.4), // aliante di balsa: il fermo sotto la fusoliera
  { w: 2.3, ax: 0.9, ay: 0.24, at: "head", dx: 0, dy: 0, rot: -0.04, flap: 0.3, sit: [-2, 4] }, // tuta alare: il cappuccio sulla testa
  root(2.6, 0.92, 0.85), // albatro
  root(2.6, 0.92, 0.85), // aurora
];
// punti del corpo, in frazioni dello sprite (dal contorno di art/out/pino-*.png): in volo e seduto
const BODY_PT: Record<"fly" | "sit", Record<At, [number, number]>> = {
  fly: { back: [0.42, 0.26], center: [0.5, 0.55], hand: [0.66, 0.62], head: [0.78, 0.3], neck: [0.62, 0.55] },
  sit: { back: [0.3, 0.33], center: [0.45, 0.55], hand: [0.86, 0.56], head: [0.62, 0.2], neck: [0.5, 0.42] },
};
// disegna lo sprite largo w (unità) con il punto (ax, ay) dello sprite (0..1) in (x, y)
function put(g: CanvasRenderingContext2D, s: Sprite, x: number, y: number, w: number, ax = 0.5, ay = 0.5, rot = 0) {
  const h = (w * s.h) / s.w;
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  g.drawImage(s.img, -ax * w, -ay * h, w, h);
  g.restore();
}

export const spritesReady = () => !!SPR.pino?.[0] && !!SPR.pino?.[1];

function flame(g: CanvasRenderingContext2D, x: number, y: number, size: number, t: number) {
  const len = size * (1.6 + Math.sin(t * 40) * 0.25 + Math.random() * 0.3);
  const r = size * 0.42;
  const grad = g.createLinearGradient(x, y, x - len, y);
  grad.addColorStop(0, "#fffbe0");
  grad.addColorStop(0.35, "#ffd166");
  grad.addColorStop(0.75, "#ff8c42");
  grad.addColorStop(1, "rgba(233,79,55,0)");
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(x, y - r);
  g.quadraticCurveTo(x - len * 0.5, y - r * 1.1, x - len, y);
  g.quadraticCurveTo(x - len * 0.5, y + r * 1.1, x, y + r);
  g.closePath();
  g.fill();
}

export function drawSpriteRider(g: CanvasRenderingContext2D, p: Pose) {
  const fly = !!p.flying;
  const body = SPR.pino![fly ? 1 : 0]!;
  const sled = SPR.slitta?.[p.sled] ?? null;
  const wing = SPR.ali?.[p.wing] ?? null;
  const rocket = p.rocket > 0 ? (SPR.razzi?.[p.rocket] ?? null) : null;
  const flap = Math.sin(p.t * 9) * 0.03 * (0.3 + p.wind);

  // cosa per volare: ognuna col suo aggancio (punto dello sprite) messo sulla spalla, o sopra la testa
  const sl = Math.max(0, Math.min(5, p.sled));
  // il corpo: largo bw, punto (0,5; ay) in (bx, by)
  const bw = U * (fly ? 1.6 : 1.3);
  const bh = (bw * body.h) / body.w;
  const bx = fly ? FLY_X[sl] : SIT_X[sl];
  const by = fly ? FLY_Y[sl] : SIT_Y[sl];
  const bay = fly ? 0.95 : 1;
  const at = (k: At) => {
    const [u, v] = BODY_PT[fly ? "fly" : "sit"][k];
    return [bx + (u - 0.5) * bw, by + (v - bay) * bh] as const;
  };
  const r = RIG[p.wing] ?? RIG[1];
  const drawWing = () => {
    if (!wing) return;
    const len = U * r.w;
    const [px, py] = at(r.at);
    const [sx, sy] = fly ? [0, 0] : (r.sit ?? [0, 0]);
    put(g, wing, px + r.dx + sx, py + r.dy + sy, fly ? len : len * 0.85, r.ax, r.ay, (fly ? r.rot : r.rot + 0.14) + flap * r.flap);
  };
  if (!r.front) drawWing();
  // razzo sotto la slitta, ugello a sinistra
  if (rocket) {
    const len = U * (1.05 + p.rocket * 0.1);
    // agganciato sotto il retro della slitta, ugello all'indietro: spinge la slitta (dietro di lei nel disegno)
    const at = fly ? { x: -36, y: 12 } : { x: -34, y: 15 };
    const rot = 0;
    put(g, rocket, at.x, at.y, len, 0.5, 0.5, rot);
    if (p.boost) {
      g.save();
      g.translate(at.x, at.y);
      g.rotate(rot);
      flame(g, -len * 0.5, 0, len * 0.45, p.t);
      g.restore();
    }
  }
  // Pino dentro la slitta: prima il corpo, poi la slitta davanti (il bordo copre pancia e zampe).
  // Quanto affonda dipende dalla slitta (alta, bassa, a siluro): FLY_* / SIT_* per livello, in unità (40 = 1 m).
  put(g, body, bx, by, bw, 0.5, bay);
  if (r.front) drawWing();
  // la sciarpa gira intorno al collo: il pezzo davanti (in volo il collo è orizzontale: ruotato di 90°)
  const neck = p.wing === 1 ? (SPR.sciarpa?.[0] ?? null) : null;
  if (neck && wing) {
    const [nx, ny] = at("neck");
    put(g, neck, nx + (fly ? -2 : 0), ny + (fly ? 1 : -4), U * (fly ? 0.78 : 0.58), 0.5, 0.5, fly ? Math.PI / 2 - 0.15 : 0);
  }
  if (sled) {
    if (fly) put(g, sled, 0, 26, U * 1.9, 0.5, 1);
    else put(g, sled, 0, U * 0.72, U * 1.75, 0.5, 1);
  }
}
