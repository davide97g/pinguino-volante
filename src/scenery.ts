// Disegno del mondo: cielo polare, mare con gli iceberg lontani, pendio innevato e banchisa, scivolo.
// Una sola ambientazione per tutto il gioco: si vola e basta.
import { TARGETS } from "./config";
import type { Ramp } from "./sim";
import { ground, rng, type Spire } from "./world";

export type View = { g: CanvasRenderingContext2D; W: number; H: number; k: number; cx: number; cy: number; t: number };

export const sx = (v: View, x: number) => v.W / 2 + (x - v.cx) * v.k;
export const sy = (v: View, y: number) => v.H / 2 - (y - v.cy) * v.k;
export const INK = "#0d1b2a";
const SNOW = "#f4f9fc";

// colori: mescola due esadecimali
function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const c = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, "0")}`;
}
const CLOUDS = (() => {
  const r = rng(42);
  return Array.from({ length: 9 }, () => ({ x: r(), y: 0.05 + r() * 0.35, s: 0.6 + r() * 0.9, p: r() }));
})();
export function drawSky(v: View, alt: number) {
  const { g, W, H } = v;
  // salendo il cielo diventa blu notte e spuntano le stelle
  const up = Math.min(1, Math.max(0, alt / 3000));
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, mix("#6cb8ec", "#101a4a", up));
  sky.addColorStop(0.6, mix("#b8e2f7", "#3b5aa8", up));
  sky.addColorStop(1, mix("#eaf6fb", "#8fb6e6", up * 0.8));
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  if (alt > 1200) {
    g.fillStyle = `rgba(255,255,255,${Math.min(0.9, (alt - 1200) / 1500)})`;
    const r = rng(9);
    for (let i = 0; i < 90; i++) {
      const x = (((r() * W * 2 - v.cx * 0.05) % W) + W) % W;
      const y = (((r() * H * 2 + v.cy * 0.05) % H) + H) % H;
      const s = 1 + r() * 1.6;
      g.fillRect(x, y, s, s);
    }
  }
  // sole basso del giorno polare
  const mx = W * 0.78 - ((v.cx * 0.02) % 40);
  const my = H * 0.16;
  const mr = Math.max(24, Math.min(W, H) * 0.06);
  const halo = g.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 4.5);
  halo.addColorStop(0, "rgba(255,250,220,0.7)");
  halo.addColorStop(1, "rgba(255,240,200,0)");
  g.fillStyle = halo;
  g.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
  g.fillStyle = "#fffbe0";
  g.beginPath();
  g.arc(mx, my, mr, 0, Math.PI * 2);
  g.fill();
  // nuvole
  const off = v.cx * 0.8;
  for (const c of CLOUDS) {
    const span = W * 1.6;
    const x = ((((c.x * span - off - v.t * 6 * c.s) % span) + span) % span) - W * 0.3;
    const y = c.y * H;
    const r = Math.min(W, H) * 0.05 * c.s;
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.arc(x + r * 1.1, y - r * 0.4, r * 1.2, 0, Math.PI * 2);
    g.arc(x + r * 2.3, y, r * 0.95, 0, Math.PI * 2);
    g.rect(x, y, r * 2.3, r);
    g.fill();
  }
}

function horizon(v: View) {
  const gref = ground(Math.max(0, v.cx));
  return Math.max(v.H * 0.42, Math.min(v.H * 1.05, v.H * 0.62 + (v.cy - gref) * 0.6));
}

export function drawFar(v: View) {
  const { g, W, H } = v;
  const hz = horizon(v);
  // catena di montagne di ghiaccio lontane
  const off0 = v.cx * 0.12;
  g.fillStyle = "#b9d4ea";
  g.beginPath();
  g.moveTo(0, hz);
  for (let px = 0; px <= W + 10; px += 10) {
    const u = px + off0;
    const h = H * (0.1 + 0.06 * Math.sin(u * 0.011) + 0.04 * Math.sin(u * 0.027 + 1) + 0.03 * Math.abs(Math.sin(u * 0.05)));
    g.lineTo(px, hz - h);
  }
  g.lineTo(W, hz);
  g.fill();
  // il mare all'orizzonte
  g.fillStyle = "#2f7fb3";
  g.fillRect(0, hz - H * 0.02, W, H);
  g.fillStyle = "rgba(255,255,255,0.45)";
  for (let i = 0; i < 12; i++) {
    const x = ((((i * 137 - v.cx * 1.5 + v.t * 8) % (W + 60)) + W + 60) % (W + 60)) - 30;
    g.fillRect(x, hz - H * 0.01 + (i % 3) * 4, 18, 2);
  }
  // iceberg che galleggiano
  const o2 = v.cx * 1.1;
  for (let i = -1; i < W / 160 + 2; i++) {
    const base = Math.floor(o2 / 160) + i;
    const r = rng(base * 13 + 5);
    if (r() < 0.45) continue;
    const x = base * 160 - o2 + r() * 80;
    const bw = 30 + r() * 60;
    const bh = 10 + r() * 26;
    const y = hz - H * 0.012;
    g.fillStyle = "#f2f9ff";
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + bw * 0.15, y - bh * 0.7);
    g.lineTo(x + bw * 0.4, y - bh);
    g.lineTo(x + bw * 0.6, y - bh * 0.8);
    g.lineTo(x + bw * 0.85, y - bh * 0.85);
    g.lineTo(x + bw, y);
    g.fill();
    g.fillStyle = "#9cc8e6";
    g.beginPath();
    g.moveTo(x + bw * 0.4, y - bh);
    g.lineTo(x + bw * 0.6, y - bh * 0.8);
    g.lineTo(x + bw * 0.85, y - bh * 0.85);
    g.lineTo(x + bw, y);
    g.lineTo(x + bw * 0.55, y);
    g.fill();
  }
}

export function drawHills(v: View) {
  const { g, W, H } = v;
  const hz = horizon(v) + H * 0.06;
  const off = v.cx * 3.2;
  const prof = (px: number) => {
    const u = px + off;
    return (0.5 + 0.3 * Math.sin(u * 0.006) + 0.2 * Math.sin(u * 0.017 + 2)) * H * 0.14;
  };
  g.fillStyle = "#c4dcee";
  g.beginPath();
  g.moveTo(0, H);
  for (let px = 0; px <= W + 8; px += 8) g.lineTo(px, hz - prof(px));
  g.lineTo(W, H);
  g.fill();
  // colonie di pinguini lontane: puntini
  g.fillStyle = "#2c3e63";
  for (let i = -1; i < W / 40 + 2; i++) {
    const base = Math.floor(off / 40) + i;
    const r = rng(base * 31 + 7);
    if (r() < 0.7) continue;
    const x = base * 40 - off + r() * 30;
    const k = 3 + Math.floor(r() * 6);
    for (let j = 0; j < k; j++) {
      const lx = x + j * 3 + r() * 2;
      const y = hz - prof(lx) + 4 + r() * 6;
      g.fillRect(lx, y, 1.6, 3);
    }
  }
}

export function drawGround(v: View) {
  const { g, W, H } = v;
  const x0 = v.cx - W / 2 / v.k;
  const step = 5 / v.k;
  const gy = sy(v, ground(Math.max(0, v.cx)));
  const grad = g.createLinearGradient(0, gy - 40, 0, Math.max(gy + 200, H));
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.2, "#dcecf7");
  grad.addColorStop(1, "#8fb8d8");
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(-10, H + 10);
  for (let px = -10; px <= W + 10; px += 5) g.lineTo(px, sy(v, ground(x0 + (px / 5) * step)));
  g.lineTo(W + 10, H + 10);
  g.fill();
  // bordo della neve
  g.strokeStyle = "#a9d3ee";
  g.lineWidth = Math.max(2, v.k * 0.22);
  g.beginPath();
  for (let px = -10; px <= W + 10; px += 5) {
    const y = sy(v, ground(x0 + (px / 5) * step)) + 1;
    if (px === -10) g.moveTo(px, y);
    else g.lineTo(px, y);
  }
  g.stroke();
}

// velo notturno sul paesaggio
function local(v: View, x: number, y: number) {
  const { g } = v;
  g.save();
  g.translate(sx(v, x), sy(v, y));
  g.scale(v.k, -v.k);
}
const lw = (v: View, px: number) => px / v.k;
const visible = (v: View, x: number, margin = 40) => {
  const p = sx(v, x);
  return p > -margin * v.k - 200 && p < v.W + margin * v.k + 200;
};

// guglie di ghiaccio e scogli innevati
export function drawSpires(v: View, spires: Spire[]) {
  const { g } = v;
  for (const t of spires) {
    if (!visible(v, t.x, 10)) continue;
    local(v, t.x, ground(t.x) - 0.3);
    if (t.tone < 0.55) {
      g.fillStyle = t.tone < 0.25 ? "#8fd0f0" : "#a9dcf3";
      g.beginPath();
      g.moveTo(-t.w, 0);
      g.lineTo(-t.w * 0.2, t.h);
      g.lineTo(t.w * 0.25, t.h * 0.75);
      g.lineTo(t.w, 0);
      g.closePath();
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.7)";
      g.beginPath();
      g.moveTo(-t.w * 0.6, 0);
      g.lineTo(-t.w * 0.2, t.h);
      g.lineTo(-t.w * 0.25, 0);
      g.fill();
    } else {
      // scoglio scuro con la neve sopra
      const h = t.h * 0.45;
      g.fillStyle = "#4a5568";
      g.beginPath();
      g.moveTo(-t.w * 1.1, 0);
      g.quadraticCurveTo(-t.w, h, 0, h * 1.05);
      g.quadraticCurveTo(t.w, h, t.w * 1.2, 0);
      g.fill();
      g.fillStyle = SNOW;
      g.beginPath();
      g.moveTo(-t.w * 0.8, h * 0.7);
      g.quadraticCurveTo(-t.w * 0.6, h * 1.12, 0, h * 1.12);
      g.quadraticCurveTo(t.w * 0.6, h * 1.12, t.w * 0.9, h * 0.6);
      g.quadraticCurveTo(0, h * 0.85, -t.w * 0.8, h * 0.7);
      g.fill();
    }
    g.restore();
  }
}

// pulcino con il becco aperto (y in su, unità metri)
export function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  g.fillStyle = col;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
}

// pinguino generico in piedi (per la colonia e la folla finale), y in su, alto ~1.2 m
function penguin(g: CanvasRenderingContext2D, x: number, hop: number, flip = false, arms = 0) {
  g.save();
  g.translate(x, hop);
  if (flip) g.scale(-1, 1);
  g.fillStyle = "#2c3e63";
  g.beginPath();
  g.ellipse(0, 0.55, 0.42, 0.6, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(0.05, 1.2, 0.3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#fbf6ea";
  g.beginPath();
  g.ellipse(0.12, 0.5, 0.26, 0.45, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(0.15, 1.17, 0.16, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ff9f1c";
  g.beginPath();
  g.moveTo(0.3, 1.2);
  g.lineTo(0.55, 1.15);
  g.lineTo(0.3, 1.08);
  g.fill();
  g.fillRect(-0.2, -0.05, 0.4, 0.1);
  // pinne alzate per festeggiare
  g.strokeStyle = "#2c3e63";
  g.lineWidth = 0.14;
  g.beginPath();
  g.moveTo(-0.35, 0.75);
  g.lineTo(-0.6, 0.75 + arms * 0.5);
  g.moveTo(0.35, 0.75);
  g.lineTo(0.6, 0.75 + arms * 0.5);
  g.stroke();
  g.restore();
}

// lo scivolo: pista di ghiaccio su blocchi di neve, la colonia in cima
export function drawRamp(v: View, r: Ramp, lv: number) {
  const { g } = v;
  // la colonia di casa: un igloo grande e i parenti che fanno il tifo
  local(v, r.topX - 7, 0);
  g.fillStyle = "#f7fbff";
  g.strokeStyle = INK;
  g.lineWidth = lw(v, 1.5);
  g.beginPath();
  g.ellipse(0, 0, 5, 4, 0, 0, Math.PI);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = "#20344f";
  g.beginPath();
  g.ellipse(2.5, 0, 1, 1.4, 0, 0, Math.PI);
  g.fill();
  [-8, -6.8, 6.2, 7.4].forEach((px, i) => penguin(g, px, Math.abs(Math.sin(v.t * 4 + i)) * 0.2, px < 0, Math.sin(v.t * 6 + i)));
  g.restore();
  label(g, "LA COLONIA", sx(v, r.topX - 7), sy(v, 5) - Math.max(2, v.k * 0.3), Math.max(9, Math.min(16, v.k * 1.1)), "#fbf6ea");
  // la collina di neve compatta sotto la pista, con gli strati di ghiaccio
  const ice = ["#bfe6f7", "#aee0f5", "#9dd8f2", "#8fd0f0", "#c6d8ff", "#d8f3ff"][lv];
  const first = r.pts[0];
  const lipP = r.pts[r.pts.length - 1];
  const yb = sy(v, -0.5);
  const hill = g.createLinearGradient(0, sy(v, r.topY), 0, yb);
  hill.addColorStop(0, "#f7fbff");
  hill.addColorStop(1, "#cfe3f1");
  g.fillStyle = hill;
  g.beginPath();
  g.moveTo(sx(v, first.x - 3), yb);
  g.lineTo(sx(v, first.x - 1.5), sy(v, first.y));
  for (const p of r.pts) g.lineTo(sx(v, p.x), sy(v, p.y - 0.2));
  g.lineTo(sx(v, lipP.x + 1.5), yb);
  g.closePath();
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = "rgba(127,166,196,0.45)";
  g.lineWidth = Math.max(1, v.k * 0.1);
  g.beginPath();
  const band = Math.max(8, v.k * 2.2);
  for (let yy = yb; yy > sy(v, r.topY); yy -= band) {
    const wob = Math.sin(yy * 0.07) * band * 0.3;
    g.moveTo(sx(v, first.x - 3), yy + wob);
    g.quadraticCurveTo((sx(v, first.x) + sx(v, lipP.x)) / 2, yy - wob, sx(v, lipP.x + 2), yy + wob * 0.5);
  }
  g.stroke();
  g.restore();
  // pista
  g.lineCap = "round";
  g.strokeStyle = INK;
  g.lineWidth = Math.max(4, v.k * 0.9);
  g.beginPath();
  for (const p of r.pts) g.lineTo(sx(v, p.x), sy(v, p.y));
  g.stroke();
  g.strokeStyle = ice;
  g.lineWidth = Math.max(2.5, v.k * 0.6);
  g.stroke();
  g.strokeStyle = "#ffffff";
  g.lineWidth = Math.max(1.5, v.k * 0.18);
  g.beginPath();
  for (const p of r.pts) g.lineTo(sx(v, p.x), sy(v, p.y + 0.35));
  g.stroke();
  // bandierina sul dente
  const lip = r.pts[r.pts.length - 1];
  local(v, lip.x, lip.y);
  g.fillStyle = INK;
  g.fillRect(-0.08, 0, 0.16, 2.6);
  g.fillStyle = "#ff9f1c";
  g.beginPath();
  g.moveTo(0.08, 2.6);
  g.lineTo(1.4 + Math.sin(v.t * 8) * 0.15, 2.2);
  g.lineTo(0.08, 1.8);
  g.fill();
  g.restore();
}

// cartelli delle tappe e i loro monumenti
// paletti di distanza piantati nella neve: i traguardi
export function drawMarkers(v: View, best: number) {
  const { g } = v;
  for (const t of TARGETS) {
    if (!visible(v, t, 10)) continue;
    const y = ground(t);
    const done = best >= t;
    local(v, t, y);
    g.fillStyle = "#5b4a3a";
    g.fillRect(-0.12, 0, 0.24, 3);
    g.fillStyle = done ? "#2ec4b6" : "#ff9f1c";
    g.fillRect(-1.6, 2.2, 3.2, 1.2);
    g.restore();
    label(g, `${t} m`, sx(v, t), sy(v, y + 4), Math.max(11, Math.min(18, v.k * 0.9)), done ? "#bff5ee" : "#ffd166");
  }
}

export function label(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = "center") {
  g.font = `700 ${Math.round(size)}px Fredoka, system-ui, sans-serif`;
  g.textAlign = align;
  g.textBaseline = "alphabetic";
  g.lineJoin = "round";
  g.lineWidth = Math.max(3, size * 0.22);
  g.strokeStyle = INK;
  g.strokeText(s, x, y);
  g.fillStyle = col;
  g.fillText(s, x, y);
}

// bandiera del record
export function drawRecordFlag(v: View, x: number) {
  if (x < 20 || !visible(v, x, 10)) return;
  const { g } = v;
  local(v, x, ground(x));
  g.fillStyle = INK;
  g.fillRect(-0.1, 0, 0.2, 4.5);
  g.fillStyle = "#ffd166";
  g.beginPath();
  g.moveTo(0.1, 4.5);
  g.lineTo(2 + Math.sin(v.t * 6) * 0.2, 3.9);
  g.lineTo(0.1, 3.3);
  g.fill();
  g.restore();
  label(g, "RECORD", sx(v, x), sy(v, ground(x) + 5.4), Math.max(10, Math.min(15, v.k * 0.8)), "#ffd166");
}

// pesciolino argentato (in pixel, guarda a destra)