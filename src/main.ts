import { initAudio, isMuted, music, quietFlight, setFlight, sfx, toggleMute } from "./audio";
import { drawRider, RIDER_LIFT, RIDER_UNIT } from "./rider";
import {
  BONUS,
  BOOST_FUEL,
  BUCKETS,
  dailyGoal,
  dateOf,
  dayLabel,
  DEADLINE,
  fish,
  G,
  GOAL,
  MAGNET,
  MILESTONES,
  PAY,
  RAMP_DROP,
  TIME_SCALE,
  UPGRADES,
  BOOST_THRUST,
  WING_DRAG,
  type Levels,
  type Milestone,
  type UpKey,
} from "./config";
import {
  drawFar,
  drawGround,
  drawHills,
  drawIgloos,
  drawItems,
  drawLandmarks,
  drawNight,
  drawRamp,
  drawRecordFlag,
  drawSeals,
  drawSky,
  drawSpires,
  drawWhales,
  label,
  star,
  sx,
  sy,
  type View,
} from "./scenery";
import { board, player, setNick, submit, type Board } from "./scores";
import { buildRamp, newFlyer, rampAt, step, type Flyer, type Ramp } from "./sim";
import { buildIgloos, buildItems, buildSeals, buildSpires, domeY, ground, isWater, nestTop, ventTop, WHALES, type Igloo, type Item } from "./world";

// ---------- salvataggio ----------
type Save = {
  money: number;
  lv: Levels;
  run: number; // prossimo volo (1 = giorno 1)
  best: number;
  bestAlt: number;
  bestKmh: number;
  passed: number[];
  won: boolean;
  wonRun: number;
  nests: number;
  playTime: number;
};
const KEY = "pinguino-volante-save";
const fresh = (): Save => ({
  money: 0,
  lv: { rampa: 0, ali: 0, razzi: 0, krill: 0, sasso: 0 },
  run: 1,
  best: 0,
  bestAlt: 0,
  bestKmh: 0,
  passed: [],
  won: false,
  wonRun: 0,
  nests: 0,
  playTime: 0,
});
function load(): Save {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    if (s && typeof s.money === "number") return { ...fresh(), ...s, lv: { ...fresh().lv, ...s.lv } };
  } catch {
    /* niente */
  }
  return fresh();
}
let save = load();
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* pazienza */
  }
}

// ---------- canvas ----------
const canvas = document.getElementById("game") as HTMLCanvasElement;
const g = canvas.getContext("2d")!;
let W = 960;
let H = 720;
let DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
}
window.addEventListener("resize", resize);
resize();

const $ = (id: string) => document.getElementById(id)!;
const ui = {
  title: $("title"),
  shop: $("shop"),
  results: $("results"),
  win: $("win"),
  pause: $("pause"),
  touch: $("touch"),
  nickForm: $("nick") as HTMLFormElement,
  nickInput: $("nick-input") as HTMLInputElement,
  reset: $("reset"),
  cards: $("cards"),
  money: $("money"),
  date: $("date"),
  res: $("res"),
  rank: $("rank"),
  mute: $("mute"),
};

// ---------- stato ----------
type State = "title" | "shop" | "ready" | "fly" | "results" | "win";
let state: State = "title";
let paused = false;
let clock = 0;

const igloos = buildIgloos();
const spires = buildSpires();
const seals = buildSeals();
const iglooGrid = new Map<number, Igloo[]>();
for (const h of igloos) {
  const b = Math.floor(h.x / 20);
  for (const k of [b - 1, b, b + 1]) {
    if (!iglooGrid.has(k)) iglooGrid.set(k, []);
    iglooGrid.get(k)!.push(h);
  }
}
const igloosNear = (x: number) => iglooGrid.get(Math.floor(x / 20)) || [];

let ramp: Ramp = buildRamp(save.lv.rampa);
let f: Flyer = newFlyer(save.lv, ramp);
let items: Item[] = [];
type Bucket = { x: number; y: number; vx: number; vy: number; rot: number };
let buckets: Bucket[] = [];
let bucketsLeft = 0;
const DUST = "#f2f8fc";
const SPLASH = "#9fd8f5";
type RunStats = { fish: number; nest: number; igloo: number; stars: number; skuas: number; seals: number; marks: Milestone[] };
let stats: RunStats = { fish: 0, nest: 0, igloo: 0, stars: 0, skuas: 0, seals: 0, marks: [] };
let endT = 0;
let winNow = false;
let dizzy = 0;
let hitstop = 0;
let shake = 0;
let flash = 0;
let flashColor = "#fff";

// camera
const cam = { x: 0, y: 10, k: 30 };
let lastCam = { x: 0, y: 0 };

// particelle in coordinate mondo
type P = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; grav: number; kind: "dot" | "spark" | "puff" | "feather" | "star" };
const parts: P[] = [];
function emit(x: number, y: number, n: number, o: Partial<P> & { speed?: number; spread?: number; dir?: number }) {
  for (let i = 0; i < n; i++) {
    const a = (o.dir ?? Math.random() * Math.PI * 2) + (Math.random() - 0.5) * (o.spread ?? Math.PI * 2);
    const s = (o.speed ?? 5) * (0.4 + Math.random() * 0.8);
    const life = (o.max ?? 0.8) * (0.6 + Math.random() * 0.6);
    parts.push({
      x,
      y,
      vx: Math.cos(a) * s + (o.vx ?? 0),
      vy: Math.sin(a) * s + (o.vy ?? 0),
      life,
      max: life,
      size: (o.size ?? 3) * (0.6 + Math.random() * 0.8),
      color: o.color ?? "#fff",
      grav: o.grav ?? 0,
      kind: o.kind ?? "dot",
    });
  }
  if (parts.length > 900) parts.splice(0, parts.length - 900);
}

// testi che volano su
type Pop = { x: number; y: number; text: string; color: string; life: number; size: number };
const pops: Pop[] = [];
function pop(x: number, y: number, text: string, color = "#ffd166", size = 18) {
  pops.push({ x, y, text, color, life: 1.4, size });
}
let banner = { text: "", sub: "", life: 0, color: "#ffd166" };
function showBanner(text: string, sub = "", color = "#ffd166") {
  banner = { text, sub, life: 2.4, color };
}

// neve che cade, in coordinate schermo
const flakes = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.9, w: Math.random() * 6 }));

// ---------- input ----------
const keys = new Set<string>();
const touch = { up: false, down: false, boost: false };
let isTouch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window || location.search.includes("touch");
let dropQueued = false;

function typing(e: Event) {
  return e.target instanceof Node && ui.nickForm.contains(e.target) && !ui.title.hidden;
}
window.addEventListener("keydown", (e) => {
  if (typing(e)) return;
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  initAudio();
  if (k === "m") return toggleMuteUi();
  if (k === "p" || k === "escape") {
    if (state === "fly" || state === "ready") togglePause();
    return;
  }
  if (e.repeat) return;
  keys.add(k);
  if (paused) return;
  if (state === "ready" && (k === " " || k === "arrowup" || k === "enter" || k === "w")) startRun();
  else if (state === "fly" && ["x", "c", "enter", "arrowright", "d"].includes(k)) dropQueued = true;
  else if (state === "shop") {
    if (k === " " || k === "enter") goFly();
    const n = Number(k);
    if (n >= 1 && n <= UPGRADES.length) buy(UPGRADES[n - 1].key);
  } else if (state === "results" && (k === " " || k === "enter")) toShop();
  else if (state === "win" && (k === " " || k === "enter")) afterWin();
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => {
  keys.clear();
  touch.up = touch.down = touch.boost = false;
});

function holdButton(id: string, on: (v: boolean) => void) {
  const b = $(id);
  const set = (v: boolean) => {
    on(v);
    b.classList.toggle("on", v);
  };
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    isTouch = true;
    initAudio();
    b.setPointerCapture(e.pointerId);
    set(true);
  });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(ev, () => set(false));
  b.addEventListener("contextmenu", (e) => e.preventDefault());
}
holdButton("t-up", (v) => {
  touch.up = v;
  if (v && state === "ready") startRun();
});
holdButton("t-down", (v) => (touch.down = v));
holdButton("t-boost", (v) => {
  touch.boost = v;
  if (v && state === "ready") startRun();
});
holdButton("t-drop", (v) => {
  if (v && state === "fly") dropQueued = true;
});
canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "mouse") isTouch = true;
  initAudio();
  if (state === "ready" && !paused) startRun();
});

