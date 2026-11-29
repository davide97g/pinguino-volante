// Pino disegnato con gli sprite generati: stesse coordinate di rider.ts (40 = 1 m, y in giù, origine sul sedile).
// Ordine: ali dietro, razzo sotto la slitta, poi la slitta (in volo) o Pino, poi il davanti della slitta.
import { SPR, type Sprite } from "./art";
import type { Pose } from "./rider";

const U = 40;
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
  const wing = p.wing > 0 ? (SPR.ali?.[p.wing] ?? null) : null;
  const rocket = p.rocket > 0 ? (SPR.razzi?.[p.rocket] ?? null) : null;
  const flap = Math.sin(p.t * 9) * 0.03 * (0.3 + p.wind);

  // ali: l'aggancio (la fibbia, in basso a destra dello sprite) sulla spalla
  if (wing) {
    const len = U * (2.2 + p.wing * 0.18);
    // spalla: in volo sul dorso, da seduto dietro la testa
    const sh = fly ? { x: 6, y: -30 } : { x: -10, y: -40 };
    put(g, wing, sh.x, sh.y, fly ? len : len * 0.85, 0.9, 0.72, (fly ? -0.08 : 0.06) + flap);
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
