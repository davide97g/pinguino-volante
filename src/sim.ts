// Fisica del pinguino, sul modello dei classici giochi di lancio: scivolo in cima a un dirupo, poi un corpo con
// assetto libero (le frecce lo ruotano e lui resta dove lo lasci), portanza perpendicolare alla velocità,
// resistenza, stallo oltre un angolo d'attacco, razzi lungo il becco. Toccata la banchisa scivola e rimbalza
// finché si ferma. Niente rendering qui: lo usa anche tools/tune.ts per bilanciare il gioco.
import {
  BOOST_THRUST,
  fuelOf,
  G,
  PITCH_RATE,
  RAMP_DROP,
  RAMP_EXIT,
  RAMP_LIP,
  SLED_DRAG,
  SLED_FRICTION,
  SNOW_BASE,
  SNOW_MUL,
  SNOW_DAMP,
  TIME_SCALE,
  WING_CHUTE,
  WING_DRAG,
  WING_LIFT,
  type Levels,
} from "./config";
import { ground } from "./world";

export type Ramp = { pts: { x: number; y: number; s: number }[]; len: number; lipY: number; topX: number; topY: number };

// lo scivolo finisce con il dente in x = 0, sul ciglio del dirupo
export function buildRamp(lv: number): Ramp {
  const D = RAMP_DROP[lv];
  const lipY = RAMP_LIP[lv];
  const L = D * 1.35 + 8;
  const exit = (RAMP_EXIT[lv] * Math.PI) / 180;
  const pts: Ramp["pts"] = [];
  // Hermite cubica: parte ripida, finisce col dente all'insù
  const m0 = -2.4 * D;
  const m1 = Math.tan(exit) * L;
  let s = 0;
  const N = 100;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const h00 = 2 * t ** 3 - 3 * t ** 2 + 1;
    const h10 = t ** 3 - 2 * t ** 2 + t;
    const h01 = -2 * t ** 3 + 3 * t ** 2;
    const h11 = t ** 3 - t ** 2;
    const x = -L + t * L;
    const y = Math.max(lipY * 0.5, h00 * (lipY + D) + h10 * m0 + h01 * lipY + h11 * m1);
    if (i) s += Math.hypot(x - pts[i - 1].x, y - pts[i - 1].y);
    pts.push({ x, y, s });
  }
  return { pts, len: s, lipY, topX: -L, topY: lipY + D };
}

export function rampAt(r: Ramp, s: number) {
  const p = r.pts;
  let i = 1;
  while (i < p.length - 1 && p[i].s < s) i++;
  const a = p[i - 1];
  const b = p[i];
  const t = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s || 1)));
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, ang: Math.atan2(b.y - a.y, b.x - a.x) };
}

export type Phase = "ramp" | "air" | "ground" | "stop";
export type Flyer = {
  phase: Phase;
  x: number;
  y: number;
  vx: number;
  vy: number;
  th: number; // assetto (rad, + = becco in su); libero, anche il giro della morte
  s: number; // posizione sulla rampa
  vs: number; // velocità sulla rampa
  fuel: number;
  boosting: boolean;
  t: number; // tempo dal via
  launchT: number; // istante del distacco dallo scivolo (-1 = ancora sopra)
  maxX: number;
  maxAlt: number;
  maxV: number;
  stopT: number;
  bounces: number;
  stall: boolean;
  lastImpact: number; // velocità normale all'ultimo impatto (per gli effetti)
  impactKind: "" | "bounce" | "slide" | "crash";
  aoa: number;
  jumpQ: number; // qualità dello stacco sul dente: -1 = non ancora provato, 0 = sbagliato (troppo presto), fino a 1
  skips: number; // rimbalzi di fila sulla neve (come un sasso sull'acqua), si azzera col tonfo
};

// jump: ▲ premuto in questo passo (fronte), usato sullo scivolo per lo stacco
export type Input = { pitch: number; boost: boolean; jump?: boolean };

// la finestra dello stacco: gli ultimi metri dello scivolo, pari a ~0,6 s reali alla velocità di adesso
// (il perfetto è l'ultimo quarto: ~0,15 s, come un tempo di batteria)
export const JUMP_REAL_S = 0.6;
export const jumpWindow = (r: Ramp, vs: number) => Math.min(r.len * 0.5, Math.max(4, vs * TIME_SCALE * JUMP_REAL_S));
export const STACCO_BONUS = 0.2; // velocità in più all'uscita con lo stacco perfetto
export const PERFECT = 0.75;

export function newFlyer(lv: Levels, ramp: Ramp): Flyer {
  const p = rampAt(ramp, 0);
  return {
    phase: "ramp",
    x: p.x,
    y: p.y,
    vx: 0,
    vy: 0,
    th: p.ang,
    s: 0,
    vs: 0.5,
    fuel: fuelOf(lv),
    boosting: false,
    t: 0,
    launchT: -1,
    maxX: 0,
    maxAlt: 0,
    maxV: 0,
    stopT: 0,
    bounces: 0,
    stall: false,
    lastImpact: 0,
    impactKind: "",
    aoa: 0,
    jumpQ: -1,
    skips: 0,
  };
}

