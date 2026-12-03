import { initAudio, isMuted, music, quietFlight, setFlight, sfx, toggleMute } from "./audio";
import { drawRider, RIDER_LIFT, RIDER_UNIT } from "./rider";
import {
  BOOST_FUEL,
  BOOST_THRUST,
  fish,
  fuelOf,
  GOAL,
  goalId,
  GOALS,
  nextTarget,
  PAY,
  RAMP_DROP,
  RAMP_LIP,
  SHOP,
  SLED_DRAG,
  SLED_FRICTION,
  STAT_LABEL,
  STAT_UNIT,
  TARGETS,
  TIME_SCALE,
  WING_LIFT,
  WING_STYLE,
  type Levels,
  type StatKey,
  type UpKey,
} from "./config";
import { ART, loadArt } from "./art";
import { drawSpriteRider, spritesReady } from "./sprite-rider";
import { buildGags, GAG_LINES, gagSprite, gagX, gagY, hasSkyArt, type Gag } from "./sky";
import { drawFar, drawGround, drawHills, drawMarkers, drawRamp, drawRecordFlag, drawSky, drawSpires, label, star, sx, sy, type View } from "./scenery";
import { board, player, setNick, shownName, submit, type Board } from "./scores";
import { buildRamp, flightTime, newFlyer, rampAt, STALL, step, type Flyer, type Ramp } from "./sim";
import { buildSpires, ground } from "./world";

// ---------- salvataggio ----------
type Save = {
  money: number;
  lv: Levels;
  run: number; // prossimo volo (1 = primo)
  best: number;
  bestAlt: number;
  bestKmh: number;
  bestTime: number;
  goals: string[];
  won: boolean;
  wonRun: number;
  playTime: number;
  v?: number; // 2 = cose per volare a 11 voci
};
const KEY = "pinguino-volante-v3";
const fresh = (): Save => ({
  money: 0,
  lv: { rampa: 0, slitta: 0, ali: 0, razzi: 0, carburante: 0 },
  run: 1,
  best: 0,
  bestAlt: 0,
  bestKmh: 0,
  bestTime: 0,
  goals: [],
  won: false,
  wonRun: 0,
  playTime: 0,
  v: 2,
});
function load(): Save {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    if (s && typeof s.money === "number") {
      const out: Save = { ...fresh(), ...s, lv: { ...fresh().lv, ...s.lv } };
      // v11: da 6 ali a 11 cose per volare, gli oggetti vecchi tengono il loro posto
      if (!s.v) out.lv.ali = [0, 1, 3, 5, 6, 9][out.lv.ali] ?? 0;
      return out;
    }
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
  tabs: $("tabs"),
  items: $("items"),
  money: $("money"),
  date: $("date"),
  res: $("res"),
  mute: $("mute"),
};

// ---------- stato ----------
type State = "title" | "story" | "shop" | "ready" | "fly" | "results" | "win";
let state: State = "title";
let paused = false;
let clock = 0;

const spires = buildSpires();
const gags = buildGags();
const gagOrder = [...gags.filter((x) => x.kind === "nuvola"), ...gags.filter((x) => x.kind !== "nuvola")];
const met = new Set<number>(); // gag incontrate in questo volo

let ramp: Ramp = buildRamp(save.lv.rampa);
let f: Flyer = newFlyer(save.lv, ramp);
const DUST = "#f2f8fc";
let marks: number[] = []; // traguardi passati in questo volo
let endT = 0;
let winNow = false;
let dizzy = 0;
let shake = 0;
let flash = 0;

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
  else if (state === "shop") {
    if (k === " ") goFly();
    else shopKey(k);
  } else if (state === "results" && (k === " " || k === "enter")) toShop();
  else if (state === "title" && k === "enter" && !typing(e)) play();
  else if (state === "story" && (k === " " || k === "enter")) storyNext();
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
  play();
});
function play() {
  if (state !== "title") return;
  setNick(ui.nickInput.value);
  ui.nickInput.blur();
  initAudio();
  sfx.go();
  if (save.run <= 1) startStory();
  else toShop();
}
function syncTitle() {
  $("play").textContent = save.run > 1 ? `CONTINUA · GIORNO ${save.run}` : "GIOCA";
  ui.reset.hidden = save.run <= 1;
}
syncTitle();
$("howto-btn").addEventListener("click", () => {
  initAudio();
  sfx.click();
  $("howto").hidden = !$("howto").hidden;
});