$("mute").addEventListener("click", () => {
  initAudio();
  toggleMuteUi();
});
$("pause-btn").addEventListener("click", () => {
  if (state === "fly" || state === "ready") togglePause();
});
$("resume").addEventListener("click", () => togglePause());
$("quit").addEventListener("click", () => {
  paused = false;
  ui.pause.hidden = true;
  if (state === "fly") endRun(true);
  else toShop();
});
function toggleMuteUi() {
  toggleMute();
  ui.mute.textContent = isMuted() ? "✕" : "♪";
  ui.mute.setAttribute("aria-pressed", String(isMuted()));
}
ui.mute.textContent = isMuted() ? "✕" : "♪";
function togglePause() {
  paused = !paused;
  ui.pause.hidden = !paused;
  if (paused) quietFlight();
  sfx.click();
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && (state === "fly" || state === "ready") && !paused) togglePause();
});

// ---------- titolo ----------
ui.nickInput.value = player().nick || "";
ui.nickForm.addEventListener("submit", (e) => {
  e.preventDefault();
  setNick(ui.nickInput.value);
  ui.nickInput.blur();
  initAudio();
  sfx.go();
  toShop();
});
ui.reset.hidden = save.run <= 1;
ui.reset.addEventListener("click", () => {
  if (!confirm("Ricominciare dal giorno 1? Perdi pesci e potenziamenti.")) return;
  save = fresh();
  persist();
  ui.reset.hidden = true;
  sfx.click();
});
if (isTouch) $("title-hint").textContent = "Tasti ▲▼ per inclinarti · RAZZO per la spinta · KRILL ai pulcini";

function renderBoard(el: HTMLElement, b: Board | null) {
  if (!b || !b.rows.length) {
    el.innerHTML = b ? "<li class='empty'>Nessuno ancora: il primo sei tu</li>" : "<li class='empty'>Classifica offline</li>";
    return;
  }
  const fmt = (n: number) => `${fmtNum(n)} m`;
  el.innerHTML = b.rows.map((r) => `<li class="${r.me ? "me" : ""}"><span>${r.rank}</span><b>${r.me ? "TU" : r.tag}</b><em>${fmt(r.score)}</em></li>`).join("");
  if (b.me && b.me.rank && !b.rows.some((r) => r.me)) el.innerHTML += `<li class="me"><span>${b.me.rank}</span><b>TU</b><em>${fmt(b.me.score)}</em></li>`;
}
void board(5).then((b) => renderBoard($("board-title"), b));

const fmtNum = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const fishTxt = (n: number) => `${fmtNum(n)} pesci`;

// ---------- officina ----------
const TIPS = [
  "Consiglio: appena lasci lo scivolo tieni il becco un filo in su",
  "Consiglio: picchia per prendere velocità, poi tira su piano",
  "Consiglio: becco troppo in su = STALLO, e si cade",
  "Consiglio: il vapore degli igloo e lo spruzzo delle balene ti spingono in alto",
  "Consiglio: segui i puntini, quando il cerchio è verde lancia il krill",
  "Consiglio: le stelle polari ricaricano i razzi",
  "Consiglio: le foche sono materassi, rimbalzaci sopra",
  "Consiglio: in acqua arriva veloce e piatto, e rimbalzi come un sasso",
  "Consiglio: gli skua frenano, passaci sopra",
  "Consiglio: atterra dritto, di becco è una panciata",
  "Consiglio: le tappe nuove pagano un bonus la prima volta",
];
const ICONS: Record<UpKey, string> = {
  rampa: `<svg viewBox="0 0 48 48"><path d="M4 40 L4 10 Q10 32 44 34 L44 40 Z" fill="#e6f2fa" stroke="#0d1b2a" stroke-width="3" stroke-linejoin="round"/><path d="M4 10 Q10 32 44 34" fill="none" stroke="#8fd0f0" stroke-width="3"/><path d="M4 22H16M4 31H30" stroke="#7fa6c4" stroke-width="2"/></svg>`,
  ali: `<svg viewBox="0 0 48 48"><path d="M6 36 Q10 12 44 6 Q40 14 42 18 Q34 20 36 26 Q26 28 26 34 Q16 34 6 36 Z" fill="#fdfdfb" stroke="#0d1b2a" stroke-width="3" stroke-linejoin="round"/><path d="M44 6 Q40 14 42 18 Q38 18 34 14 Z" fill="#3a4a63"/><path d="M14 32 Q20 22 34 14 M20 33 Q26 26 36 22" fill="none" stroke="#9fb8cc" stroke-width="2" stroke-linecap="round"/></svg>`,
  razzi: `<svg viewBox="0 0 48 48"><path d="M24 4 L31 14 L31 32 L17 32 L17 14 Z" fill="#e94f37" stroke="#0d1b2a" stroke-width="3" stroke-linejoin="round"/><rect x="17" y="18" width="14" height="5" fill="#ffd166"/><path d="M20 34 L17 44 M24 34 L24 46 M28 34 L31 44" stroke="#5bc0eb" stroke-width="3" stroke-linecap="round"/></svg>`,
  krill: `<svg viewBox="0 0 48 48"><path d="M10 16 H38 L34 42 H14 Z" fill="#5bc0eb" stroke="#0d1b2a" stroke-width="3" stroke-linejoin="round"/><path d="M12 16 Q24 4 36 16" fill="none" stroke="#0d1b2a" stroke-width="2.5"/><ellipse cx="24" cy="16" rx="13" ry="4" fill="#ff7b6b" stroke="#0d1b2a" stroke-width="2.5"/><path d="M18 26 H30" stroke="#fbf6ea" stroke-width="3"/></svg>`,
  sasso: `<svg viewBox="0 0 48 48"><path d="M24 42 C6 30 4 16 14 11 C20 8 24 13 24 16 C24 13 28 8 34 11 C44 16 42 30 24 42 Z" fill="#9aa5b5" stroke="#0d1b2a" stroke-width="3" stroke-linejoin="round"/><path d="M14 17 Q16 13 20 14" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><path d="M38 6 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z" fill="#ffd166"/></svg>`,
};

function statLine(k: UpKey, l: number): string {
  switch (k) {
    case "rampa":
      return `${RAMP_DROP[l]} m di dislivello`;
    case "ali":
      return `resistenza ${Math.round((WING_DRAG[l] / WING_DRAG[0]) * 100)}%`;
    case "razzi":
      return l ? `${BOOST_FUEL[l].toFixed(1).replace(".", ",")} s di spinta, forza ${BOOST_THRUST[l]}` : "nessuna spinta";
    case "krill":
      return `${BUCKETS[l]} secchielli per volo`;
    case "sasso":
      return l ? `+${Math.round(BONUS[l] * 100)}% pesci, calamita ${MAGNET[l]} m` : "nessun bonus";
  }
}

