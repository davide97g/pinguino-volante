// Disegno del mondo: cielo polare (giorno, tramonto, notte con l'aurora), mare con gli iceberg, banchisa,
// igloo con i nidi, foche, balene, tappe, scivolo, oggetti.
import { GOAL, MILESTONES } from "./config";
import type { Ramp } from "./sim";
import {
  ground,
  isWater,
  LAKE_RANGE,
  nestTop,
  rng,
  SEAL_H,
  ventTop,
  WATERS,
  WHALES,
  type Igloo,
  type Item,
  type Seal,
  type Spire,
} from "./world";

export type View = { g: CanvasRenderingContext2D; W: number; H: number; k: number; cx: number; cy: number; t: number };

export const sx = (v: View, x: number) => v.W / 2 + (x - v.cx) * v.k;
export const sy = (v: View, y: number) => v.H / 2 - (y - v.cy) * v.k;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const INK = "#0d1b2a";
const SNOW = "#f4f9fc";

// colori: mescola due esadecimali
function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const c = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, "0")}`;
}
// avvicinandosi alla meta il giorno polare diventa tramonto, poi notte con l'aurora
export const dusk = (x: number) => smooth(2300, 3700, x);
export const night = (x: number) => smooth(3700, 4700, x);

const CLOUDS = (() => {
  const r = rng(42);
  return Array.from({ length: 9 }, () => ({ x: r(), y: 0.05 + r() * 0.35, s: 0.6 + r() * 0.9, p: r() }));
})();
const STARS = (() => {
  const r = rng(9);
  return Array.from({ length: 90 }, () => ({ x: r(), y: r() * 0.7, s: 0.5 + r() * 1.4, p: r() * 6 }));
})();

export function drawSky(v: View, alt: number, win = false) {
  const { g, W, H } = v;
  const d = win ? 1 : dusk(v.cx);
  const n = win ? 1 : night(v.cx);
  const up = Math.min(1, Math.max(0, alt / 450));
  const top = mix(mix(up > 0.5 ? "#3d8fd1" : "#6cb8ec", "#5a4a8c", d), "#071430", n);
  const mid = mix(mix("#b8e2f7", "#f4a582", d), "#12305a", n);
  const low = mix(mix("#eaf6fb", "#ffd9a0", d), "#1d4a6e", n);
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, top);
  sky.addColorStop(0.6, mid);
  sky.addColorStop(1, low);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  // stelle
  if (n > 0.02) {
    for (const s of STARS) {
      g.globalAlpha = n * (0.5 + 0.5 * Math.sin(v.t * 2 + s.p));
      g.fillStyle = "#fff";
      g.fillRect(s.x * W, s.y * H, s.s, s.s);
    }
    g.globalAlpha = 1;
  }
  // l'aurora: tende verdi e viola che ondeggiano
  if (n > 0.02) drawAurora(v, n);
  // sole basso del giorno polare, che scende col tramonto
  if (n < 0.98) {
    const mx = W * 0.78 - ((v.cx * 0.02) % 40);
    const my = H * (0.16 + d * 0.42);
    const mr = Math.max(24, Math.min(W, H) * 0.06);
    g.globalAlpha = 1 - n;
    const halo = g.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 4.5);
    halo.addColorStop(0, d > 0.5 ? "rgba(255,190,120,0.7)" : "rgba(255,250,220,0.7)");
    halo.addColorStop(1, "rgba(255,240,200,0)");
    g.fillStyle = halo;
    g.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
    g.fillStyle = mix("#fffbe0", "#ffb36b", d);
    g.beginPath();
    g.arc(mx, my, mr, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }
  // nuvole
  const off = v.cx * 0.8;
  for (const c of CLOUDS) {
    const span = W * 1.6;
    const x = ((((c.x * span - off - v.t * 6 * c.s) % span) + span) % span) - W * 0.3;
    const y = c.y * H;
    const r = Math.min(W, H) * 0.05 * c.s;
    g.fillStyle = n > 0.5 ? `rgba(60,80,130,${0.5 * (1 - n) + 0.2})` : d > 0.4 ? "rgba(255,214,200,0.8)" : "rgba(255,255,255,0.85)";
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.arc(x + r * 1.1, y - r * 0.4, r * 1.2, 0, Math.PI * 2);
    g.arc(x + r * 2.3, y, r * 0.95, 0, Math.PI * 2);
    g.rect(x, y, r * 2.3, r);
    g.fill();
  }
}

export function drawAurora(v: View, a: number) {
  const { g, W, H } = v;
  g.save();
  g.globalCompositeOperation = "lighter";
  const bands = [
    { c: "80,255,170", y: 0.12, amp: 0.06, f: 0.006, sp: 0.4, h: 0.32 },
    { c: "120,200,255", y: 0.2, amp: 0.05, f: 0.009, sp: -0.3, h: 0.22 },
    { c: "200,120,255", y: 0.06, amp: 0.04, f: 0.004, sp: 0.25, h: 0.2 },
  ];
  for (const b of bands) {
    for (let x = -10; x < W + 10; x += 6) {
      const u = x + v.cx * 0.6;
      const y = H * (b.y + b.amp * Math.sin(u * b.f + v.t * b.sp) + 0.02 * Math.sin(u * 0.03 + v.t));
      const h = H * b.h * (0.7 + 0.3 * Math.sin(u * 0.013 + v.t * 0.7));
      const gr = g.createLinearGradient(0, y, 0, y + h);
      const al = a * (0.18 + 0.12 * Math.sin(u * 0.02 + v.t * 1.3));
      gr.addColorStop(0, `rgba(${b.c},0)`);
      gr.addColorStop(0.7, `rgba(${b.c},${al})`);
      gr.addColorStop(1, `rgba(${b.c},0)`);
      g.fillStyle = gr;
      g.fillRect(x, y, 7, h);
    }
  }
  g.restore();
}

function horizon(v: View) {
  const gref = ground(Math.max(0, v.cx));
  return Math.max(v.H * 0.42, Math.min(v.H * 1.05, v.H * 0.62 + (v.cy - gref) * 0.6));
}

export function drawFar(v: View, win = false) {
  const { g, W, H } = v;
  const hz = horizon(v);
  const d = win ? 1 : dusk(v.cx);
  const n = win ? 1 : night(v.cx);
  // catena di montagne di ghiaccio lontane
  const off0 = v.cx * 0.12;
  g.fillStyle = mix(mix("#b9d4ea", "#c49bb4", d), "#22406a", n);
  g.beginPath();
  g.moveTo(0, hz);
  for (let px = 0; px <= W + 10; px += 10) {
    const u = px + off0;
    const h = H * (0.1 + 0.06 * Math.sin(u * 0.011) + 0.04 * Math.sin(u * 0.027 + 1) + 0.03 * Math.abs(Math.sin(u * 0.05)));
    g.lineTo(px, hz - h);
  }
  g.lineTo(W, hz);
  g.fill();
  // la Montagna dell'Aurora che si avvicina
  const near = smooth(2500, GOAL, v.cx);
  const gone = 1 - smooth(4400, 4800, v.cx);
  if (near > 0.01 && gone > 0.01 && !win) {
    g.globalAlpha = gone;
    const mx = W * 0.7 + (GOAL - v.cx) * 0.02;
    const mh = H * (0.1 + near * 0.2);
    g.fillStyle = mix(mix("#d6e6f3", "#d7a9c0", d), "#2c4f80", n);
    g.beginPath();
    g.moveTo(mx - mh * 1.6, hz);
    g.lineTo(mx - mh * 0.15, hz - mh);
    g.lineTo(mx + mh * 0.12, hz - mh * 0.94);
    g.lineTo(mx + mh * 1.7, hz);
    g.fill();
    g.fillStyle = `rgba(255,255,255,${0.6 * (1 - n) + 0.15})`;
    g.beginPath();
    g.moveTo(mx - mh * 0.15, hz - mh);
    g.lineTo(mx - mh * 0.42, hz - mh * 0.72);
    g.lineTo(mx - mh * 0.1, hz - mh * 0.8);
    g.lineTo(mx + mh * 0.3, hz - mh * 0.72);
    g.lineTo(mx + mh * 0.12, hz - mh * 0.94);
    g.fill();
    g.globalAlpha = 1;
  }
  // il mare all'orizzonte
  g.fillStyle = mix(mix("#2f7fb3", "#6a5a9a", d * 0.6), "#0d2a4a", n);
  g.fillRect(0, hz - H * 0.02, W, H);
  g.fillStyle = `rgba(255,255,255,${0.45 - n * 0.25})`;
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
    g.fillStyle = mix(mix("#f2f9ff", "#ffe2d6", d), "#5d7fa8", n);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + bw * 0.15, y - bh * 0.7);
    g.lineTo(x + bw * 0.4, y - bh);
    g.lineTo(x + bw * 0.6, y - bh * 0.8);
    g.lineTo(x + bw * 0.85, y - bh * 0.85);
    g.lineTo(x + bw, y);
    g.fill();
    g.fillStyle = mix("#9cc8e6", "#2c4f80", n);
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
  const d = dusk(v.cx);
  const n = night(v.cx);
  const prof = (px: number) => {
    const u = px + off;
    return (0.5 + 0.3 * Math.sin(u * 0.006) + 0.2 * Math.sin(u * 0.017 + 2)) * H * 0.14;
  };
  g.fillStyle = mix(mix("#c4dcee", "#e6b9bc", d), "#2e5684", n);
  g.beginPath();
  g.moveTo(0, H);
  for (let px = 0; px <= W + 8; px += 8) g.lineTo(px, hz - prof(px));
  g.lineTo(W, H);
  g.fill();
  // colonie di pinguini lontane: puntini
  g.fillStyle = mix("#2c3e63", "#0b1830", n);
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
  const n = night(v.cx);
  const d = dusk(v.cx);
  const grad = g.createLinearGradient(0, gy - 40, 0, Math.max(gy + 200, H));
  grad.addColorStop(0, mix(mix("#ffffff", "#ffe9e0", d), "#9db8d8", n));
  grad.addColorStop(0.2, mix(mix("#dcecf7", "#f2d2d6", d), "#6f8fbf", n));
  grad.addColorStop(1, mix("#8fb8d8", "#2a4a78", n));
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(-10, H + 10);
  for (let px = -10; px <= W + 10; px += 5) g.lineTo(px, sy(v, ground(x0 + (px / 5) * step)));
  g.lineTo(W + 10, H + 10);
  g.fill();
  // il lago gelato: lastra di ghiaccio lucido con le crepe
  const [l0, l1] = LAKE_RANGE;
  if (sx(v, l1) > 0 && sx(v, l0) < W) {
    const a = sx(v, l0);
    const b = sx(v, l1);
    const y = sy(v, ground((l0 + l1) / 2));
    const th = Math.max(10, 1.2 * v.k);
    g.fillStyle = mix("#8fd3f0", "#3c6fa8", n);
    g.fillRect(a, y - 1, b - a, th);
    g.fillStyle = "rgba(255,255,255,0.6)";
    for (let i = 0; i < 12; i++) {
      const xx = a + ((i * 97) % Math.max(1, b - a));
      g.fillRect(xx, y + 1, 30, 2);
    }
    g.strokeStyle = "rgba(255,255,255,0.7)";
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const xx = a + ((i * 211 + 40) % Math.max(1, b - a));
      g.moveTo(xx, y);
      g.lineTo(xx + 6, y + th * 0.5);
      g.lineTo(xx + 2, y + th);
    }
    g.stroke();
  }
  // mare aperto: acqua scura, onde e qualche lastrone
  for (const [w0, w1] of WATERS) {
    if (sx(v, w1) < 0 || sx(v, w0) > W) continue;
    const a = sx(v, w0);
    const b = sx(v, w1);
    const y = sy(v, ground((w0 + w1) / 2));
    g.fillStyle = mix("#1f6fa3", "#0b2a50", n);
    g.fillRect(a, y - 2, b - a, H - y + 10);
    g.fillStyle = mix("#3e94c6", "#1a4a7a", n);
    g.fillRect(a, y - 2, b - a, Math.max(4, v.k * 0.4));
    g.strokeStyle = "rgba(255,255,255,0.55)";
    g.lineWidth = Math.max(1.2, v.k * 0.1);
    g.beginPath();
    const wl = Math.max(14, v.k * 2.5);
    for (let row = 0; row < 3; row++) {
      const yy = y + 4 + row * Math.max(8, v.k * 1.2);
      for (let xx = a + ((v.t * 30 + row * 20) % wl); xx < b - wl * 0.5; xx += wl) {
        g.moveTo(xx, yy);
        g.quadraticCurveTo(xx + wl * 0.25, yy - 3, xx + wl * 0.5, yy);
      }
    }
    g.stroke();
    // lastroni di ghiaccio galleggianti
    for (let i = 0; i < 4; i++) {
      const fx = w0 + 18 + i * ((w1 - w0 - 30) / 3);
      const bob = Math.sin(v.t * 2 + i) * 0.15;
      g.fillStyle = mix(SNOW, "#9db8d8", n);
      g.fillRect(sx(v, fx - 2), sy(v, ground(fx) + 0.35 + bob), 4 * v.k, Math.max(3, 0.5 * v.k));
    }
  }
  // bordo della neve
  g.strokeStyle = mix("#a9d3ee", "#5a7fb0", n);
  g.lineWidth = Math.max(2, v.k * 0.22);
  g.beginPath();
  let drawing = false;
  for (let px = -10; px <= W + 10; px += 5) {
    const x = x0 + (px / 5) * step;
    const y = sy(v, ground(x)) + 1;
    if (isWater(x)) {
      drawing = false;
      continue;
    }
    if (!drawing) g.moveTo(px, y);
    else g.lineTo(px, y);
    drawing = true;
  }
  g.stroke();
}

// velo notturno sul paesaggio
export function drawNight(v: View, win = false) {
  const n = win ? 0.6 : night(v.cx) * 0.6;
  if (n < 0.01) return;
  v.g.fillStyle = `rgba(8,20,48,${n * 0.45})`;
  v.g.fillRect(0, 0, v.W, v.H);
}

// ---------- oggetti del mondo, in metri con y in su ----------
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
function chick(g: CanvasRenderingContext2D, v: View, fed: boolean, t: number) {
  const hop = fed ? Math.abs(Math.sin(v.t * 8 + t)) * 0.25 : 0;
  g.fillStyle = "#9aa5b5";
  g.beginPath();
  g.ellipse(0, 0.55 + hop, 0.45, 0.55, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#2c3e63";
  g.beginPath();
  g.arc(0.05, 1.15 + hop, 0.32, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#fbf6ea";
  g.beginPath();
  g.arc(0.15, 1.1 + hop, 0.18, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ff9f1c";
  g.beginPath();
  const open = fed ? 0.02 : 0.12 + 0.06 * Math.sin(v.t * 9 + t);
  g.moveTo(0.3, 1.15 + hop);
  g.lineTo(0.62, 1.18 + hop + open);
  g.lineTo(0.3, 1.1 + hop);
  g.lineTo(0.62, 1.05 + hop - open);
  g.closePath();
  g.fill();
}

export function drawIgloos(v: View, igloos: Igloo[]) {
  const { g } = v;
  for (const h of igloos) {
    if (!visible(v, h.x, 30)) continue;
    const c = nestTop(h);
    const vt = ventTop(h);
    // vapore caldo dallo sfiatatoio: colonna che spinge su
    if (h.steam) {
      const top = sy(v, vt.y + 45);
      const col = g.createLinearGradient(0, sy(v, vt.y), 0, top);
      col.addColorStop(0, "rgba(255,255,255,0.32)");
      col.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = col;
      g.fillRect(sx(v, vt.x - 2.5), top, 5 * v.k, sy(v, vt.y) - top);
      g.fillStyle = "#f6fbff";
      for (let i = 0; i < 14; i++) {
        const ph = (v.t * 0.3 + i / 14) % 1;
        const r = Math.max(2, (0.5 + ph * 1.8) * v.k);
        g.globalAlpha = (1 - ph) * (1 - ph) * 0.6;
        g.beginPath();
        g.arc(sx(v, vt.x + Math.sin(ph * 6 + i) * 0.8 * ph), sy(v, vt.y + 0.5 + ph * 42), r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    local(v, h.x, h.base);
    const hw = h.w / 2;
    // cumulo di neve sotto l'igloo
    g.fillStyle = "rgba(240,247,252,0.92)";
    g.beginPath();
    g.moveTo(-hw - 2.4, -3);
    g.lineTo(-hw - 0.6, 0.3);
    g.lineTo(hw + 0.6, 0.3);
    g.lineTo(hw + 2.4, -3);
    g.closePath();
    g.fill();
    // cupola di blocchi di neve
    g.beginPath();
    g.ellipse(0, 0, hw, h.h, 0, 0, Math.PI);
    g.closePath();
    g.fillStyle = h.tint < 0.5 ? "#f7fbff" : "#eef6fc";
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = lw(v, 1.5);
    g.stroke();
    g.save();
    g.clip();
    g.strokeStyle = "#a9c6dc";
    g.lineWidth = lw(v, 1);
    g.beginPath();
    for (let row = 1; row < 4; row++) {
      const yy = (h.h * row) / 4;
      g.moveTo(-hw, yy);
      g.lineTo(hw, yy);
      const n = 6 - row;
      for (let i = 0; i <= n; i++) {
        const xx = -hw + ((i + (row % 2) * 0.5) * h.w) / n;
        g.moveTo(xx, yy - h.h / 4);
        g.lineTo(xx, yy);
      }
    }
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.6)";
    g.beginPath();
    g.ellipse(-hw * 0.35, h.h * 0.6, hw * 0.25, h.h * 0.22, -0.5, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // ingresso a tunnel con la luce dentro
    const ex = h.cx > 0 ? -hw * 0.75 : hw * 0.75;
    g.beginPath();
    g.ellipse(ex, 0, 1.4, 1.5, 0, 0, Math.PI);
    g.closePath();
    g.fillStyle = "#e6f0f8";
    g.fill();
    g.stroke();
    g.beginPath();
    g.ellipse(ex, 0, 0.75, 0.95, 0, 0, Math.PI);
    g.closePath();
    g.fillStyle = h.served ? "#ffe08a" : "#20344f";
    g.fill();
    // sfiatatoio
    if (h.steam) {
      const vx = vt.x - h.x;
      g.fillStyle = "#7c8ea3";
      g.fillRect(vx - 0.35, vt.y - h.base - 1, 0.7, 1);
      g.strokeRect(vx - 0.35, vt.y - h.base - 1, 0.7, 1);
    }
    // il nido sul pilastrino di ghiaccio, con il pulcino affamato
    const top = c.y - h.base;
    g.fillStyle = "#bfe3f5";
    g.fillRect(h.cx - 0.25, top - h.ch - 0.3, 0.5, h.ch);
    g.strokeRect(h.cx - 0.25, top - h.ch - 0.3, 0.5, h.ch);
    g.save();
    g.translate(h.cx, top - 0.5);
    chick(g, v, h.served === 2, h.x);
    g.restore();
    g.fillStyle = "#8a7a6a";
    g.beginPath();
    g.moveTo(h.cx - 1, top);
    g.lineTo(h.cx + 1, top);
    g.lineTo(h.cx + 0.7, top - 0.6);
    g.lineTo(h.cx - 0.7, top - 0.6);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = "#b5a593";
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(h.cx - 0.7 + i * 0.47, top - 0.1, 0.2, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    if (h.served === 2) {
      const s = 0.8 + 0.2 * Math.sin(v.t * 6 + h.x);
      star(g, sx(v, c.x), sy(v, c.y + 2.5), Math.max(6, v.k * 0.9) * s, "#ffd166");
    }
  }
}

// foche sdraiate: dormono finché qualcuno non ci rimbalza sopra
export function drawSeals(v: View, seals: Seal[], hit: number[]) {
  const { g } = v;
  seals.forEach((s, i) => {
    if (!visible(v, s.x, 10)) return;
    const awake = hit.includes(i);
    local(v, s.x, s.y);
    if (s.flip) g.scale(-1, 1);
    const squash = awake ? 1 + 0.12 * Math.sin(v.t * 18) * Math.max(0, 1 - ((v.t * 0.5) % 1)) : 1 + 0.03 * Math.sin(v.t * 2 + s.t);
    g.scale(1 / Math.sqrt(squash), squash);
    g.fillStyle = "#8b98a8";
    g.strokeStyle = INK;
    g.lineWidth = lw(v, 1.5);
    g.beginPath();
    g.moveTo(-2.3, 0.15);
    g.quadraticCurveTo(-2.2, 0.9, -1, 0.95);
    g.quadraticCurveTo(0.6, 1.25, 1.3, 1);
    g.quadraticCurveTo(2.2, 0.8, 2.1, 0.2);
    g.quadraticCurveTo(0, -0.1, -2.3, 0.15);
    g.closePath();
    g.fill();
    g.stroke();
    // pancia chiara e macchie
    g.fillStyle = "#c3ccd6";
    g.beginPath();
    g.ellipse(0.2, 0.3, 1.5, 0.25, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#6c7a8c";
    for (const [x, y] of [[-1, 0.7], [-0.2, 0.9], [0.5, 0.75]]) {
      g.beginPath();
      g.arc(x, y, 0.12, 0, Math.PI * 2);
      g.fill();
    }
    // coda
    g.fillStyle = "#7a8798";
    g.beginPath();
    g.moveTo(-2.2, 0.3);
    g.lineTo(-2.8, 0.7);
    g.lineTo(-2.9, 0.05);
    g.closePath();
    g.fill();
    g.stroke();
    // testa
    g.fillStyle = "#8b98a8";
    g.beginPath();
    g.arc(1.6, 1.05, 0.55, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = INK;
    if (awake) {
      g.beginPath();
      g.arc(1.85, 1.2, 0.11, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillRect(1.72, 1.17, 0.26, 0.05);
    }
    g.beginPath();
    g.arc(2.1, 0.98, 0.08, 0, Math.PI * 2);
    g.fill();
    g.restore();
    if (!awake && v.k > 6) {
      const ph = (v.t * 0.5 + s.t) % 1;
      g.globalAlpha = 1 - ph;
      label(g, "z", sx(v, s.x + (s.flip ? -1.8 : 1.8) + ph), sy(v, s.y + SEAL_H + 0.6 + ph * 1.5), Math.max(9, v.k * 0.6), "#fbf6ea");
      g.globalAlpha = 1;
    }
  });
}

// balene: lo spruzzo spinge in alto come il vapore
export function drawWhales(v: View) {
  const { g } = v;
  for (const x of WHALES) {
    if (!visible(v, x, 60)) continue;
    const y = ground(x);
    // spruzzo
    const top = sy(v, y + 40);
    const col = g.createLinearGradient(0, sy(v, y), 0, top);
    col.addColorStop(0, "rgba(220,245,255,0.55)");
    col.addColorStop(1, "rgba(220,245,255,0)");
    g.fillStyle = col;
    g.fillRect(sx(v, x + 2), top, 4 * v.k, sy(v, y) - top);
    g.fillStyle = "#eefaff";
    for (let i = 0; i < 16; i++) {
      const ph = (v.t * 0.5 + i / 16) % 1;
      g.globalAlpha = (1 - ph) * 0.7;
      g.beginPath();
      g.arc(sx(v, x + 4 + Math.sin(i * 2.1) * ph * 3), sy(v, y + 2 + ph * 38), Math.max(2, (0.3 + ph) * v.k), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    // il dorso
    local(v, x, y - 0.4);
    g.fillStyle = "#34506e";
    g.strokeStyle = INK;
    g.lineWidth = lw(v, 1.5);
    g.beginPath();
    g.moveTo(-9, 0);
    g.quadraticCurveTo(-4, 4.2, 4, 3.6);
    g.quadraticCurveTo(8, 3.2, 9, 0);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = INK;
    g.beginPath();
    g.arc(6, 1.8, 0.3, 0, Math.PI * 2);
    g.fill();
    // coda che sbuca più in là
    const ty = 1.2 + Math.sin(v.t * 1.5) * 0.5;
    g.fillStyle = "#34506e";
    g.beginPath();
    g.moveTo(-14, 0);
    g.lineTo(-14.5, ty + 1);
    g.quadraticCurveTo(-17, ty + 2.6, -18.5, ty + 2.4);
    g.quadraticCurveTo(-15, ty + 1.6, -14, ty + 3);
    g.quadraticCurveTo(-13, ty + 1.6, -9.5, ty + 2.4);
    g.quadraticCurveTo(-11, ty + 2.6, -13.5, ty + 1);
    g.lineTo(-13, 0);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
}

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
export function drawLandmarks(v: View, best: number) {
  const { g } = v;
  for (const m of MILESTONES) {
    if (!visible(v, m.x, 120)) continue;
    const y = ground(m.x);
    switch (m.name) {
      case "Il pupazzo di ghiaccio": {
        // un pinguino gigante scolpito nella neve
        const px = m.x + 10;
        local(v, px, ground(px) - 0.5);
        g.fillStyle = "#eef7fd";
        g.strokeStyle = "#7fa6c4";
        g.lineWidth = lw(v, 1.5);
        g.beginPath();
        g.ellipse(0, 5, 4.5, 5.5, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.beginPath();
        g.arc(0.4, 12.5, 3, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = "#ff9f1c";
        g.beginPath();
        g.moveTo(3.2, 12.8);
        g.lineTo(5.6, 12.3);
        g.lineTo(3.2, 11.8);
        g.fill();
        g.fillStyle = INK;
        g.beginPath();
        g.arc(1.6, 13.3, 0.35, 0, Math.PI * 2);
        g.fill();
        // sciarpa vera
        g.fillStyle = "#e94f37";
        g.fillRect(-2.6, 9.6, 5.6, 1);
        g.fillRect(-2.4, 7.6, 1, 2.2);
        g.restore();
        break;
      }
      case "La stazione meteo": {
        const px = m.x + 9;
        local(v, px, ground(px) - 0.5);
        g.strokeStyle = INK;
        g.lineWidth = lw(v, 1.5);
        g.fillStyle = "#5b6b80";
        for (const lx of [-3.5, 3.5]) g.fillRect(lx - 0.2, 0, 0.4, 2.5);
        g.fillStyle = "#e94f37";
        g.fillRect(-4.5, 2.5, 9, 4.5);
        g.strokeRect(-4.5, 2.5, 9, 4.5);
        g.fillStyle = "#fbf6ea";
        g.fillRect(-4.5, 6.4, 9, 0.6);
        g.fillStyle = "#ffe08a";
        g.fillRect(-3, 3.8, 1.6, 1.4);
        g.fillRect(1.4, 3.8, 1.6, 1.4);
        // antenna e anemometro che gira
        g.fillStyle = "#5b6b80";
        g.fillRect(3, 7, 0.25, 6);
        const a = v.t * 6;
        for (let i = 0; i < 3; i++) {
          const aa = a + (i * Math.PI * 2) / 3;
          g.beginPath();
          g.arc(3.1 + Math.cos(aa) * 0.9, 13 + Math.sin(aa) * 0.25, 0.3, 0, Math.PI * 2);
          g.fill();
        }
        g.fillRect(-2.5, 7, 0.2, 4);
        g.fillStyle = "#ff9f1c";
        g.beginPath();
        g.moveTo(-2.3, 11);
        g.lineTo(-0.6 + Math.sin(v.t * 7) * 0.2, 10.4);
        g.lineTo(-2.3, 9.8);
        g.fill();
        g.restore();
        break;
      }
      case "Il ghiacciaio": {
        // parete di ghiaccio blu con i crepacci
        const px = m.x + 50;
        local(v, px, ground(px) - 1);
        g.fillStyle = "#8fd0f0";
        g.beginPath();
        g.moveTo(-10, 0);
        g.lineTo(-8, 9);
        g.lineTo(-3, 11);
        g.lineTo(2, 9.5);
        g.lineTo(6, 12);
        g.lineTo(10, 0);
        g.closePath();
        g.fill();
        g.strokeStyle = "#4f9cc8";
        g.lineWidth = lw(v, 2);
        g.beginPath();
        for (const cx of [-6, -1, 4]) {
          g.moveTo(cx, 9);
          g.lineTo(cx + 0.8, 5);
          g.lineTo(cx - 0.3, 1);
        }
        g.stroke();
        g.fillStyle = SNOW;
        g.beginPath();
        g.moveTo(-8.4, 8.5);
        g.lineTo(-3, 11);
        g.lineTo(2, 9.5);
        g.lineTo(6, 12);
        g.lineTo(7, 9);
        g.lineTo(2, 8);
        g.lineTo(-3, 9.5);
        g.closePath();
        g.fill();
        g.restore();
        break;
      }
      case "L'arco di ghiaccio": {
        // arco naturale, ci si passa sotto (o sopra)
        local(v, m.x + 20, 0);
        const b0 = ground(m.x + 6);
        const b1 = ground(m.x + 34);
        const top = Math.max(b0, b1) + 22;
        g.fillStyle = "#a9dcf3";
        g.strokeStyle = "#5ba7d0";
        g.lineWidth = lw(v, 1.5);
        g.beginPath();
        g.moveTo(-16, b0 - 1);
        g.quadraticCurveTo(-17, top + 2, 0, top + 3);
        g.quadraticCurveTo(17, top + 2, 16, b1 - 1);
        g.lineTo(10, b1 - 1);
        g.quadraticCurveTo(10, top - 4, 0, top - 4);
        g.quadraticCurveTo(-10, top - 4, -10, b0 - 1);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = SNOW;
        g.beginPath();
        g.moveTo(-14, top - 2);
        g.quadraticCurveTo(-12, top + 3.6, 0, top + 3.6);
        g.quadraticCurveTo(12, top + 3.6, 14, top - 2);
        g.quadraticCurveTo(0, top + 2.4, -14, top - 2);
        g.fill();
        g.restore();
        break;
      }
      case "Il faro dei ghiacci": {
        const px = m.x + 12;
        const by = ground(px) - 0.5;
        local(v, px, by);
        g.strokeStyle = INK;
        g.lineWidth = lw(v, 1.5);
        g.beginPath();
        g.moveTo(-2.5, 0);
        g.lineTo(-1.6, 20);
        g.lineTo(1.6, 20);
        g.lineTo(2.5, 0);
        g.closePath();
        g.fillStyle = "#fbf6ea";
        g.fill();
        g.save();
        g.clip();
        g.fillStyle = "#e94f37";
        for (const yy of [3, 10, 17]) g.fillRect(-3, yy, 6, 3.4);
        g.restore();
        g.stroke();
        g.fillStyle = "#ffe08a";
        g.fillRect(-1.3, 20, 2.6, 2.2);
        g.strokeRect(-1.3, 20, 2.6, 2.2);
        g.fillStyle = "#2c3e63";
        g.beginPath();
        g.moveTo(-1.8, 22.2);
        g.lineTo(0, 24);
        g.lineTo(1.8, 22.2);
        g.fill();
        g.restore();
        // fascio di luce che gira
        const a = Math.sin(v.t * 1.2);
        g.save();
        g.globalCompositeOperation = "lighter";
        const ox = sx(v, px);
        const oy = sy(v, by + 21);
        const len = 60 * v.k;
        const gr = g.createRadialGradient(ox, oy, 0, ox, oy, len);
        gr.addColorStop(0, "rgba(255,240,170,0.45)");
        gr.addColorStop(1, "rgba(255,240,170,0)");
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(ox, oy);
        g.lineTo(ox + Math.cos(a * 1.4) * len * Math.sign(a || 1), oy - 0.1 * len + Math.sin(a) * 0.05 * len);
        g.lineTo(ox + Math.cos(a * 1.4) * len * Math.sign(a || 1), oy + 0.1 * len + Math.sin(a) * 0.05 * len);
        g.closePath();
        g.fill();
        g.restore();
        break;
      }
      case "La Montagna dell'Aurora":
        drawGoal(v, m.x);
        break;
    }
    // cartello
    if (m.x !== GOAL) {
      const passed = best >= m.x;
      local(v, m.x, y);
      g.fillStyle = "#5b4a3a";
      g.fillRect(-0.15, 0, 0.3, 3.2);
      g.fillStyle = passed ? "#2ec4b6" : "#ff9f1c";
      g.fillRect(-2, 2.4, 4, 1.4);
      g.restore();
      const fs = Math.max(11, Math.min(18, v.k * 0.9));
      label(g, m.name, sx(v, m.x), sy(v, y + 4.2), fs, "#fbf6ea");
      label(g, `${m.x} m`, sx(v, m.x), sy(v, y + 4.2) + fs * 1.1, fs * 0.8, "#ffd166");
    }
  }
}

// la meta: la Montagna dell'Aurora, con tutta la colonia che aspetta ai piedi
function drawGoal(v: View, x: number) {
  const { g } = v;
  const y = ground(x);
  local(v, x, y);
  // il monte
  g.fillStyle = "#cfe6f5";
  g.strokeStyle = "#7fa6c4";
  g.lineWidth = lw(v, 2);
  g.beginPath();
  g.moveTo(10, 0);
  g.lineTo(38, 52);
  g.lineTo(44, 48);
  g.lineTo(50, 60);
  g.lineTo(86, 0);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.moveTo(32, 40);
  g.lineTo(38, 52);
  g.lineTo(44, 48);
  g.lineTo(50, 60);
  g.lineTo(58, 46);
  g.lineTo(50, 50);
  g.lineTo(44, 42);
  g.lineTo(38, 46);
  g.closePath();
  g.fill();
  g.fillStyle = "#9cc8e6";
  g.beginPath();
  g.moveTo(50, 60);
  g.lineTo(86, 0);
  g.lineTo(62, 0);
  g.lineTo(58, 46);
  g.closePath();
  g.fill();
  // bandiera in cima
  g.fillStyle = INK;
  g.fillRect(49.85, 60, 0.3, 5);
  g.fillStyle = "#ff9f1c";
  g.beginPath();
  g.moveTo(50.15, 65);
  g.lineTo(53 + Math.sin(v.t * 6) * 0.3, 64);
  g.lineTo(50.15, 63);
  g.fill();
  // la colonia in festa
  for (let i = 0; i < 34; i++) {
    const px = -50 + i * 2.1 + Math.sin(i * 3.1) * 0.6;
    penguin(g, px, Math.abs(Math.sin(v.t * 5 + i * 0.7)) * 0.35, i % 5 === 0, Math.sin(v.t * 7 + i));
  }
  g.restore();
  const fs = Math.max(14, Math.min(26, v.k * 1.4));
  label(g, "LA MONTAGNA DELL'AURORA", sx(v, x), sy(v, y + 18), fs, "#ffd166");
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
export function fishShape(g: CanvasRenderingContext2D, r: number, wig: number) {
  g.beginPath();
  g.moveTo(r, 0);
  g.quadraticCurveTo(r * 0.3, -r * 0.6, -r * 0.5, 0);
  g.lineTo(-r * 1.05, -r * 0.5 + wig);
  g.lineTo(-r * 0.95, r * 0.5 + wig);
  g.lineTo(-r * 0.5, 0);
  g.quadraticCurveTo(r * 0.3, r * 0.6, r, 0);
  g.closePath();
}

export function drawItems(v: View, items: Item[]) {
  const { g } = v;
  const minR = 7;
  for (const it of items) {
    if (it.taken || !visible(v, it.x, 5)) continue;
    const X = sx(v, it.x);
    const Y = sy(v, it.y);
    if (it.kind === "fish") {
      const r = Math.max(minR * 1.15, v.k * 0.85);
      const wig = Math.sin(v.t * 9 + it.t) * r * 0.15;
      g.save();
      g.translate(X, Y + Math.sin(v.t * 3 + it.t) * r * 0.15);
      g.rotate(Math.sin(v.t * 2 + it.t) * 0.2);
      fishShape(g, r, wig);
      g.fillStyle = "#bfe0f2";
      g.fill();
      g.lineWidth = 1.6;
      g.strokeStyle = INK;
      g.stroke();
      g.fillStyle = "#6fb6dd";
      g.beginPath();
      g.ellipse(0, r * 0.12, r * 0.45, r * 0.12, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = INK;
      g.beginPath();
      g.arc(r * 0.55, -r * 0.08, Math.max(1, r * 0.09), 0, Math.PI * 2);
      g.fill();
      g.restore();
    } else if (it.kind === "star") {
      // stella polare: ricarica i razzi
      const r = Math.max(minR * 1.5, v.k * 1.1);
      const bob = Math.sin(v.t * 3 + it.t) * r * 0.15;
      const glow = g.createRadialGradient(X, Y + bob, 0, X, Y + bob, r * 2.4);
      glow.addColorStop(0, "rgba(255,240,150,0.55)");
      glow.addColorStop(1, "rgba(255,240,150,0)");
      g.fillStyle = glow;
      g.fillRect(X - r * 2.4, Y + bob - r * 2.4, r * 4.8, r * 4.8);
      g.save();
      g.translate(X, Y + bob);
      g.rotate(v.t * 1.5 + it.t);
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rr = i % 2 ? r * 0.42 : r;
        g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.closePath();
      g.fillStyle = "#ffe36e";
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = INK;
      g.stroke();
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      g.fill();
      g.restore();
    } else {
      // skua: uccello marrone prepotente
      const r = Math.max(minR * 1.3, v.k * 0.9);
      const flap = Math.sin(v.t * 10 + it.t);
      g.save();
      g.translate(X, Y);
      g.lineWidth = 1.6;
      g.strokeStyle = INK;
      g.fillStyle = "#6b4f3a";
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(-r * 0.1, -r * 0.1);
        g.quadraticCurveTo(side * r * 0.2, -r * 1.2 * flap, side * r * 1.6, -r * 0.9 * flap);
        g.lineTo(side * r * 0.3, r * 0.1);
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.fillStyle = "#8a6a50";
      g.beginPath();
      g.ellipse(0, 0, r, r * 0.42, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.beginPath();
      g.arc(-r * 0.85, -r * 0.2, r * 0.35, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = "#2a2233";
      g.beginPath();
      g.moveTo(-r * 1.15, -r * 0.25);
      g.lineTo(-r * 1.6, -r * 0.05);
      g.lineTo(-r * 1.15, -r * 0.02);
      g.fill();
      // sopracciglio arrabbiato
      g.strokeStyle = INK;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(-r * 1.05, -r * 0.45);
      g.lineTo(-r * 0.75, -r * 0.35);
      g.stroke();
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(-r * 0.92, -r * 0.28, r * 0.09, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
}