// ---------- la storia: tre vignette prima del primo giorno ----------
const STORY = [
  { pose: 2, text: "Nella colonia tutti dicono la stessa cosa: «I pinguini non volano»." },
  { pose: 0, text: "Pino non ci sta. Ha un berretto a righe, degli occhialoni e un mucchietto di neve." },
  { pose: 1, text: "Ogni giorno un lancio. Ogni lancio, qualche pesce per migliorare l'attrezzatura. Fino a volare davvero." },
];
let storyI = 0;
function startStory() {
  storyI = 0;
  show("story");
  renderStory();
}
function renderStory() {
  const st = STORY[storyI];
  $("story-text").textContent = st.text;
  $("story-art").innerHTML = ART.pino?.[st.pose] ? `<img src="${ART.pino[st.pose]}" alt="Pino">` : "";
  ($("story-art") as HTMLElement).hidden = !ART.pino?.[st.pose];
  $("story-next").textContent = storyI < STORY.length - 1 ? "AVANTI" : "AL NEGOZIO";
  $("story-dots").innerHTML = STORY.map((_, i) => `<i class="${i === storyI ? "on" : ""}"></i>`).join("");
}
function storyNext() {
  if (state !== "story") return;
  sfx.click();
  if (storyI < STORY.length - 1) {
    storyI++;
    renderStory();
  } else toShop();
}
$("story-next").addEventListener("click", storyNext);
ui.reset.addEventListener("click", () => {
  if (!confirm("Ricominciare da capo? Perdi pesci, oggetti, obiettivi e record.")) return;
  save = fresh();
  persist();
  syncTitle();
  sfx.click();
});
if (isTouch) $("title-hint").textContent = "Tasti ▲▼ per ruotare Pino · RAZZO per la spinta";

// Classifica "a podio": i primi tre sui gradini (2° · 1° · 3°), sotto la lista, poi la tua riga.
// mini = schermata iniziale: podio piccolo + due righe.
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const TU = `<span class="pill">TU</span>`;
function who(r: { tag: string; name: string | null }, me: boolean) {
  return `<b class="nm${r.name ? "" : " anon"}"><i>${esc(shownName(r))}</i>${me ? TU : ""}</b>`;
}
function renderBoard(el: HTMLElement, b: Board | null, mini = false) {
  if (!b || !b.rows.length) {
    el.innerHTML = `<p class="lb-empty">${b ? "Nessuno ancora: il primo sei tu" : "Classifica offline"}</p>`;
    return;
  }
  const m = (n: number) => `${fmtNum(n)} m`;
  const pods = b.rows
    .slice(0, 3)
    .map(
      (r, i) =>
        `<div class="pod p${i + 1}${r.me ? " me" : ""}">${i === 0 ? `<div class="crown">👑</div>` : ""}<div class="who">${who(r, !!r.me)}</div><div class="pts">${m(r.score)}</div><div class="block">${r.rank}</div></div>`,
    )
    .join("");
  // lista: almeno fino al 6°, fino al 10° se c'è altezza
  const more = mini ? 2 : innerHeight >= 900 ? 7 : innerHeight >= 780 ? 5 : 3;
  const rest = b.rows.slice(3, 3 + more);
  let list = rest.map((r) => `<li class="${r.me ? "me" : ""}"><span>${r.rank}</span>${who(r, !!r.me)}<em>${m(r.score)}</em></li>`).join("");
  const shown = b.rows.slice(0, 3 + more).some((r) => r.me);
  if (b.me && b.me.rank && !shown) list += `<li class="gap">···</li><li class="me"><span>${b.me.rank}</span>${who(b.me, true)}<em>${m(b.me.score)}</em></li>`;
  let next = "";
  if (!mini && b.me && b.me.rank) {
    if (b.me.rank === 1) next = "Sei in testa!";
    else if (b.next) next = `+${m(b.next.score - b.me.score + 1)} e superi "${esc(shownName(b.next))}" (${b.next.rank}°)`;
  }
  el.innerHTML = `<div class="podium">${pods}</div>${list ? `<ol class="lb-list">${list}</ol>` : ""}${next ? `<p class="lb-next">${next}</p>` : ""}`;
}
void board(10).then((b) => {
  lastBoard = b;
  renderBoard($("board-title"), b, true);
});

const fmtNum = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