export const flightTime = (f: Flyer) => (f.launchT < 0 ? 0 : (f.t - f.launchT) / TIME_SCALE);

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const STALL = 0.3; // angolo d'attacco oltre il quale l'ala smette di portare (~17°)
const AERO = 0.45; // scala di tutta l'aerodinamica: più bassa = voli più veloci
const BODY_DRAG = 0.0036 * AERO; // il pinguino nudo

export const AIR_SCALE = 1600; // metri: ogni 1.600 m l'aria è ~2,7 volte più rada
export const airDensity = (y: number) => Math.exp(-Math.max(0, y) / AIR_SCALE);

// coefficiente di portanza: lineare fino allo stallo, poi crolla verso una lastra piatta
function lift(a: number) {
  const abs = Math.abs(a);
  if (abs <= STALL) return a;
  const flat = 0.15 * Math.sin(2 * a); // lastra piatta (anche all'indietro)
  const k = Math.min(1, (abs - STALL) / 0.25);
  return Math.sign(a) * STALL * (1 - k) * 0.9 + flat * k;
}

function aero(f: Flyer, lv: Levels, dt: number, ground: boolean) {
  const v = Math.hypot(f.vx, f.vy);
  if (v < 0.01) return;
  const phi = Math.atan2(f.vy, f.vx);
  const a = wrap(f.th - phi);
  f.aoa = a;
  const cl = lift(a);
  f.stall = Math.abs(a) > STALL + 0.04 && v > 2;
  // l'aria si fa sottile salendo: meno resistenza (e meno portanza), lassù si va fortissimo
  const q = v * v * airDensity(f.y);
  const WL = WING_LIFT[lv.ali] * AERO;
  const L = WL * q * cl;
  // resistenza: corpo + ala + indotta + muso di traverso
  const s2 = Math.sin(a) ** 2;
  const cd = BODY_DRAG * SLED_DRAG[lv.slitta] + (WING_DRAG[lv.ali] + 0.03 * s2) * AERO + WL * 0.12 * cl * cl;
  const D = cd * q;
  // portanza a sinistra della velocità
  let ax = -Math.sin(phi) * L - Math.cos(phi) * D;
  let ay = Math.cos(phi) * L - Math.sin(phi) * D;
  // non si cambia direzione più di così in un passo (stabilità numerica)
  const amax = 120;
  const am = Math.hypot(ax, ay);
  if (am > amax) {
    ax *= amax / am;
    ay *= amax / am;
  }
  // a terra la portanza serve solo a staccarsi
  if (ground) return { ax, ay };
  f.vx += ax * dt;
  f.vy += ay * dt;
  return { ax, ay };
}