function buildCards() {
  ui.cards.innerHTML = UPGRADES.map(
    (u, i) => `<div class="panel card" id="card-${u.key}">
      <div class="ic">${ICONS[u.key]}</div>
      <h3>${i + 1} · ${u.title}</h3>
      <div class="now"></div>
      <div class="pips">${u.levels
        .slice(1)
        .map(() => "<i></i>")
        .join("")}</div>
      <div class="desc"></div>
      <button type="button" data-k="${u.key}"></button>
    </div>`,
  ).join("");
  ui.cards.querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => {
      initAudio();
      buy(b.dataset.k as UpKey);
    }),
  );
}
buildCards();

function renderShop() {
  ui.money.textContent = fish(save.money);
  const left = DEADLINE - save.run;
  ui.date.textContent =
    left > 0
      ? `${dayLabel(save.run)} · mancano ${left} giorni alla notte dell'aurora`
      : left === 0
        ? `${dayLabel(save.run)}: stanotte si accende l'aurora!`
        : `${dayLabel(save.run)} · l'aurora non aspetta, ma tu prova lo stesso`;
  if (save.won) ui.date.textContent = `${dayLabel(save.run)} · Hai toccato l'aurora! Ora vola ancora più lontano.`;
  for (const u of UPGRADES) {
    const l = save.lv[u.key];
    const card = $(`card-${u.key}`);
    const next = u.levels[l + 1];
    card.querySelector(".now")!.textContent = u.levels[l].name;
    card.querySelectorAll(".pips i").forEach((p, i) => p.classList.toggle("on", i < l));
    const desc = card.querySelector(".desc")!;
    const btn = card.querySelector("button")!;
    if (next) {
      desc.innerHTML = `<b>${next.name}</b>: ${next.desc}<br><span class="stat">${statLine(u.key, l)} → ${statLine(u.key, l + 1)}</span>`;
      btn.textContent = fish(next.cost);
      btn.className = next.cost > save.money ? "poor" : "";
    } else {
      desc.innerHTML = `${u.levels[l].desc}<br><span class="stat">${statLine(u.key, l)}</span>`;
      btn.textContent = "AL MASSIMO";
      btn.className = "max";
    }
  }
  // percorso
  const top = Math.max(GOAL, save.best);
  ($("route-fill") as HTMLElement).style.width = `${Math.min(100, (save.best / top) * 100)}%`;
  const bar = $("route-bar");
  bar.querySelectorAll(".route-tick").forEach((t) => t.remove());
  for (const m of MILESTONES.slice(0, -1)) {
    const t = document.createElement("i");
    t.className = `route-tick${save.best >= m.x ? " done" : ""}`;
    t.style.left = `${(m.x / top) * 100}%`;
    t.title = m.name;
    bar.append(t);
  }
  $("route-best").textContent = `Record: ${fmtNum(save.best)} m`;
  const nx = dailyGoal(save.best);
  $("route-next").textContent = nx ? `Obiettivo di oggi: ${nx.name} (${fmtNum(nx.x)} m)` : "Oltre l'aurora!";
  $("shop-hint").textContent = `${TIPS[(save.run - 1) % TIPS.length]}${isTouch ? "" : " · Tasti 1-5 per comprare, Spazio per volare"}`;
}