// ---------- negozio ----------
const TIPS = [
  "Le frecce ruotano Pino e lui resta inclinato dove lo lasci",
  "Picchia per prendere velocità, poi tira su: la velocità diventa quota",
  "Becco troppo in su = STALLO: la portanza sparisce e si cade",
  "Atterra radente, col becco appena in su: si scivola lontano",
  "Di becco nella neve è un tonfo: il volo finisce lì",
  "I razzi spingono dove punta il becco: puntalo in su per la quota",
  "Si guadagna con distanza, quota, velocità e durata del volo",
  "Ogni obiettivo raggiunto paga un premio, una volta sola",
];
const ICONS: Record<UpKey, string> = {
  rampa: `<svg viewBox="0 0 48 48"><path d="M4 40 L4 10 Q10 32 44 34 L44 40 Z" fill="#e6f2fa" stroke="#0d1b2a" stroke-width="3" stroke-linejoin="round"/><path d="M4 10 Q10 32 44 34" fill="none" stroke="#8fd0f0" stroke-width="3"/></svg>`,
  slitta: `<svg viewBox="0 0 48 48"><path d="M4 30 H38 Q46 30 44 20" fill="none" stroke="#0d1b2a" stroke-width="5" stroke-linecap="round"/><rect x="4" y="16" width="36" height="7" rx="3" fill="#d1495b" stroke="#0d1b2a" stroke-width="2.5"/></svg>`,
  ali: `<svg viewBox="0 0 48 48"><path d="M6 36 Q10 12 44 6 Q40 14 42 18 Q34 20 36 26 Q26 28 26 34 Q16 34 6 36 Z" fill="#fdfdfb" stroke="#0d1b2a" stroke-width="3" stroke-linejoin="round"/></svg>`,
  razzi: `<svg viewBox="0 0 48 48"><path d="M24 4 L31 14 L31 32 L17 32 L17 14 Z" fill="#e94f37" stroke="#0d1b2a" stroke-width="3" stroke-linejoin="round"/><rect x="17" y="18" width="14" height="5" fill="#ffd166"/></svg>`,
  carburante: `<svg viewBox="0 0 48 48"><path d="M12 10 H32 L38 16 V42 H12 Z" fill="#ff9f1c" stroke="#0d1b2a" stroke-width="3" stroke-linejoin="round"/><rect x="18" y="4" width="10" height="7" rx="2" fill="#5b6b80" stroke="#0d1b2a" stroke-width="2.5"/></svg>`,
};
// immagine dell'oggetto: lo sprite generato se c'è, altrimenti l'icona vettoriale
const itemArt = (k: UpKey, i: number) => (ART[k]?.[i] ? `<img src="${ART[k]![i]}" alt="" draggable="false">` : ICONS[k]);

function statLine(k: UpKey, l: number): string {
  switch (k) {
    case "rampa":
      return `${RAMP_DROP[l]} m di discesa · dente a ${RAMP_LIP[l]} m`;
    case "slitta":
      return `attrito ${Math.round((SLED_FRICTION[l] / SLED_FRICTION[0]) * 100)}% · aria ${Math.round((SLED_DRAG[l] / SLED_DRAG[0]) * 100)}%`;
    case "ali":
      return `${WING_STYLE[l]} · portanza ×${(WING_LIFT[l] / WING_LIFT[0]).toFixed(1).replace(".", ",")}`;
    case "razzi":
      return l ? `spinta ${BOOST_THRUST[l]} m/s²` : "nessuna spinta";
    case "carburante":
      return `${BOOST_FUEL[l].toFixed(1).replace(".", ",")} s di razzo`;
  }
}

type Tab = UpKey | "obiettivi";
let tab: Tab = "rampa";
function buildTabs() {
  const tabs: { k: Tab; t: string }[] = [...SHOP.map((c) => ({ k: c.key as Tab, t: c.title })), { k: "obiettivi", t: "Obiettivi" }];
  ui.tabs.innerHTML = tabs
    .map((x, i) => `<button type="button" role="tab" data-t="${x.k}"><span class="tk">${i + 1}</span>${x.k === "obiettivi" ? "🏆" : itemArt(x.k as UpKey, ART[x.k as UpKey] ? 3 : 0)}<b>${x.t}</b></button>`)
    .join("");
  ui.tabs.querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => {
      initAudio();
      setTab(b.dataset.t as Tab);
    }),
  );
}
function setTab(t: Tab) {
  if (tab !== t) sfx.click();
  tab = t;
  renderShop();
}

function renderShop() {
  ui.money.textContent = fish(save.money);
  ui.date.textContent = save.won ? `Giorno ${save.run} · Traguardo raggiunto! Ora vola ancora più lontano.` : `Giorno ${save.run}`;
  ui.tabs.querySelectorAll("button").forEach((b) => {
    const t = b.dataset.t as Tab;
    b.classList.toggle("on", t === tab);
    b.setAttribute("aria-selected", String(t === tab));
    // puntino se c'è qualcosa di comprabile
    const c = SHOP.find((x) => x.key === t);
    const n = c ? c.items.filter((it, i) => i > save.lv[c.key] && it.cost <= save.money).length : 0;
    b.classList.toggle("can", n > 0);
    b.dataset.n = String(n);
    b.title = n ? `${n} ${n === 1 ? "oggetto" : "oggetti"} da comprare` : "";
  });
  if (tab === "obiettivi") renderGoals();
  else renderItems(tab);
  // percorso
  const top = Math.max(GOAL, save.best);
  ($("route-fill") as HTMLElement).style.width = `${Math.min(100, (save.best / top) * 100)}%`;
  const bar = $("route-bar");
  bar.querySelectorAll(".route-tick").forEach((t) => t.remove());
  for (const x of TARGETS.slice(0, -1)) {
    const t = document.createElement("i");
    t.className = `route-tick${save.best >= x ? " done" : ""}`;
    t.style.left = `${(x / top) * 100}%`;
    t.title = `${fmtNum(x)} m`;
    bar.append(t);
  }
  $("route-best").textContent = `Record: ${fmtNum(save.best)} m · ${fmtNum(save.bestAlt)} m di quota · ${fmtNum(save.bestKmh)} km/h · ${fmtNum(save.bestTime)} s`;
  $("route-next").textContent = `Traguardo: ${fmtNum(GOAL)} m`;
  $("shop-hint").textContent = `${TIPS[(save.run - 1) % TIPS.length]}${isTouch ? "" : " · 1-6 schede, ←→ oggetti, Invio compra, Spazio vola"}`;
}

