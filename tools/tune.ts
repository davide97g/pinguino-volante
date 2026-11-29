// Bilanciamento: un pilota automatico gioca la carriera comprando il potenziamento più economico.
// bun tools/tune.ts  → quanti voli servono per il traguardo finale e quanto si guadagna.
import { GOAL, PAY, TIME_SCALE, UPGRADES, type Levels, type UpKey } from "../src/config";
import { buildRamp, newFlyer, step } from "../src/sim";

function fly(lv: Levels, att: number) {
  const ramp = buildRamp(lv.rampa);
  const f = newFlyer(lv, ramp);
  const dt = TIME_SCALE / 120;
  while (f.phase !== "stop" && f.t < 200) {
    const boost = f.fuel > 0;
    const target = boost ? 0.45 : att;
    step(f, lv, ramp, { pitch: Math.max(-1, Math.min(1, (target - f.th) * 4)), boost }, dt);
  }
  return f;
}

function best(lv: Levels) {
  let top = fly(lv, 0);
  for (let a = -0.5; a <= 0.5; a += 0.05) {
    const f = fly(lv, a);
    if (f.maxX > top.maxX) top = f;
  }
  return top;
}

const earn = (f: ReturnType<typeof fly>) =>
  f.maxX * PAY.perMeter + f.maxAlt * PAY.perAltitude + f.maxV * 3.6 * TIME_SCALE * PAY.perKmh;

const lv: Levels = { rampa: 0, slitta: 0, ali: 0, razzi: 0, carburante: 0 };
let money = 0;
let time = 0;
for (let run = 1; run <= 80; run++) {
  const f = best(lv);
  const pt = earn(f);
  money += pt;
  time += f.t / TIME_SCALE + 12; // + tempo in officina
  const buys: string[] = [];
  for (;;) {
    const opts = UPGRADES.map((u) => ({ u, next: u.levels[lv[u.key] + 1] })).filter((o) => o.next);
    opts.sort((a, b) => a.next!.cost - b.next!.cost);
    const o = opts[0];
    if (!o || o.next!.cost > money) break;
    money -= o.next!.cost;
    lv[o.u.key as UpKey]++;
    buys.push(`${o.u.key}${lv[o.u.key as UpKey]}`);
  }
  console.log(
    `run ${String(run).padStart(2)} | ${f.maxX.toFixed(0).padStart(5)} m  alt ${f.maxAlt.toFixed(0).padStart(4)}  v ${(f.maxV * 3.6 * TIME_SCALE).toFixed(0).padStart(3)} km/h  t ${(f.t / TIME_SCALE).toFixed(1).padStart(5)}s | +${pt.toFixed(0).padStart(5)} → ${money.toFixed(0).padStart(5)} | ${buys.join(" ")}`,
  );
  if (f.maxX >= GOAL) {
    console.log(`TRAGUARDO al volo ${run}, ~${(time / 60).toFixed(1)} min`);
    break;
  }
}
const full: Levels = { rampa: 5, slitta: 5, ali: 5, razzi: 5, carburante: 5 };
console.log("tutto al massimo:", best(full).maxX.toFixed(0), "m");
