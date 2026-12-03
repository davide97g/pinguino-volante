// Pino disegnato con gli sprite generati: stesse coordinate di rider.ts (40 = 1 m, y in giù, origine sul sedile).
// Ordine: ali dietro, razzo sotto la slitta, poi la slitta (in volo) o Pino, poi il davanti della slitta.
import { SPR, type Sprite } from "./art";
import type { Pose } from "./rider";

const U = 40;

// aggancio di ogni cosa per volare (indice del negozio): larghezza in metri, punto d'aggancio dello sprite (0..1),
// dove va rispetto al sedile in volo, rotazione, quanto sbatte al vento
type Rig = { w: number; ax: number; ay: number; x: number; y: number; rot: number; flap: number };
const back = (w: number): Rig => ({ w, ax: 0.9, ay: 0.72, x: 6, y: -30, rot: -0.08, flap: 1 });
const RIG: Rig[] = [
  { w: 1.9, ax: 0.52, ay: 0.95, x: 2, y: -26, rot: -0.04, flap: 0.6 }, // aereo di carta, il cappio sulla schiena
  back(2.38), // sciarpa
  { w: 1.9, ax: 0.74, ay: 0.96, x: 16, y: -28, rot: -0.3, flap: 1.2 }, // ombrello tenuto in alto
  back(2.56), // aquilone
  { w: 3.1, ax: 0.5, ay: 0.98, x: 0, y: -28, rot: -0.06, flap: 0.5 }, // parapendio: vela sopra, cavi alla schiena
  back(2.74), // tela cerata
  back(2.92), // deltaplano
  { w: 3.4, ax: 0.6, ay: 0.85, x: 4, y: -26, rot: -0.04, flap: 0.4 }, // aliante di balsa
  { w: 3.0, ax: 0.42, ay: 0.5, x: -10, y: -14, rot: -0.1, flap: 0.6 }, // tuta alare, dietro al corpo
  back(3.1), // albatro
  { w: 3.3, ax: 0.92, ay: 0.8, x: 8, y: -30, rot: -0.08, flap: 1 }, // aurora
];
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
  if (wing) {
    const r = RIG[p.wing] ?? RIG[1];
    const len = U * r.w;
    // da seduto tutto un po' più indietro e più piccolo
    const x = fly ? r.x : r.x - 16;
    const y = fly ? r.y : r.y - 10;
    put(g, wing, x, y, fly ? len : len * 0.85, r.ax, r.ay, (fly ? r.rot : r.rot + 0.14) + flap * r.flap);
  }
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
  if (fly) {
    // in volo: sdraiato di pancia nella slitta
    if (sled) put(g, sled, 0, 26, U * 1.9, 0.5, 1);
    put(g, body, -2, 6, U * 1.75, 0.5, 0.95);
  } else {
    // seduto: Pino dentro, la slitta davanti copre il sedere
    // seduto: Pino grande, la slitta piccola sotto; il bordo copre solo il sedere
    put(g, body, -2, 3, U * 1.45, 0.5, 1);
    if (sled) put(g, sled, 0, U * 0.72, U * 1.75, 0.5, 1);
  }
}