let sel = 1;
function renderItems(k: UpKey) {
  const c = SHOP.find((x) => x.key === k)!;
  const own = save.lv[k];
  sel = Math.max(0, Math.min(c.items.length - 1, sel));
  ui.items.className = "items";
  ui.items.innerHTML =
    `<p class="blurb">${c.blurb}</p>` +
    c.items
      .map((it, i) => {
        const st = i === own ? "use" : i < own ? "old" : it.cost <= save.money ? "buy" : "poor";
        const btn = st === "use" ? "IN USO" : st === "old" ? "superato" : fish(it.cost);
        return `<div class="item ${st}${i === sel ? " sel" : ""}" data-i="${i}">
          <div class="art">${itemArt(k, i)}</div>
          <div class="nm">${it.name}</div>
          <div class="ds">${it.desc}</div>
          <div class="st">${statLine(k, i)}</div>
          <button type="button" data-i="${i}" ${st === "use" || st === "old" ? "disabled" : ""}>${btn}</button>
        </div>`;
      })
      .join("");
  ui.items.querySelectorAll<HTMLButtonElement>("button").forEach((b) =>
    b.addEventListener("click", () => {
      initAudio();
      buy(k, Number(b.dataset.i));
    }),
  );
}

function renderGoals() {
  ui.items.className = "goals";
  const by = (s: StatKey) => GOALS.filter((g) => g.stat === s);
  ui.items.innerHTML = (Object.keys(STAT_LABEL) as StatKey[])
    .map(
      (s) =>
        `<div class="goal-col"><h4>${STAT_LABEL[s]}</h4>${by(s)
          .map((g) => {
            const ok = save.goals.includes(goalId(g));
            return `<div class="goal${ok ? " ok" : ""}"><span>${ok ? "✔" : "○"} ${fmtNum(g.value)} ${STAT_UNIT[s]}</span><b>${fish(g.reward)}</b></div>`;
          })
          .join("")}</div>`,
    )
    .join("");
}