function buy(k: UpKey) {
  if (state !== "shop") return;
  const u = UPGRADES.find((x) => x.key === k)!;
  const next = u.levels[save.lv[k] + 1];
  const card = $(`card-${k}`);
  if (!next) return sfx.nope();
  if (next.cost > save.money) {
    sfx.nope();
    card.animate([{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(0)" }], { duration: 220 });
    return;
  }
  save.money -= next.cost;
  save.lv[k]++;
  persist();
  sfx.buy();
  card.classList.remove("bought");
  void card.offsetWidth;
  card.classList.add("bought");
  ui.money.classList.remove("pop");
  void ui.money.offsetWidth;
  ui.money.classList.add("pop");
  if (k === "rampa") ramp = buildRamp(save.lv.rampa);
  prepRun();
  renderShop();
}

function show(s: State) {
  state = s;
  ui.title.hidden = s !== "title";
  ui.shop.hidden = s !== "shop";
  ui.results.hidden = s !== "results";
  ui.win.hidden = s !== "win";
  ui.touch.hidden = !(isTouch && (s === "ready" || s === "fly"));
  ($("pause-btn") as HTMLElement).hidden = !(s === "ready" || s === "fly");
  ($("t-drop") as HTMLButtonElement).disabled = BUCKETS[save.lv.krill] === 0;
  ($("t-boost") as HTMLButtonElement).hidden = BOOST_FUEL[save.lv.razzi] === 0;
  ($("t-boost") as HTMLButtonElement).disabled = false;
}

function toShop() {
  if (state === "results" && performance.now() - shownAt < 400) return;
  quietFlight();
  music("shop");
  ramp = buildRamp(save.lv.rampa);
  prepRun();
  show("shop");
  renderShop();
}

function goFly() {
  if (state !== "shop") return;
  sfx.go();
  prepRun();
  show("ready");
  music("fly");
}
$("go").addEventListener("click", () => {
  initAudio();
  goFly();
});
$("to-shop").addEventListener("click", () => toShop());

// ---------- volo ----------
function prepRun() {
  ramp = buildRamp(save.lv.rampa);
  f = newFlyer(save.lv, ramp);
  items = buildItems(save.run);
  buckets = [];
  bucketsLeft = BUCKETS[save.lv.krill];
  stats = { fish: 0, nest: 0, igloo: 0, stars: 0, skuas: 0, seals: 0, marks: [] };
  for (const h of igloos) h.served = 0;
  endT = 0;
  winNow = false;
  dizzy = 0;
  parts.length = 0;
  pops.length = 0;
  banner.life = 0;
  readyCam();
}

function readyCam() {
  const span = -ramp.topX + 30;
  cam.k = Math.min((W * 0.8) / span, (H * 0.6) / (ramp.topY + 12));
  cam.x = ramp.topX / 2 + 6;
  cam.y = ramp.topY / 2 + 2;
}

function startRun() {
  if (state !== "ready") return;
  state = "fly";
  sfx.go();
  emit(f.x, f.y, 10, { color: DUST, speed: 3, size: 3, max: 0.6, kind: "puff" });
}

const befScale = () => Math.max(cam.k, Math.min(W, H) / 15);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function bucketHit(x0: number, y0: number, x1: number, y1: number): { kind: "nest" | "igloo" | "ground" | "water"; h?: Igloo } | null {
  for (const h of igloosNear(x1)) {
    const c = nestTop(h);
    if (y0 >= c.y && y1 < c.y) {
      const t = (y0 - c.y) / (y0 - y1 || 1);
      const xi = x0 + (x1 - x0) * t;
      if (Math.abs(xi - c.x) < 1.4) return { kind: "nest", h };
    }
    if (Math.abs(x1 - h.x) < h.w / 2 + 0.3 && y1 < domeY(h, x1) && y1 > h.base) return { kind: "igloo", h };
  }
  if (y1 < ground(x1)) return { kind: isWater(x1) ? "water" : "ground" };
  return null;
}

function dropBucket() {
  if (bucketsLeft <= 0 || f.phase === "ramp" || f.phase === "stop") return;
  bucketsLeft--;
  buckets.push({ x: f.x, y: f.y - 0.5, vx: f.vx * 0.85, vy: f.vy * 0.85 - 2, rot: 0 });
  sfx.drop();
}

function updateFly(dt: number) {
  // dt reale; il mondo gira TIME_SCALE volte più veloce
  const slow = hitstop > 0 ? 0.25 : 1;
  hitstop = Math.max(0, hitstop - dt);
  const gdt = dt * TIME_SCALE * slow;
  const up = keys.has("arrowup") || keys.has("w") || touch.up;
  const down = keys.has("arrowdown") || keys.has("s") || touch.down;
  const boost = keys.has(" ") || keys.has("shift") || touch.boost;
  if (dropQueued) {
    dropQueued = false;
    dropBucket();
  }

  // vapore degli igloo e spruzzo delle balene: spingono su
  let lift = 0;
  for (const h of igloosNear(f.x)) {
    if (!h.steam) continue;
    const c = ventTop(h);
    const dy = f.y - c.y;
    if (Math.abs(f.x - c.x) < 3.5 && dy > 0 && dy < 50) lift = Math.max(lift, 26 * (1 - dy / 50));
  }
  for (const wx of WHALES) {
    const dy = f.y - ground(wx);
    if (Math.abs(f.x - (wx + 4)) < 4 && dy > 0 && dy < 44) lift = Math.max(lift, 34 * (1 - dy / 44));
  }
  if (lift > 0 && Math.random() < 0.3) emit(f.x, f.y - 0.5, 1, { color: "#eef6ff", speed: 2, vy: 4, size: 6, max: 0.5, kind: "puff" });

  const wasPhase = f.phase;
  const wasBoost = f.boosting;
  const hadFuel = f.fuel > 0;
  step(f, save.lv, ramp, { pitch: (up ? 1 : 0) - (down ? 1 : 0), boost }, gdt, lift, seals);
  if (f.boosting && !wasBoost) {
    sfx.ignite();
    shake = Math.max(shake, 0.25);
  }
  if (hadFuel && f.fuel <= 0 && BOOST_FUEL[save.lv.razzi] > 0) {
    sfx.fizzle();
    pop(f.x, f.y + 2, "razzi finiti", "#f4f9fc", 14);
  }
  if (wasPhase === "ramp" && f.phase === "air") {
    sfx.launch();
    shake = 0.3;
    emit(f.x, f.y, 18, { color: DUST, speed: 6, dir: Math.PI * 0.75, spread: 1.2, size: 4, max: 0.7, grav: -4, kind: "puff" });
  }
  const sc = befScale() / cam.k; // il personaggio è disegnato più grande del vero
  const v = Math.hypot(f.vx, f.vy);
  // scie
  if (f.boosting) {
    // ugello del razzo: dietro la schiena
    const tx = f.x - (Math.cos(f.th) * 1.2 + Math.sin(f.th) * 0.3) * sc;
    const ty = f.y - (Math.sin(f.th) * 1.2 - Math.cos(f.th) * 0.3) * sc;
    const back = f.th + Math.PI;
    emit(tx, ty, 3, { color: Math.random() < 0.5 ? "#fff3b0" : "#7fd8ff", speed: 14, dir: back, spread: 0.7, vx: f.vx * 0.6, vy: f.vy * 0.6, size: 3, max: 0.35, kind: "spark" });
    emit(tx, ty, 1, { color: "#ffffff", speed: 6, dir: back, spread: 1.6, vx: f.vx * 0.5, vy: f.vy * 0.5, size: 4, max: 0.6, kind: "puff" });
    if (Math.random() < 0.25) sfx.crackle();
  } else if (f.phase === "air" && v > 25 && Math.random() < 0.5) {
    emit(f.x - Math.cos(f.th) * 2 * sc, f.y - Math.sin(f.th) * 2 * sc, 1, { color: "#ffffff", speed: 0.5, size: 2, max: 0.5, kind: "dot" });
  }
  if (f.phase === "ground" && Math.abs(f.vx) > 2) emit(f.x, f.y, 2, { color: isWater(f.x) ? SPLASH : DUST, speed: Math.min(10, v * 0.3), dir: Math.PI * 0.7, spread: 0.8, size: 4, max: 0.5, grav: 8, kind: "puff" });

  // impatti
  if (f.impactKind === "crash") {
    sfx.crash();
    shake = 0.7;
    flash = 0.25;
    flashColor = "#fff";
    dizzy = 2.5;
    emit(f.x, f.y, 40, { color: DUST, speed: 12, dir: Math.PI / 2, spread: 2.4, size: 6, max: 1, grav: 12, kind: "puff" });
    pop(f.x, f.y + 3, "PANCIATA!", "#ff8a7a", 24);
  } else if (f.impactKind === "bounce") {
    sfx.bounce(f.lastImpact);
    shake = Math.max(shake, Math.min(0.5, f.lastImpact / 40));
    emit(f.x, f.y, 18, { color: DUST, speed: 8, dir: Math.PI / 2, spread: 2, size: 5, max: 0.8, grav: 12, kind: "puff" });
  } else if (f.impactKind === "slide") {
    sfx.bounce(4);
    emit(f.x, f.y, 10, { color: DUST, speed: 5, dir: Math.PI / 2, spread: 2, size: 4, max: 0.6, grav: 10, kind: "puff" });
  } else if (f.impactKind === "seal") {
    stats.seals++;
    sfx.seal();
    shake = Math.max(shake, 0.3);
    hitstop = 0.06;
    emit(f.x, f.y - 0.5, 14, { color: DUST, speed: 7, dir: Math.PI / 2, spread: 2, size: 4, max: 0.6, grav: 10, kind: "puff" });
    pop(f.x, f.y + 2.5, `BOING! +${fishTxt(PAY.seal * (1 + BONUS[save.lv.sasso]))}`, "#bfe8ff", 20);
  } else if (f.impactKind === "skip") {
    sfx.skip();
    shake = Math.max(shake, 0.2);
    emit(f.x, f.y, 18, { color: SPLASH, speed: 8, dir: Math.PI / 2, spread: 1.6, size: 4, max: 0.7, grav: 14, kind: "puff" });
    pop(f.x, f.y + 2.5, "RIMBALZO!", "#bfe8ff", 18);
  } else if (f.impactKind === "splash") {
    sfx.splash();
    shake = Math.max(shake, 0.35);
    emit(f.x, f.y, 36, { color: SPLASH, speed: 12, dir: Math.PI / 2, spread: 1.2, size: 5, max: 1, grav: 14, kind: "puff" });
    pop(f.x, f.y + 3, "SPLASH!", "#bfe8ff", 22);
  }
  setFlight(f.phase === "ramp" ? f.vs : v, f.boosting, f.phase === "ground" ? v : f.phase === "ramp" ? f.vs * 0.6 : 0);

  // oggetti
  const mag = MAGNET[save.lv.sasso];
  const bodyR = 1.2 * Math.min(2.2, sc);
  for (const it of items) {
    if (it.taken) continue;
    if (it.kind === "skua") it.x += it.vx * gdt;
    const dx = f.x - it.x;
    const dy = f.y + 0.4 - it.y;
    if (Math.abs(dx) > 30) continue;
    const d = Math.hypot(dx, dy);
    if (it.kind === "fish" && mag && d < mag + bodyR && f.phase !== "ramp") {
      it.x += (dx / d) * Math.min(d, 40 * gdt);
      it.y += (dy / d) * Math.min(d, 40 * gdt);
    }
    const r = it.kind === "fish" ? bodyR + 0.6 : it.kind === "star" ? bodyR + 1 : bodyR + 0.7;
    if (d < r) {
      it.taken = true;
      if (it.kind === "fish") {
        stats.fish++;
        sfx.coin(stats.fish);
        emit(it.x, it.y, 6, { color: "#bfe0f2", speed: 4, size: 2.5, max: 0.4, kind: "spark" });
        pop(it.x, it.y + 1, `+${PAY.fish}`, "#bfe8ff", 14);
      } else if (it.kind === "star") {
        stats.stars++;
        sfx.star();
        const maxF = BOOST_FUEL[save.lv.razzi];
        if (maxF > 0) {
          f.fuel = Math.min(maxF, f.fuel + maxF * 0.5);
          pop(it.x, it.y + 2, "STELLA POLARE! razzi +50%", "#fff1a0", 18);
        } else {
          const s = 1 + 8 / Math.max(8, v);
          f.vx *= s;
          f.vy *= s;
          pop(it.x, it.y + 2, "STELLA POLARE! sprint", "#fff1a0", 18);
        }
        emit(it.x, it.y, 20, { color: "#fff1a0", speed: 8, size: 3, max: 0.7, kind: "star" });
        flash = 0.12;
        flashColor = "#fff1a0";
      } else {
        stats.skuas++;
        sfx.skua();
        f.vx *= 0.72;
        f.vy = f.vy * 0.72 - 2;
        f.th -= 0.3;
        shake = 0.45;
        hitstop = 0.12;
        emit(it.x, it.y, 14, { color: "#6b4f3a", speed: 7, size: 4, max: 1.4, grav: 2, kind: "feather" });
        pop(it.x, it.y + 2, "SKRAA!", "#f4f9fc", 22);
      }
    }
  }

  // secchielli di krill in volo
  for (let i = buckets.length - 1; i >= 0; i--) {
    const s = buckets[i];
    const x0 = s.x;
    const y0 = s.y;
    s.vy -= G * gdt;
    s.vx *= 1 - 0.08 * gdt;
    s.x += s.vx * gdt;
    s.y += s.vy * gdt;
    s.rot += gdt * 6;
    const hit = bucketHit(x0, y0, s.x, s.y);
    if (!hit) continue;
    buckets.splice(i, 1);
    if (hit.kind === "nest") {
      stats.nest++;
      hit.h!.served = 2;
      const c = nestTop(hit.h!);
      sfx.nest();
      hitstop = 0.15;
      shake = Math.max(shake, 0.2);
      emit(c.x, c.y, 30, { color: "#ffd166", speed: 10, dir: Math.PI / 2, spread: 1.4, size: 3, max: 1, grav: 6, kind: "star" });
      emit(c.x, c.y + 1, 12, { color: "#ff7b6b", speed: 5, dir: Math.PI / 2, spread: 1.2, size: 2, max: 0.8, grav: 8, kind: "dot" });
      pop(c.x, c.y + 3, `NEL NIDO! +${fishTxt(PAY.nest * (1 + BONUS[save.lv.sasso]))}`, "#ffd166", 22);
    } else if (hit.kind === "igloo") {
      stats.igloo++;
      if (!hit.h!.served) hit.h!.served = 1;
      sfx.roof();
      emit(s.x, s.y, 10, { color: DUST, speed: 5, dir: Math.PI / 2, spread: 2, size: 4, max: 0.6, grav: 8, kind: "puff" });
      pop(s.x, s.y + 2, `sull'igloo +${fishTxt(PAY.igloo * (1 + BONUS[save.lv.sasso]))}`, "#f4f9fc", 15);
    } else {
      sfx.miss();
      emit(s.x, s.y, 8, { color: hit.kind === "water" ? SPLASH : DUST, speed: 4, dir: Math.PI / 2, spread: 2, size: 4, max: 0.5, grav: 8, kind: "puff" });
      pop(s.x, s.y + 2, hit.kind === "water" ? "in mare" : "nella neve", "#c9d8e8", 13);
    }
  }

  // tappe
  for (const m of MILESTONES) {
    if (f.x >= m.x && !stats.marks.includes(m) && f.maxX - f.x < 1 && m.x > (stats.marks.at(-1)?.x ?? -1)) {
      stats.marks.push(m);
      if (m.x === GOAL) {
        if (!save.won) {
          winNow = true;
          sfx.win();
          showBanner("L'AURORA!", "Pino ce l'ha fatta!", "#7dffb5");
          for (let i = 0; i < 6; i++) setTimeout(() => sparkle(), i * 350);
        } else showBanner("L'AURORA", "di nuovo!", "#7dffb5");
      } else {
        const first = !save.passed.includes(m.x);
        sfx.milestone();
        showBanner(m.name.toUpperCase(), first ? `prima volta: +${fishTxt(m.bonus)}` : `${fmtNum(m.x)} m`, first ? "#ffd166" : "#f4f9fc");
      }
    }
  }

  dizzy = Math.max(0, dizzy - dt);
  if (f.phase === "stop") {
    endT += dt;
    quietFlight();
    if (endT > 1.1) endRun(false);
  }
}

// scintille dell'aurora: esplosioni di luce verde, azzurra e viola
function sparkle() {
  const x = (state === "win" ? GOAL : f.x) + (Math.random() - 0.3) * 50;
  const y = ground(x) + 30 + Math.random() * 35;
  const col = ["#7dffb5", "#7ad0ff", "#c89bff", "#fff1a0", "#9bffe8"][Math.floor(Math.random() * 5)];
  emit(x, y, 50, { color: col, speed: 18, size: 4, max: 1.8, grav: 2, kind: "spark" });
  emit(x, y, 12, { color: "#ffffff", speed: 8, size: 3, max: 1.4, grav: 1, kind: "star" });
  sfx.sparkle();
}

// ---------- fine volo ----------
let shownAt = 0;
function endRun(quit: boolean) {
  if (state !== "fly" && state !== "ready") return;
  quietFlight();
  const air = f.air / TIME_SCALE;
  const kmh = Math.round(f.maxV * 3.6 * TIME_SCALE);
  const dist = Math.max(0, Math.round(f.maxX));
  const alt = Math.round(f.maxAlt);
  const bonus = BONUS[save.lv.sasso];
  const newMarks = stats.marks.filter((m) => !save.passed.includes(m.x) && m.bonus > 0);
  const rows: { k: string; v: string; pt: number; rec?: boolean }[] = [
    { k: "Distanza", v: `${fmtNum(dist)} m`, pt: dist * PAY.perMeter, rec: dist > save.best },
    { k: "Quota massima", v: `${alt} m`, pt: alt * PAY.perAltitude, rec: alt > save.bestAlt },
    { k: "Velocità massima", v: `${kmh} km/h`, pt: kmh * PAY.perKmh, rec: kmh > save.bestKmh },
    { k: "Tempo in volo", v: `${air.toFixed(1).replace(".", ",")} s`, pt: air * PAY.perSecond },
  ];
  if (stats.fish) rows.push({ k: "Pesciolini al volo", v: `× ${stats.fish}`, pt: stats.fish * PAY.fish });
  if (stats.seals) rows.push({ k: "Rimbalzi sulle foche", v: `× ${stats.seals}`, pt: stats.seals * PAY.seal });
  if (stats.nest || stats.igloo)
    rows.push({ k: "Krill consegnato", v: `${stats.nest} nel nido, ${stats.igloo} sull'igloo`, pt: stats.nest * PAY.nest + stats.igloo * PAY.igloo });
  let sub = rows.reduce((a, r) => a + r.pt, 0);
  if (bonus) {
    rows.push({ k: "Portafortuna", v: `+${Math.round(bonus * 100)}%`, pt: sub * bonus });
    sub *= 1 + bonus;
  }
  for (const m of newMarks) {
    rows.push({ k: `Tappa: ${m.name}`, v: "prima volta", pt: m.bonus });
    sub += m.bonus;
  }
  if (quit) sub = Math.round(sub * 0.5);
  const total = Math.round(sub);
  save.money += total;
  save.best = Math.max(save.best, dist);
  save.bestAlt = Math.max(save.bestAlt, alt);
  save.bestKmh = Math.max(save.bestKmh, kmh);
  for (const m of stats.marks) if (!save.passed.includes(m.x)) save.passed.push(m.x);
  save.nests += stats.nest;
  save.playTime += f.t / TIME_SCALE + 10;
  const day = save.run;
  save.run++;
  if (winNow) {
    save.won = true;
    save.wonRun = day;
  }
  persist();
  ui.reset.hidden = false;

  // pannello
  const record = dist > 0 && rows[0].rec;
  ui.res.innerHTML =
    `<h2>${quit ? "Volo interrotto" : record ? "Nuovo record!" : pick(OVER_LINES)}</h2><div class="res-day">${dayLabel(day)}${quit ? " · metà pesci" : ""}</div>` +
    rows.map((r) => `<div class="row${r.rec ? " rec" : ""}"><span>${r.k}<br><small>${r.v}${r.rec ? " · record!" : ""}</small></span><b>${fish(r.pt)}</b></div>`).join("") +
    `<div class="row tot"><span>Totale</span><b id="tot">${fish(0)}</b></div>`;
  const els = Array.from(ui.res.querySelectorAll(".row"));
  els.forEach((el, i) =>
    setTimeout(() => {
      el.classList.add("on");
      if (i < els.length - 1) sfx.tick(i * 2);
    }, 180 + i * 160),
  );
  const totEl = () => document.getElementById("tot");
  const t0 = 180 + els.length * 160;
  const steps = 18;
  for (let i = 1; i <= steps; i++)
    setTimeout(() => {
      const e = totEl();
      if (e) e.textContent = fish((total * i) / steps);
      if (i === steps) {
        sfx.total();
        if (record) setTimeout(() => sfx.record(), 250);
      }
    }, t0 + i * 35);
  ui.rank.textContent = " ";
  renderBoard($("board-res"), lastBoard);
  shownAt = performance.now();
  music("shop");
  if (winNow) {
    showWin(day);
  } else show("results");
  if (dist > 0) {
    void submit(dist, alt, stats.nest).then((rank) => {
      if (rank) ui.rank.textContent = `Sei ${rank}° in classifica`;
      return board(5);
    }).then((b) => {
      lastBoard = b;
      renderBoard($("board-res"), b);
    });
  }
}
let lastBoard: Board | null = null;
const OVER_LINES = ["Atterrato!", "Che planata!", "Quasi volavo!", "Brrr, si riprova", "Pancia ghiacciata", "Ancora un po'!", "Le pinne funzionano!"];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function showWin(day: number) {
  const left = DEADLINE - day;
  $("win-text").textContent =
    left > 0
      ? `Arrivato il ${dateOf(day)}, ${left} giorni prima della notte dell'aurora. Pino aspetta in cima con tutta la colonia, e quando il cielo si accende allunga una pinna e lo tocca.`
      : left === 0
        ? `Arrivato proprio la notte dell'aurora. Pino sale in cima di corsa e tocca il cielo che si accende.`
        : `Arrivato il ${dateOf(day)}. L'aurora è tornata apposta per lui: Pino allunga una pinna e la tocca.`;
  const min = Math.max(1, Math.round(save.playTime / 60));
  // Pino in cima alla montagna, sotto l'aurora
  f.x = GOAL + 50;
  f.y = ground(GOAL) + 60;
  f.vx = f.vy = 0;
  f.th = 0.2;
  f.boosting = false;
  $("win-stats").textContent = `${day} voli · circa ${min} minuti · ${save.nests} secchielli nei nidi`;
  show("win");
}
function afterWin() {
  if (performance.now() - shownAt < 600) return;
  show("results");
}
$("win-go").addEventListener("click", afterWin);

// ---------- update ----------
function update(dt: number) {
  clock += dt;
  if (!paused) {
    if (state === "fly") updateFly(dt);
    if (state === "win" && Math.random() < dt * 1.6) sparkle();
    updateFx(dt);
  }
  updateCam(dt);
}

function updateFx(dt: number) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life -= dt;
    if (p.life <= 0) {
      parts.splice(i, 1);
      continue;
    }
    p.vy -= p.grav * dt;
    const drag = p.kind === "puff" ? 2.5 : p.kind === "feather" ? 3 : 0.8;
    p.vx *= 1 - Math.min(1, drag * dt);
    p.vy *= 1 - Math.min(1, drag * dt);
    if (p.kind === "feather") p.vx += Math.sin(clock * 8 + i) * 6 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (let i = pops.length - 1; i >= 0; i--) {
    pops[i].life -= dt;
    pops[i].y += dt * 3;
    if (pops[i].life <= 0) pops.splice(i, 1);
  }
  banner.life = Math.max(0, banner.life - dt);
  shake = Math.max(0, shake - dt * 1.6);
  flash = Math.max(0, flash - dt);
}

function updateCam(dt: number) {
  lastCam = { x: cam.x, y: cam.y };
  if (state === "title") {
    cam.k = Math.min(W, H) / 40;
    cam.x = 120 + clock * 14;
    cam.y = ground(cam.x) + H / cam.k * 0.3;
    return;
  }
  if (state === "ready" || state === "shop") {
    const span = -ramp.topX + 30;
    const tk = Math.min((W * 0.8) / span, (H * 0.55) / (ramp.topY + 12));
    cam.k = lerp(cam.k, tk, Math.min(1, dt * 4));
    cam.x = lerp(cam.x, ramp.topX / 2 + 6, Math.min(1, dt * 4));
    cam.y = lerp(cam.y, ramp.topY / 2 + 2, Math.min(1, dt * 4));
    return;
  }
  if (state === "win") {
    const tk = Math.min(W, H) / 100;
    cam.k = lerp(cam.k, tk, Math.min(1, dt * 2));
    cam.x = lerp(cam.x, GOAL + 12, Math.min(1, dt * 3));
    cam.y = lerp(cam.y, ground(GOAL) + (H / cam.k) * 0.38, Math.min(1, dt * 3));
    return;
  }
  const v = f.phase === "ramp" ? f.vs : Math.hypot(f.vx, f.vy);
  const alt = Math.max(0, f.y - ground(f.x));
  // inquadra sempre anche il terreno (fino a una certa quota): si vedono case e monumenti
  const vh = Math.min(560, Math.max(24 + v * 0.6, alt * 1.7 + 18));
  const tk = Math.min(W * 0.85, H) / vh;
  cam.k = lerp(cam.k, tk, Math.min(1, dt * 2));
  const viewW = W / cam.k;
  const viewH = H / cam.k;
  const tx = f.x + Math.max(-viewW * 0.1, Math.min(viewW * 0.22, f.vx * 0.35));
  const gy = ground(tx);
  const ty = f.y - gy < viewH * 0.75 ? Math.max(gy + viewH * 0.36, f.y - viewH * 0.2) : f.y - viewH * 0.3;
  cam.x = lerp(cam.x, tx, Math.min(1, dt * 8));
  cam.y = lerp(cam.y, ty, Math.min(1, dt * 5));
}

// ---------- draw ----------
function draw() {
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sh = shake > 0 ? Math.min(10, shake * 18) : 0;
  const view: View = { g, W, H, k: cam.k, cx: cam.x + (Math.random() - 0.5) * (sh / cam.k), cy: cam.y + (Math.random() - 0.5) * (sh / cam.k), t: clock };
  const win = state === "win";
  drawSky(view, state === "fly" ? f.y - ground(f.x) : 0, win);
  drawFar(view, win);
  drawHills(view);
  drawGround(view);
  drawSpires(view, spires);
  drawWhales(view);
  drawLandmarks(view, save.best);
  drawIgloos(view, igloos);
  drawSeals(view, seals, state === "fly" ? f.sealsHit : []);
  drawRecordFlag(view, save.best);
  drawNight(view, win);
  if (state !== "title") {
    drawRamp(view, ramp, save.lv.rampa);
    drawItems(view, items);
    drawBuckets(view);
    if (state === "fly" && f.phase === "air" && bucketsLeft > 0) drawAim(view);
    drawParts(view);
    drawPlayer(view);
  } else {
    drawParts(view);
    drawTitleRider();
  }
  drawSnow(view);
  if (state === "fly" || state === "ready") drawHud(view);
  if (flash > 0) {
    g.globalAlpha = Math.min(0.5, flash * 2);
    g.fillStyle = flashColor;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
  }
}

function drawPlayer(v: View) {
  const s = befScale();
  let x = f.x;
  let y = f.y;
  let th = f.th;
  if (f.phase === "ramp" || f.phase === "ground" || f.phase === "stop") {
    // seduto sullo slittino, sollevato del giusto
    y += (RIDER_LIFT * s) / v.k;
  }
  if (state === "ready") {
    const p = rampAt(ramp, 0);
    x = p.x;
    y = p.y + (RIDER_LIFT * s) / v.k;
    th = p.ang * 0.6;
  }
  g.save();
  g.translate(sx(v, x), sy(v, y));
  g.rotate(-th);
  g.scale(s / RIDER_UNIT, s / RIDER_UNIT);
  const speed = f.phase === "ramp" ? f.vs : Math.hypot(f.vx, f.vy);
  drawRider(g, {
    t: clock,
    wind: Math.min(1, speed / 40),
    boost: f.boosting,
    buckets: bucketsLeft,
    wing: save.lv.ali,
    rocket: save.lv.razzi,
    flying: f.phase === "air",
    blink: Math.sin(clock * 1.3) > 0.985,
    dizzy: dizzy > 0,
  });
  g.restore();
  if (dizzy > 0) {
    for (let i = 0; i < 3; i++) {
      const a = clock * 5 + (i * Math.PI * 2) / 3;
      star(g, sx(v, x) + Math.cos(a) * s * 0.6, sy(v, y) - s * 1.6 + Math.sin(a) * s * 0.2, s * 0.12, "#ffd166");
    }
  }
  if (f.phase === "air" && f.stall && Math.floor(clock * 4) % 2 === 0) label(g, "STALLO!", sx(v, x), sy(v, y) - s * 2, 16, "#ff8a7a");
}

function drawTitleRider() {
  const s = Math.min(W, H) / 8.5;
  const x = W * 0.5 + Math.sin(clock * 0.7) * W * 0.06;
  const y = H * 0.6 + Math.sin(clock * 1.4) * s * 0.15;
  if (Math.random() < 0.6) {
    const wx = cam.x + (x - W / 2) / cam.k - (2.3 * s) / cam.k;
    const wy = cam.y - (y - H / 2) / cam.k;
    emit(wx, wy, 1, { color: Math.random() < 0.5 ? "#9bffe8" : "#ffffff", speed: 1, vx: -6, size: 2.5, max: 1.2, kind: "star" });
  }
  g.save();
  g.translate(x, y);
  g.rotate(-0.12 + Math.sin(clock * 1.4) * 0.05);
  g.scale(s / RIDER_UNIT, s / RIDER_UNIT);
  drawRider(g, { t: clock, wind: 0.7, boost: false, buckets: 2, wing: titleWing(), rocket: 2, flying: true, blink: Math.sin(clock * 1.3) > 0.985 });
  g.restore();
}

// il titolo mostra ogni tanto un'ala diversa: Pino prova tutto
// (?wing=N la blocca: serve per la copertina)
const forcedWing = parseInt(new URLSearchParams(location.search).get("wing") ?? "", 10);
const titleWing = () => (forcedWing >= 0 && forcedWing <= 5 ? forcedWing : Math.floor(clock / 3) % 6);

function drawBuckets(v: View) {
  // secchielli di krill che girano in aria
  for (const s of buckets) {
    const r = Math.max(8, v.k * 0.55);
    g.save();
    g.translate(sx(v, s.x), sy(v, s.y));
    g.rotate(s.rot);
    g.strokeStyle = "#0d1b2a";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-r, -r);
    g.lineTo(r, -r);
    g.lineTo(r * 0.75, r);
    g.lineTo(-r * 0.75, r);
    g.closePath();
    g.fillStyle = "#5bc0eb";
    g.fill();
    g.stroke();
    g.fillStyle = "#ff7b6b";
    g.fillRect(-r * 0.9, -r * 1.35, r * 1.8, r * 0.5);
    g.restore();
  }
}

// traiettoria prevista del prossimo secchiello
function drawAim(v: View) {
  let x = f.x;
  let y = f.y - 0.5;
  let vx = f.vx * 0.85;
  let vy = f.vy * 0.85 - 2;
  const dt = 0.05;
  let hit: ReturnType<typeof bucketHit> = null;
  g.fillStyle = "rgba(255,255,255,0.6)";
  for (let i = 0; i < 160 && !hit; i++) {
    const x0 = x;
    const y0 = y;
    vy -= G * dt;
    vx *= 1 - 0.08 * dt;
    x += vx * dt;
    y += vy * dt;
    hit = bucketHit(x0, y0, x, y);
    if (i % 2 === 0) {
      g.beginPath();
      g.arc(sx(v, x), sy(v, y), 2, 0, Math.PI * 2);
      g.fill();
    }
  }
  if (!hit) return;
  const col = hit.kind === "nest" ? "#7dffb5" : hit.kind === "igloo" ? "#ffd166" : "rgba(255,255,255,0.5)";
  const X = sx(v, hit.kind === "nest" ? nestTop(hit.h!).x : x);
  const Y = sy(v, hit.kind === "nest" ? nestTop(hit.h!).y : y);
  g.strokeStyle = col;
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(X, Y, 8 + Math.sin(clock * 10) * 2, 0, Math.PI * 2);
  g.stroke();
  if (hit.kind === "nest") label(g, "ORA!", X, Y - 14, 14, "#7dffb5");
}

function drawParts(v: View) {
  for (const p of parts) {
    const a = Math.min(1, p.life / p.max);
    const X = sx(v, p.x);
    const Y = sy(v, p.y);
    g.globalAlpha = p.kind === "puff" ? a * 0.8 : a;
    g.fillStyle = p.color;
    if (p.kind === "puff") {
      g.beginPath();
      g.arc(X, Y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
      g.fill();
    } else if (p.kind === "spark") {
      g.strokeStyle = p.color;
      g.lineWidth = p.size * 0.7;
      g.beginPath();
      g.moveTo(X, Y);
      g.lineTo(X - p.vx * v.k * 0.02, Y + p.vy * v.k * 0.02);
      g.stroke();
    } else if (p.kind === "star") star(g, X, Y, p.size * 1.4, p.color);
    else if (p.kind === "feather") {
      g.save();
      g.translate(X, Y);
      g.rotate(Math.sin(clock * 6 + p.x) * 0.8);
      g.beginPath();
      g.ellipse(0, 0, p.size * 1.4, p.size * 0.45, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    } else g.fillRect(X - p.size / 2, Y - p.size / 2, p.size, p.size);
  }
  g.globalAlpha = 1;
  for (const p of pops) {
    g.globalAlpha = Math.min(1, p.life * 2);
    const s = p.size * (1 + Math.max(0, p.life - 1.2) * 2);
    label(g, p.text, sx(v, p.x), sy(v, p.y), s, p.color);
  }
  g.globalAlpha = 1;
}

function drawSnow(v: View) {
  const dx = (cam.x - lastCam.x) * cam.k;
  const dy = (cam.y - lastCam.y) * cam.k;
  const fast = Math.hypot(dx, dy);
  // fiocchi di neve nel vento
  g.strokeStyle = "rgba(255,255,255,0.45)";
  g.fillStyle = "rgba(255,255,255,0.5)";
  for (const fl of flakes) {
    fl.x -= (dx * fl.z) / W;
    fl.y += (dy * fl.z) / H + 0.0009 * fl.z;
    fl.x += Math.sin(clock + fl.w) * 0.0003;
    fl.x = ((fl.x % 1) + 1) % 1;
    fl.y = ((fl.y % 1) + 1) % 1;
    const X = fl.x * W;
    const Y = fl.y * H;
    const r = fl.z * 1.4;
    if (fast > 6) {
      g.lineWidth = r;
      g.beginPath();
      g.moveTo(X, Y);
      g.lineTo(X + dx * fl.z * 1.5, Y - dy * fl.z * 1.5);
      g.stroke();
    } else {
      g.beginPath();
      g.arc(X, Y, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  // linee di velocità
  const sp = Math.hypot(f.vx, f.vy);
  if (state === "fly" && sp > 45) {
    const a = Math.min(0.35, (sp - 45) / 120);
    g.strokeStyle = `rgba(255,255,255,${a})`;
    g.lineWidth = 2;
    const ang = Math.atan2(-f.vy, f.vx);
    for (let i = 0; i < 14; i++) {
      const r = (Math.sin(i * 91.7 + Math.floor(clock * 20) * 13.1) + 1) / 2;
      const y = (i / 14) * H + r * 30;
      const x = ((r * 997 + clock * 2000) % (W + 400)) - 200;
      g.beginPath();
      g.moveTo(W - x, y);
      g.lineTo(W - x - Math.cos(ang) * 120, y - Math.sin(ang) * 120);
      g.stroke();
    }
  }
  void v;
}

function drawHud(v: View) {
  const small = W < 600;
  const pad = small ? 12 : 18;
  const dist = Math.max(0, f.x);
  const big = small ? 30 : 40;
  label(g, `${fmtNum(dist)} m`, pad, pad + big, big, "#f4f9fc", "left");
  const v2 = f.phase === "ramp" ? f.vs : Math.hypot(f.vx, f.vy);
  const alt = Math.max(0, f.y - ground(f.x));
  label(g, `quota ${Math.round(alt)} m · ${Math.round(v2 * 3.6 * TIME_SCALE)} km/h`, pad, pad + big + 22, small ? 14 : 16, "#bfe8ff", "left");

  // percorso fino alla Montagna dell'Aurora
  const top = Math.max(GOAL, save.best);
  const bw = small ? W - pad * 2 : Math.min(460, W - 520);
  const bx = small ? pad : (W - bw) / 2;
  const by = small ? pad + big + 44 : pad + 12;
  g.fillStyle = "rgba(13,27,42,0.6)";
  g.beginPath();
  g.roundRect(bx - 4, by - 4, bw + 8, 16, 8);
  g.fill();
  g.fillStyle = "#cfe3f0";
  g.fillRect(bx, by + 2, bw, 4);
  for (const m of MILESTONES) {
    const mx = bx + (m.x / top) * bw;
    g.fillStyle = save.passed.includes(m.x) || dist >= m.x ? "#7dffb5" : "#f4f9fc";
    g.fillRect(mx - 1, by - 1, 2, 10);
  }
  const bestX = bx + (save.best / top) * bw;
  g.fillStyle = "#ffd166";
  g.beginPath();
  g.moveTo(bestX, by + 10);
  g.lineTo(bestX - 4, by + 16);
  g.lineTo(bestX + 4, by + 16);
  g.fill();
  const px = bx + Math.min(1, dist / top) * bw;
  g.fillStyle = "#ff9f1c";
  g.strokeStyle = "#0d1b2a";
  g.lineWidth = 2;
  g.beginPath();
  g.arc(px, by + 4, 6, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  if (!small) label(g, "Aurora", bx + bw, by + 30, 12, "#7dffb5", "right");
  const goal = dailyGoal(save.best);
  if (goal && state === "fly") {
    const gx = bx + (goal.x / top) * bw;
    g.strokeStyle = "#ffd166";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(gx, by + 4, 5 + Math.sin(clock * 6), 0, Math.PI * 2);
    g.stroke();
  }

  // razzi e secchielli (sotto i pulsanti in alto a destra)
  const rx = W - pad;
  let ry = small ? by + 26 : pad + 70;
  const maxF = BOOST_FUEL[save.lv.razzi];
  if (maxF > 0) {
    const w = small ? 90 : 130;
    label(g, "RAZZI", rx - w - 8, ry + 10, 13, "#f4f9fc", "right");
    g.fillStyle = "rgba(13,27,42,0.7)";
    g.beginPath();
    g.roundRect(rx - w, ry, w, 12, 6);
    g.fill();
    const fr = f.fuel / maxF;
    g.fillStyle = f.boosting ? "#fff3b0" : fr > 0.25 ? "#5bc0eb" : "#e94f37";
    g.beginPath();
    g.roundRect(rx - w + 2, ry + 2, Math.max(0, (w - 4) * fr), 8, 4);
    g.fill();
    ry += 26;
  }
  const nS = BUCKETS[save.lv.krill];
  // un secchiello per ogni lancio rimasto
  for (let i = 0; i < nS; i++) {
    const x = rx - 9 - i * 18;
    g.globalAlpha = i < bucketsLeft ? 1 : 0.25;
    g.strokeStyle = "#0d1b2a";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x - 7, ry + 3);
    g.lineTo(x + 7, ry + 3);
    g.lineTo(x + 5, ry + 17);
    g.lineTo(x - 5, ry + 17);
    g.closePath();
    g.fillStyle = "#5bc0eb";
    g.fill();
    g.stroke();
    g.fillStyle = "#ff7b6b";
    g.fillRect(x - 6, ry, 12, 3.5);
    g.strokeRect(x - 6, ry, 12, 3.5);
  }
  g.globalAlpha = 1;

  if (state === "ready") {
    const pulse = 1 + Math.sin(clock * 6) * 0.05;
    label(g, isTouch ? "Tocca per partire!" : "Spazio per partire!", W / 2, H * 0.3, 30 * pulse, "#f4f9fc");
    label(
      g,
      isTouch ? "▲▼ inclinati · RAZZO spinta · KRILL ai pulcini" : "▲▼ inclinati · Spazio razzi · X lancia il krill",
      W / 2,
      H * 0.3 + 32,
      small ? 13 : 17,
      "#bfe8ff",
    );
    label(g, dayLabel(save.run), W / 2, H * 0.3 - 44, 20, "#ffd166");
    const goal = dailyGoal(save.best);
    if (goal) label(g, `Obiettivo: ${goal.name} · ${fmtNum(goal.x)} m`, W / 2, H * 0.3 + 60, small ? 14 : 18, "#ffd166");
  }
  if (banner.life > 0) {
    const t = banner.life;
    const s = t > 2.1 ? 1 + (t - 2.1) * 2 : 1;
    g.globalAlpha = Math.min(1, t * 2);
    // il banner non copre il pinguino: se è in alto va più giù
    const py = sy(v, f.y);
    const BY = py < H * 0.42 ? Math.max(H * 0.5, py + H * 0.22) : H * 0.19;
    label(g, banner.text, W / 2, BY, (small ? 28 : 40) * s, banner.color);
    if (banner.sub) label(g, banner.sub, W / 2, BY + (small ? 26 : 34), small ? 15 : 19, "#f4f9fc");
    g.globalAlpha = 1;
  }
  void v;
}

// ---------- loop ----------
let last = performance.now();
let acc = 0;
const STEP = 1 / 120;
function frame(t: number) {
  acc += Math.min(0.1, (t - last) / 1000);
  last = t;
  while (acc >= STEP) {
    update(STEP);
    acc -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}

show("title");
music("title");
if (location.hostname === "localhost")
  Object.assign(window, {
    __game: () => ({ state, f, save, cam, bucketsLeft, stats, keys: [...keys], paused }),
    __money: (n: number) => {
      save.money += n;
      persist();
      if (state === "shop") renderShop();
    },
  });
requestAnimationFrame(frame);
