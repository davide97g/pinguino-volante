// Bilanciamento: un pilota automatico gioca la carriera. Ogni volo prova qualche strategia
// (assetto fisso, picchiata e risalita, razzi verso l'alto) e tiene la migliore; poi compra
// l'oggetto più economico che si può permettere.
// bun tools/tune.ts  → quanti giorni servono per il traguardo finale e quanto si guadagna.
import { GOAL, GOALS, goalId, PAY, SHOP, TIME_SCALE, type Levels, type UpKey } from "../src/config";
import { buildRamp, flightTime, newFlyer, step } from "../src/sim";

type Plan = { glide: number; dive: number; boostAng: number };
function fly(lv: Levels, p: Plan) {
  const ramp = buildRamp(lv.rampa);
  const f = newFlyer(lv, ramp);
  const dt = TIME_SCALE / 120;
  while (f.phase !== "stop" && f.t < 900) {
    const boost = f.fuel > 0 && f.phase === "air";
    const v = Math.hypot(f.vx, f.vy);
    // picchia finché non è veloce, poi plana all'assetto scelto
    const target = boost ? p.boostAng : v < p.dive ? -0.35 : p.glide;
    step(f, lv, ramp, { pitch: Math.max(-1, Math.min(1, (target - f.th) * 5)), boost }, dt);
  }
  return f;
}
function best(lv: Levels) {
  let top = fly(lv, { glide: 0, dive: 0, boostAng: 0.3 });
  for (let glide = -0.2; glide <= 0.5; glide += 0.05)
    for (const dive of [0, 20, 35])
      for (const boostAng of [0.1, 0.3, 0.6]) {
        const f = fly(lv, { glide, dive, boostAng });
        if (f.maxX > top.maxX) top = f;
      }
  return top;
}
const stats = (f: ReturnType<typeof fly>) => ({ dist: f.maxX, alt: f.maxAlt, kmh: f.maxV * 3.6, time: flightTime(f) });
const earn = (s: ReturnType<typeof stats>) => s.dist * PAY.perMeter + s.alt * PAY.perAltitude + s.kmh * PAY.perKmh + s.time * PAY.perSecond;

const lv: Levels = { rampa: 0, slitta: 0, ali: 0, razzi: 0, carburante: 0 };
const done = new Set<string>();
let money = 0;
let time = 0;
for (let day = 1; day <= 80; day++) {
  const f = best(lv);
  const s = stats(f);
  let pt = earn(s);
  for (const g of GOALS) if (!done.has(goalId(g)) && s[g.stat] >= g.value) (done.add(goalId(g)), (pt += g.reward));
  money += pt;
  time += s.time + 6 + 15;
  const buys: string[] = [];
  for (;;) {
    const opts = SHOP.map((u) => ({ u, next: u.items[lv[u.key] + 1] })).filter((o) => o.next);
    opts.sort((a, b) => a.next!.cost - b.next!.cost);
    const o = opts[0];
    if (!o || o.next!.cost > money) break;
    money -= o.next!.cost;
    lv[o.u.key as UpKey]++;
    buys.push(`${o.u.key}${lv[o.u.key as UpKey]}`);
  }
  console.log(
    `day ${String(day).padStart(2)} | ${s.dist.toFixed(0).padStart(5)} m  alt ${s.alt.toFixed(0).padStart(4)}  ${s.kmh.toFixed(0).padStart(3)} km/h  ${s.time.toFixed(1).padStart(5)}s | +${pt.toFixed(0).padStart(5)} → ${money.toFixed(0).padStart(5)} | ${buys.join(" ")}`,
  );
  if (s.dist >= GOAL) {
    console.log(`TRAGUARDO al giorno ${day}, ~${(time / 60).toFixed(1)} min`);
    break;
  }
}
const full: Levels = { rampa: 5, slitta: 5, ali: 10, razzi: 5, carburante: 5 };
const fb = stats(best(full));
console.log("tutto al massimo:", fb.dist.toFixed(0), "m", fb.alt.toFixed(0), "m quota", fb.kmh.toFixed(0), "km/h");
const glideOnly: Levels = { rampa: 5, slitta: 5, ali: 10, razzi: 0, carburante: 0 };
console.log("massimo senza razzi:", stats(best(glideOnly)).dist.toFixed(0), "m");