function buy(k: UpKey, i: number) {
  if (state !== "shop") return;
  const c = SHOP.find((x) => x.key === k)!;
  const it = c.items[i];
  const el = ui.items.querySelector<HTMLElement>(`.item[data-i="${i}"]`);
  if (!it || i <= save.lv[k]) return sfx.nope();
  if (it.cost > save.money) {
    sfx.nope();
    el?.animate([{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(0)" }], { duration: 220 });
    return;
  }
  save.money -= it.cost;
  save.lv[k] = i;
  persist();
  sfx.buy();
  ui.money.classList.remove("pop");
  void ui.money.offsetWidth;
  ui.money.classList.add("pop");
  if (k === "rampa") ramp = buildRamp(save.lv.rampa);
  prepRun();
  renderShop();
  ui.items.querySelector(`.item[data-i="${i}"]`)?.classList.add("bought");
}
const TABS: Tab[] = ["rampa", "slitta", "ali", "razzi", "carburante", "obiettivi"];
function shopKey(k: string) {
  const n = Number(k);
  if (n >= 1 && n <= TABS.length) return setTab(TABS[n - 1]);
  if (tab === "obiettivi") return;
  if (k === "arrowright" || k === "arrowleft") {
    sel += k === "arrowright" ? 1 : -1;
    sfx.click();
    renderShop();
  } else if (k === "enter") buy(tab, sel);
}

function show(s: State) {
  state = s;
  ui.title.hidden = s !== "title";
  $("story").hidden = s !== "story";
  ui.shop.hidden = s !== "shop";
  ui.results.hidden = s !== "results";
  ui.win.hidden = s !== "win";
  ui.touch.hidden = !(isTouch && (s === "ready" || s === "fly"));
  ($("pause-btn") as HTMLElement).hidden = !(s === "ready" || s === "fly");
  ($("t-boost") as HTMLButtonElement).hidden = fuelOf(save.lv) === 0;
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
  marks = [];
  met.clear();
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

function updateFly(dt: number) {
  // dt reale; il mondo gira TIME_SCALE volte più veloce
  const gdt = dt * TIME_SCALE;
  // becco in su: ▲ o ◀ (antiorario); becco in giù: ▼ o ▶
  const up = keys.has("arrowup") || keys.has("arrowleft") || keys.has("w") || keys.has("a") || touch.up;
  const down = keys.has("arrowdown") || keys.has("arrowright") || keys.has("s") || keys.has("d") || touch.down;
  const boost = keys.has(" ") || keys.has("shift") || touch.boost;

  const wasPhase = f.phase;
  const wasBoost = f.boosting;
  const hadFuel = f.fuel > 0;
  step(f, save.lv, ramp, { pitch: (up ? 1 : 0) - (down ? 1 : 0), boost }, gdt);
  if (f.boosting && !wasBoost) {
    sfx.ignite();
    shake = Math.max(shake, 0.6);
    flash = Math.max(flash, 0.12);
  }
  if (hadFuel && f.fuel <= 0 && fuelOf(save.lv) > 0) {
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
    // ugello del razzo: sotto il retro della slitta (sprite) o dietro la schiena (disegno vettoriale)
    const [ax, ay] = spritesReady() ? [-1.6, -0.3] : [-1.2, 0.3];
    const tx = f.x + (Math.cos(f.th) * ax - Math.sin(f.th) * ay) * sc;
    const ty = f.y + (Math.sin(f.th) * ax + Math.cos(f.th) * ay) * sc;
    const back = f.th + Math.PI;
    emit(tx, ty, 3, { color: Math.random() < 0.5 ? "#fff3b0" : "#7fd8ff", speed: 14, dir: back, spread: 0.7, vx: f.vx * 0.6, vy: f.vy * 0.6, size: 3, max: 0.35, kind: "spark" });
    emit(tx, ty, 1, { color: "#ffffff", speed: 6, dir: back, spread: 1.6, vx: f.vx * 0.5, vy: f.vy * 0.5, size: 4, max: 0.6, kind: "puff" });
    if (Math.random() < 0.25) sfx.crackle();
    shake = Math.max(shake, 0.12 + save.lv.razzi * 0.03); // il razzo fa tremare tutto
  } else if (f.phase === "air" && v > 25 && Math.random() < 0.5) {
    emit(f.x - Math.cos(f.th) * 2 * sc, f.y - Math.sin(f.th) * 2 * sc, 1, { color: "#ffffff", speed: 0.5, size: 2, max: 0.5, kind: "dot" });
  }
  if (f.phase === "ground" && Math.abs(f.vx) > 2) emit(f.x, f.y, 2, { color: DUST, speed: Math.min(10, v * 0.3), dir: Math.PI * 0.7, spread: 0.8, size: 4, max: 0.5, grav: 8, kind: "puff" });

  // impatti con la neve
  if (f.impactKind === "crash") {
    sfx.crash();
    shake = 0.7;
    flash = 0.25;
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
  }
  setFlight(f.phase === "ramp" ? f.vs : v, f.boosting, f.phase === "ground" ? v : f.phase === "ramp" ? f.vs * 0.6 : 0);

  // traguardi di distanza
  for (const t of TARGETS) {
    if (f.x < t || marks.includes(t)) continue;
    marks.push(t);
    if (t === GOAL) {
      if (!save.won) {
        winNow = true;
        sfx.win();
        showBanner(`${fmtNum(GOAL)} m!`, "Pino vola davvero!", "#7dffb5");
      } else showBanner(`${fmtNum(GOAL)} m`, "di nuovo!", "#7dffb5");
    } else {
      const first = t > save.best;
      if (first) sfx.milestone();
      showBanner(`${fmtNum(t)} m`, first ? "nuovo traguardo!" : "", first ? "#ffd166" : "#f4f9fc");
    }
  }

  if (f.phase === "air") meetGags();
  dizzy = Math.max(0, dizzy - dt);
  if (f.phase === "stop") {
    endT += dt;
    quietFlight();
    if (endT > 1.1) endRun(false);
  }
}

// ---------- incontri nel cielo ----------
const gagT = () => (state === "fly" || state === "results" ? f.t : clock);
function meetGags() {
  const sc = befScale() / cam.k; // metri per "pinguino" disegnato
  const t = f.t;
  for (const gg of gags) {
    if (met.has(gg.id)) continue;
    const gx = gagX(gg, t);
    const half = (gg.size * sc) / 2;
    if (Math.abs(gx - f.x) > half + 2 * sc) continue;
    const gy = gagY(gg, t);
    const r = (gg.kind === "nuvola" ? 0.4 : 0.5) * gg.size * sc + 0.6 * sc;
    if (Math.hypot(gx - f.x, (gy - f.y) * (gg.kind === "nuvola" ? 2.2 : 1.4)) > r) continue;
    met.add(gg.id);
    const line = pick(GAG_LINES[gg.kind]);
    const say = (col = "#ffffff", size = 20) => pop(gx, gy + half * 0.6, line, col, size);
    switch (gg.kind) {
      case "gabbiano":
        f.vy += 2.5;
        emit(f.x, f.y, 14, { color: "#ffffff", speed: 6, size: 3, max: 1.2, kind: "feather" });
        sfx.bounce(6);
        say("#fff3b0", 18);
        break;
      case "albatro":
        f.vy += 7;
        f.vx += 3;
        emit(f.x, f.y, 10, { color: "#d6f0ff", speed: 5, size: 3, max: 1, kind: "feather" });
        sfx.milestone();
        say("#9be7ff");
        break;
      case "nuvola":
        flash = Math.max(flash, 0.12);
        emit(f.x, f.y, 16, { color: "#ffffff", speed: 6, size: 6, max: 0.9, kind: "puff" });
        if (gg.id % 3 === 0) say("#ffffff", 18);
        break;
      case "ufo":
        f.vy += 14;
        emit(f.x, f.y, 18, { color: "#9bffb0", speed: 5, size: 3, max: 1.3, grav: -6, kind: "star" });
        sfx.milestone();
        say("#9bffb0", 22);
        break;
      default:
        sfx.tick(4);
        say(gg.kind === "jet" ? "#ffd166" : "#ffffff", 20);
    }
  }
}

function drawGags(v: View) {
  if (!hasSkyArt()) return;
  const t = gagT();
  const s = befScale();
  // due passate: prima le nuvole, poi chi ci vola davanti
  for (const gg of gagOrder) {
    const w = gg.size * s;
    const X = sx(v, gagX(gg, t));
    if (X < -w * 2.5 || X > v.W + w * 2.5) continue;
    const Y = sy(v, gagY(gg, t));
    if (Y < -w || Y > v.H + w) continue;
    const spr = gagSprite(gg, clock);
    if (!spr) continue;
    const h = (w * spr.h) / spr.w;
    g.save();
    g.translate(X, Y);
    if (gg.vx < 0) g.scale(-1, 1); // chi viene incontro guarda a sinistra
    if (gg.kind === "aereo") {
      // lo striscione dietro l'aereo
      const bw = w * 1.7;
      const bh = w * 0.32;
      const bx = -w * 0.55 - bw;
      const wave = Math.sin(clock * 6) * bh * 0.12;
      g.strokeStyle = INK_COL;
      g.lineWidth = Math.max(1, w * 0.012);
      g.beginPath();
      g.moveTo(-w * 0.42, 0);
      g.lineTo(bx + bw, wave);
      g.stroke();
      g.fillStyle = "#fbf6ea";
      g.strokeStyle = INK_COL;
      g.lineWidth = Math.max(2, w * 0.025);
      g.beginPath();
      g.moveTo(bx, -bh / 2 - wave);
      g.quadraticCurveTo(bx + bw / 2, -bh / 2 + wave * 2, bx + bw, -bh / 2 + wave);
      g.lineTo(bx + bw, bh / 2 + wave);
      g.quadraticCurveTo(bx + bw / 2, bh / 2 + wave * 2, bx, bh / 2 - wave);
      g.closePath();
      g.fill();
      g.stroke();
      g.save();
      if (gg.vx < 0) g.scale(-1, 1); // il testo si legge sempre dritto
      g.fillStyle = "#e94f37";
      g.font = `700 ${Math.round(bh * 0.5)}px Fredoka, system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(BANNERS[gg.id % BANNERS.length], (gg.vx < 0 ? -1 : 1) * (bx + bw / 2), wave);
      g.restore();
    }
    if (gg.kind === "ufo" && met.has(gg.id) && state === "fly") {
      // raggio traente
      g.fillStyle = "rgba(155,255,176,0.25)";
      g.beginPath();
      g.moveTo(-w * 0.15, h * 0.2);
      g.lineTo(w * 0.15, h * 0.2);
      g.lineTo(w * 0.5, h * 2.5);
      g.lineTo(-w * 0.5, h * 2.5);
      g.fill();
    }
    g.globalAlpha = gg.kind === "nuvola" ? 0.85 : 1;
    g.drawImage(spr.img, -w / 2, -h / 2, w, h);
    g.globalAlpha = 1;
    g.restore();
  }
}
const INK_COL = "#0d1b2a";
const BANNERS = ["I PINGUINI NON VOLANO", "PESCE FRESCO AL MOLO", "VAI PINO!", "TRICHECO TOURS", "SALDI DI GHIACCIO"];

// ---------- fine volo ----------
let shownAt = 0;
function endRun(quit: boolean) {
  if (state !== "fly" && state !== "ready") return;
  quietFlight();
  const kmh = Math.round(f.maxV * 3.6);
  const dist = Math.max(0, Math.round(f.maxX));
  const alt = Math.round(f.maxAlt);
  const secs = Math.round(flightTime(f) * 10) / 10;
  const rows: { k: string; v: string; pt: number; rec?: boolean; goal?: boolean }[] = [
    { k: "Distanza", v: `${fmtNum(dist)} m`, pt: dist * PAY.perMeter, rec: dist > save.best },
    { k: "Quota massima", v: `${alt} m`, pt: alt * PAY.perAltitude, rec: alt > save.bestAlt },
    { k: "Velocità massima", v: `${kmh} km/h`, pt: kmh * PAY.perKmh, rec: kmh > save.bestKmh },
    { k: "Durata del volo", v: `${secs.toFixed(1).replace(".", ",")} s`, pt: secs * PAY.perSecond, rec: secs > save.bestTime },
  ];
  if (met.size) rows.push({ k: "Incontri nel cielo", v: `${met.size} ${met.size === 1 ? "incontro" : "incontri"}`, pt: met.size * PAY.perGag });
  const got: Record<StatKey, number> = { dist, alt, kmh, time: secs };
  if (!quit)
    for (const gl of GOALS) {
      const id = goalId(gl);
      if (save.goals.includes(id) || got[gl.stat] < gl.value) continue;
      save.goals.push(id);
      rows.push({ k: `Obiettivo: ${STAT_LABEL[gl.stat].toLowerCase()} ${fmtNum(gl.value)} ${STAT_UNIT[gl.stat]}`, v: "premio", pt: gl.reward, goal: true });
    }
  let sub = rows.reduce((a, r) => a + r.pt, 0);
  if (quit) sub = Math.round(sub * 0.5);
  const total = Math.round(sub);
  save.money += total;
  save.best = Math.max(save.best, dist);
  save.bestAlt = Math.max(save.bestAlt, alt);
  save.bestKmh = Math.max(save.bestKmh, kmh);
  save.bestTime = Math.max(save.bestTime, secs);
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
    `<h2>${quit ? "Volo interrotto" : record ? "Nuovo record!" : pick(OVER_LINES)}</h2><div class="res-day">Fine del giorno ${day}${quit ? " · metà pesci" : ""}</div>` +
    rows.map((r) => `<div class="row${r.rec ? " rec" : ""}${r.goal ? " goal" : ""}"><span>${r.goal ? "🏆 " : ""}${r.k}${r.goal ? "" : `<br><small>${r.v}${r.rec ? " · record!" : ""}</small>`}</span><b>${fish(r.pt)}</b></div>`).join("") +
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
  $("lb-now").textContent = `${fmtNum(dist)} m`;
  $("lb-rec").textContent = `${fmtNum(save.best)} m`;
  renderBoard($("board-res"), lastBoard);
  shownAt = performance.now();
  music("shop");
  if (winNow) {
    showWin(day);
  } else show("results");
  if (dist > 0) {
    void submit(dist, alt, kmh)
      .then(() => board(10))
      .then((b) => {
        lastBoard = b;
        renderBoard($("board-res"), b);
        renderBoard($("board-title"), b, true);
      });
  }
}
let lastBoard: Board | null = null;
const OVER_LINES = ["Atterrato!", "Che planata!", "Quasi volavo!", "Brrr, si riprova", "Pancia ghiacciata", "Ancora un po'!", "Le pinne funzionano!"];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

// vittoria: un pannello sopra la stessa neve, niente scene nuove
function showWin(day: number) {
  $("win-text").textContent = `Al giorno ${day} Pino ha superato i ${fmtNum(GOAL)} metri. Il pinguino che non sapeva volare adesso vola davvero.`;
  const min = Math.max(1, Math.round(save.playTime / 60));
  $("win-stats").textContent = `${day} giorni · circa ${min} minuti · record ${fmtNum(save.best)} m · ${fmtNum(save.bestAlt)} m di quota · ${fmtNum(save.bestKmh)} km/h`;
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
  const v = f.phase === "ramp" ? f.vs : Math.hypot(f.vx, f.vy);
  const alt = Math.max(0, f.y - ground(f.x));
  // inquadra sempre anche il terreno (fino a una certa quota): si vedono case e monumenti
  const vh = Math.min(700, Math.max(26 + v * 0.5, alt * 1.6 + 20));
  const tk = Math.min(W * 0.85, H) / vh;
  cam.k = lerp(cam.k, tk, Math.min(1, dt * 2));
  const viewW = W / cam.k;
  const viewH = H / cam.k;
  const tx = f.x + Math.max(-viewW * 0.1, Math.min(viewW * 0.22, f.vx * 0.35));
  const gy = ground(tx);
  // in alto la camera guarda dove si va: salendo veloce Pino sta sotto il centro, scendendo sopra
  const lead = Math.max(-viewH * 0.28, Math.min(viewH * 0.28, f.vy * 0.45));
  const ty = f.y - gy < viewH * 0.75 ? Math.max(gy + viewH * 0.36, f.y - viewH * 0.2 + Math.max(0, lead)) : f.y + lead;
  cam.x = lerp(cam.x, tx, Math.min(1, dt * 8));
  cam.y = lerp(cam.y, ty, Math.min(1, dt * 5));
}

// ---------- draw ----------
function draw() {
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sh = shake > 0 ? Math.min(10, shake * 18) : 0;
  const view: View = { g, W, H, k: cam.k, cx: cam.x + (Math.random() - 0.5) * (sh / cam.k), cy: cam.y + (Math.random() - 0.5) * (sh / cam.k), t: clock };
  drawSky(view, state === "fly" ? f.y - ground(f.x) : 0);
  drawFar(view);
  drawHills(view);
  drawGround(view);
  drawSpires(view, spires);
  drawGags(view);
  drawMarkers(view, save.best);
  drawRecordFlag(view, save.best);
  if (state !== "title") {
    drawRamp(view, ramp, save.lv.rampa);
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
    g.fillStyle = "#fff";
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
  (spritesReady() ? drawSpriteRider : drawRider)(g, {
    t: clock,
    wind: Math.min(1, speed / 40),
    boost: f.boosting,
    sled: save.lv.slitta,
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
  (spritesReady() ? drawSpriteRider : drawRider)(g, { t: clock, wind: 0.7, boost: false, sled: 3, wing: titleWing(), rocket: 2, flying: true, blink: Math.sin(clock * 1.3) > 0.985 });
  g.restore();
}

// il titolo mostra ogni tanto un'ala diversa: Pino prova tutto
// (?wing=N la blocca: serve per la copertina)
const forcedWing = parseInt(new URLSearchParams(location.search).get("wing") ?? "", 10);
const titleWing = () => (forcedWing >= 0 && forcedWing <= 10 ? forcedWing : Math.floor(clock / 3) % 11);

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
  const tsec = flightTime(f);
  label(g, `quota ${Math.round(alt)} m · ${Math.round(v2 * 3.6)} km/h · ${tsec.toFixed(1).replace(".", ",")} s`, pad, pad + big + 22, small ? 14 : 16, "#bfe8ff", "left");

  // percorso fino al traguardo finale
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
  for (const t of TARGETS) {
    const mx = bx + (t / top) * bw;
    g.fillStyle = save.best >= t || dist >= t ? "#7dffb5" : "#f4f9fc";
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
  if (!small) label(g, `${fmtNum(GOAL)} m`, bx + bw, by + 30, 12, "#7dffb5", "right");
  const goal = nextTarget(save.best);
  if (goal && state === "fly") {
    const gx = bx + (goal / top) * bw;
    g.strokeStyle = "#ffd166";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(gx, by + 4, 5 + Math.sin(clock * 6), 0, Math.PI * 2);
    g.stroke();
  }

  // carburante dei razzi (sotto i pulsanti in alto a destra)
  const rx = W - pad;
  const ry = small ? by + 26 : pad + 70;
  const maxF = fuelOf(save.lv);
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
  }

  if (state === "ready") {
    const pulse = 1 + Math.sin(clock * 6) * 0.05;
    label(g, isTouch ? "Tocca per partire!" : "Spazio per partire!", W / 2, H * 0.3, 30 * pulse, "#f4f9fc");
    label(
      g,
      isTouch ? "▲▼ inclinati · RAZZO spinta" : "◀▶ o ▲▼ ruotano Pino · Spazio razzi",
      W / 2,
      H * 0.3 + 32,
      small ? 13 : 17,
      "#bfe8ff",
    );
    label(g, `Giorno ${save.run}`, W / 2, H * 0.3 - 44, 20, "#ffd166");
    const goal = nextTarget(save.best);
    if (goal) label(g, `Prossimo traguardo: ${fmtNum(goal)} m`, W / 2, H * 0.3 + 60, small ? 14 : 18, "#ffd166");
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

buildTabs();
show("title");
music("title");
void loadArt().then(() => {
  buildTabs();
  if (state === "shop") renderShop();
  if (state === "story") renderStory();
});
if (location.hostname === "localhost")
  Object.assign(window, {
    __game: () => ({ state, f, save, cam, keys: [...keys], paused }),
    __money: (n: number) => {
      save.money += n;
      persist();
      if (state === "shop") renderShop();
    },
  });
requestAnimationFrame(frame);