export function step(f: Flyer, lv: Levels, ramp: Ramp, inp: Input, dt: number) {
  f.impactKind = "";
  if (f.phase === "stop") return;
  f.t += dt;
  const thrust = BOOST_THRUST[lv.razzi];
  const wasBoost = f.boosting;
  f.boosting = inp.boost && f.fuel > 0 && thrust > 0;
  // all'accensione un calcio secco lungo il becco: ci si spara via
  if (f.boosting && !wasBoost && f.phase === "air") {
    f.vx += Math.cos(f.th) * thrust * 0.18;
    f.vy += Math.sin(f.th) * thrust * 0.18;
  }
  if (f.boosting) f.fuel = Math.max(0, f.fuel - dt / TIME_SCALE);

  if (f.phase === "ramp") {
    // stacco: un solo tentativo. Nella finestra vale di più quanto più è vicino al dente; prima è sprecato.
    if (inp.jump && f.jumpQ < 0) {
      const left = ramp.len - f.s;
      const w = jumpWindow(ramp, f.vs);
      f.jumpQ = left > w ? 0 : Math.max(0.05, 1 - left / w);
    }
    const p = rampAt(ramp, f.s);
    const acc =
      -G * Math.sin(p.ang) -
      SLED_FRICTION[lv.slitta] * 0.5 * G * Math.cos(p.ang) -
      BODY_DRAG * SLED_DRAG[lv.slitta] * f.vs * f.vs +
      (f.boosting ? thrust : 0);
    f.vs = Math.max(0.5, f.vs + acc * dt);
    f.s += f.vs * dt;
    const q = rampAt(ramp, Math.min(f.s, ramp.len));
    f.x = q.x;
    f.y = q.y;
    f.th = q.ang;
    if (f.s >= ramp.len) {
      f.phase = "air";
      f.launchT = f.t;
      const q01 = Math.max(0, f.jumpQ);
      const perfect = q01 >= PERFECT;
      f.vs *= 1 + STACCO_BONUS * (perfect ? 1 : q01 * 0.6);
      // lo stacco butta anche un po' in su
      const ang = q.ang + (perfect ? 0.08 : q01 * 0.04);
      f.vx = Math.cos(ang) * f.vs;
      f.vy = Math.sin(ang) * f.vs;
    }
    f.maxV = Math.max(f.maxV, f.vs);
    return;
  }

  const turn = (inp.pitch * PITCH_RATE * dt) / TIME_SCALE;

  if (f.phase === "air") {
    f.th = wrap(f.th + turn);
    aero(f, lv, dt, false);
    f.vy -= G * dt;
    // ombrello e parapendio: frenano la discesa (solo quando si scende)
    const chute = WING_CHUTE[lv.ali];
    if (chute && f.vy < 0) f.vy = Math.min(0, f.vy + chute * f.vy * f.vy * airDensity(f.y) * dt);
    if (f.boosting) {
      f.vx += Math.cos(f.th) * thrust * dt;
      f.vy += Math.sin(f.th) * thrust * dt;
    }
    // in stallo il peso tira giù il becco, piano: si recupera picchiando
    if (f.stall && !inp.pitch && !f.boosting) f.th = wrap(f.th + wrap(Math.atan2(f.vy, f.vx) - f.th) * Math.min(1, 0.9 * dt));
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    const gy = ground(f.x);
    f.maxAlt = Math.max(f.maxAlt, f.y - gy);
    if (f.y <= gy && f.x > 0) touchdown(f, gy);
    else if (f.y <= gy) {
      // sotto il dirupo (non succede quasi mai): appoggia e scivola
      f.y = gy;
      f.vy = Math.max(0, f.vy);
    }
  } else if (f.phase === "ground") {
    // a terra si può alzare il becco (fino a ~30°) per staccarsi se si va forte
    f.th = Math.max(-0.05, Math.min(0.5, f.th + turn));
    if (!inp.pitch) f.th += (0 - f.th) * Math.min(1, dt * 1.5);
    let vt = f.vx;
    const res = aero(f, lv, dt, true);
    const liftUp = res ? res.ay : 0;
    const drag = res ? res.ax : 0;
    // attrito: la slitta sotto la pancia
    const load = Math.max(0, G - liftUp);
    // sulla neve frena molto più che sullo scivolo: attrito fisso + una parte che cresce con la velocità,
    // così una scivolata lunga si spegne in pochi secondi invece di trascinarsi
    const mu = SNOW_BASE + SLED_FRICTION[lv.slitta] * SNOW_MUL;
    vt += (drag - Math.sign(vt) * (mu * load + SNOW_DAMP * vt)) * dt;
    if (f.boosting) vt += Math.cos(f.th) * thrust * dt;
    if (vt < 0) vt = 0;
    f.vx = vt;
    f.vy = 0;
    f.x += f.vx * dt;
    f.y = ground(f.x);
    if (liftUp + (f.boosting ? Math.sin(f.th) * thrust : 0) > G * 1.02 && vt > 8) {
      f.phase = "air";
      f.vy = 0.5;
      f.y += 0.05;
    } else {
      if (vt < 0.6) f.stopT += dt / TIME_SCALE;
      else f.stopT = 0;
      if (f.stopT > 0.4 || f.t > 600) f.phase = "stop";
    }
  }
  f.maxX = Math.max(f.maxX, f.x);
  f.maxV = Math.max(f.maxV, Math.hypot(f.vx, f.vy));
}

function touchdown(f: Flyer, gy: number) {
  let vn = f.vy; // banchisa piatta: la normale è y
  let vt = f.vx;
  f.y = gy;
  f.lastImpact = -vn;
  const nose = wrap(f.th); // assetto rispetto alla neve
  const steep = Math.atan2(-vn, Math.max(0.1, Math.abs(vt))); // quanto scende ripido
  f.bounces++;
  if (Math.abs(nose) > 1.2 || (nose < -0.55 && -vn > 10) || (steep > 0.9 && -vn > 18)) {
    // di becco o di schiena nella neve: tonfo, si perde quasi tutto
    vt *= 0.25;
    vn = -vn * 0.15;
    f.impactKind = "crash";
    f.th = 0.2;
    f.skips = 0;
  } else if (-vn > 6) {
    // rimbalzo: più si arriva radenti, meno si perde
    const keep = 0.92 - Math.min(0.5, steep * 0.55) - Math.abs(nose - 0.05) * 0.2;
    vt *= Math.max(0.35, keep);
    vn = -vn * 0.32;
    f.impactKind = "bounce";
    f.skips++;
  } else {
    vn = 0;
    vt *= 0.97;
    f.impactKind = "slide";
  }
  f.vx = Math.max(0, vt);
  f.vy = vn;
  if (vn <= 1.2) {
    f.phase = "ground";
    f.vy = 0;
    f.th = Math.max(-0.05, Math.min(0.4, f.th));
  } else f.y = gy + 0.05;
}
