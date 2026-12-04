// Numeri del gioco: oggetti del negozio, paga a fine giornata, obiettivi.
// Unità: metri e secondi di simulazione; il denaro sono i pesci.

export const G = 9.8;
export const TIME_SCALE = 2.2; // il mondo gira un po' più veloce del tempo reale
export const GOAL = 6000; // il traguardo finale: si vola fin qui

export type UpKey = "rampa" | "slitta" | "ali" | "razzi" | "carburante";

export type Item = { name: string; desc: string; cost: number };
export type Category = { key: UpKey; title: string; blurb: string; items: Item[] };

// Ogni categoria è un elenco di oggetti: si può comprare quello che si vuole (anche saltando i più economici),
// Pino usa sempre il migliore che possiede.
export const SHOP: Category[] = [
  {
    key: "rampa",
    title: "Scivolo",
    blurb: "Più è alto, più velocità all'uscita.",
    items: [
      { name: "Mucchietto di neve", desc: "Due passi di pancia e via.", cost: 0 },
      { name: "Collinetta gelata", desc: "Lisciata a colpi di pinna.", cost: 65 },
      { name: "Scivolo di ghiaccio", desc: "Lucido come uno specchio.", cost: 270 },
      { name: "Trampolino del ghiacciaio", desc: "Si sente il vento già in cima.", cost: 1150 },
      { name: "Parete dell'iceberg", desc: "Giù a capofitto da un iceberg intero.", cost: 4750 },
      { name: "Cima del Monte Brrr", desc: "Più in alto ci sono solo le nuvole.", cost: 25400 },
    ],
  },
  {
    key: "slitta",
    title: "Slitta",
    blurb: "Meno attrito sullo scivolo e sulla neve, meno resistenza dell'aria.",
    items: [
      { name: "Vassoio di latta", desc: "Gratta sul ghiaccio e frena nel vento.", cost: 0 },
      { name: "Slittino di legno", desc: "Pattini incerati. Scivola meglio.", cost: 50 },
      { name: "Bob a goccia", desc: "Muso affusolato, meno attrito d'aria.", cost: 210 },
      { name: "Slitta da corsa", desc: "Pattini d'acciaio lucidati a specchio.", cost: 700 },
      { name: "Siluro artico", desc: "Carenato come un pesce. Fende il vento.", cost: 2950 },
      { name: "Slitta cometa", desc: "Leggera come un fiocco, veloce come un lampo.", cost: 15750 },
    ],
  },
  {
    key: "ali",
    title: "Per volare",
    blurb: "Dall'aereo di carta alle ali dell'aurora: ognuno vola a modo suo.",
    items: [
      { name: "Aereo di carta", desc: "Piegato col giornale di ieri. Plana, un pochino.", cost: 0 },
      { name: "Sciarpa a mantello", desc: "La sciarpa della nonna, aperta al vento.", cost: 40 },
      { name: "Ombrello della nonna", desc: "Frena la caduta: si scende piano piano.", cost: 100 },
      { name: "Aquilone a rombi", desc: "Trovato impigliato in una boa.", cost: 170 },
      { name: "Parapendio", desc: "Vela enorme: tiene su tantissimo, ma è lento.", cost: 340 },
      { name: "Ali di tela cerata", desc: "Cucite con le pinne. Quasi vere.", cost: 890 },
      { name: "Deltaplano artico", desc: "Telaio d'alluminio, tela blu ghiaccio.", cost: 1850 },
      { name: "Aliante di balsa", desc: "Ali lunghe e sottili: plana lontanissimo.", cost: 3750 },
      { name: "Tuta alare", desc: "Poca ala, pochissimo attrito: si va come un falco.", cost: 6050 },
      { name: "Ali dell'albatro", desc: "Prestate da un amico. Volano da sole.", cost: 7700 },
      { name: "Ali dell'aurora", desc: "Brillano di verde e viola. Nessuno sa come.", cost: 12400 },
    ],
  },
  {
    key: "razzi",
    title: "Razzi",
    blurb: "Spinta dove punta il becco. Spazio per accenderli.",
    items: [
      { name: "Niente razzi", desc: "Si vola solo di planata.", cost: 0 },
      { name: "Bottiglia frizzante", desc: "Agitata bene: una spinta gentile.", cost: 130 },
      { name: "Razzetto di latta", desc: "Fischia, fuma, spinge.", cost: 550 },
      { name: "Doppio razzo", desc: "Uno per lato, spinta doppia.", cost: 2350 },
      { name: "Motore a getto", desc: "Ruggisce come una tempesta.", cost: 20000 },
      { name: "Razzo polare", desc: "Punta in su e sali e sali.", cost: 40950 },
    ],
  },
  {
    key: "carburante",
    title: "Carburante",
    blurb: "Quanti secondi restano accesi i razzi.",
    items: [
      { name: "Un goccio", desc: "Un colpo di tosse del razzo.", cost: 0 },
      { name: "Borraccia", desc: "Un po' di spinta in più.", cost: 80 },
      { name: "Tanica", desc: "Il razzo resta acceso più a lungo.", cost: 440 },
      { name: "Bidone", desc: "Pesante, ma dura tanto.", cost: 1450 },
      { name: "Serbatoio", desc: "Spinta per mezzo volo.", cost: 9750 },
      { name: "Serbatoio polare", desc: "Si spegne quando lo dici tu.", cost: 32250 },
    ],
  },
];
// nome storico usato altrove
export const UPGRADES = SHOP;

export type Levels = Record<UpKey, number>;

// statistiche per oggetto
export const RAMP_DROP = [40, 50, 62, 78, 100, 130]; // dislivello dello scivolo (m)
export const RAMP_LIP = [3, 6, 10, 16, 24, 34]; // altezza del dente sopra la banchisa (m)
export const RAMP_EXIT = [10, 14, 18, 22, 25, 28]; // angolo di uscita (gradi)
export const SLED_FRICTION = [0.12, 0.08, 0.055, 0.038, 0.026, 0.016]; // attrito radente
// a terra, dopo l'atterraggio: la neve frena più dello scivolo (la slitta buona aiuta ancora un po')
export const SNOW_BASE = 0.22;
export const SNOW_MUL = 1.5;
export const SNOW_DAMP = 0.35; // smorzamento proporzionale alla velocità (1/s)
export const SLED_DRAG = [1.3, 1.15, 1.0, 0.86, 0.74, 0.62]; // moltiplicatore della resistenza del corpo
// per ogni cosa che vola: portanza per v² e per radiante, resistenza propria, freno da paracadute (resistenza in
// più solo quando si scende: ombrello e parapendio cadono piano ma vanno piano)
export const WING_LIFT = [0.22, 0.24, 0.22, 0.26, 0.29, 0.28, 0.31, 0.34, 0.25, 0.37, 0.43];
export const WING_DRAG = [0.0005, 0.0006, 0.0012, 0.0007, 0.0016, 0.0008, 0.0009, 0.0007, 0.0004, 0.001, 0.0009];
export const WING_CHUTE = [0, 0, 0.12, 0, 0.06, 0, 0, 0, 0, 0, 0];
// come lo dice il negozio
export const WING_STYLE = ["plana un po'", "plana", "scende piano", "plana", "sale e galleggia", "plana bene", "plana forte", "plana lontanissimo", "velocissima", "vola da sola", "magica"];
export const PITCH_RATE = 2.6; // rad/s reali con la freccia premuta
export const BOOST_THRUST = [0, 26, 38, 54, 74, 100]; // m/s²
export const BOOST_FUEL = [0.6, 0.8, 1.1, 1.6, 2.2, 3]; // secondi reali di razzo
export const fuelOf = (lv: { razzi: number; carburante: number }) => (lv.razzi > 0 ? BOOST_FUEL[lv.carburante] : 0);

// paga a fine giornata: distanza, quota massima, velocità massima, durata del volo
export const PAY = {
  perMeter: 0.21,
  perAltitude: 0.3,
  perKmh: 0.12,
  perSecond: 0.9,
  perGag: 8, // ogni incontro nel cielo
  perBounce: 5, // ogni rimbalzo sulla neve
  stacco: 15, // stacco perfetto
};

// obiettivi a livelli: ognuno paga un premio una volta sola
export type StatKey = "dist" | "alt" | "kmh" | "time";
export type Goal = { stat: StatKey; value: number; reward: number };
const tiers = (stat: StatKey, values: number[], base: number): Goal[] =>
  values.map((value, i) => ({ stat, value, reward: Math.round((base * 0.7 * (1 + i * 1.5)) / 10) * 10 }));
export const GOALS: Goal[] = [
  ...tiers("dist", [100, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000], 60),
  ...tiers("alt", [10, 25, 50, 100, 200, 350, 500, 750, 1000], 60),
  ...tiers("kmh", [80, 120, 160, 200, 250, 300, 400, 500], 50),
  ...tiers("time", [8, 15, 25, 40, 60, 90, 120], 50),
];
export const STAT_LABEL: Record<StatKey, string> = { dist: "Distanza", alt: "Quota", kmh: "Velocità", time: "Durata" };
export const STAT_UNIT: Record<StatKey, string> = { dist: "m", alt: "m", kmh: "km/h", time: "s" };
export const goalId = (g: Goal) => `${g.stat}:${g.value}`;

// traguardi di distanza piantati nella neve
export const TARGETS = [100, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000, GOAL];
export const nextTarget = (best: number) => TARGETS.find((t) => t > best);

export function fish(pt: number): string {
  return `${String(Math.round(pt)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} 🐟`;
}

// ---------- missioni ----------
// Tre attive alla volta, in un ordine fisso che alterna i tipi e sale di livello: finita una, entra la prossima.
// Si contano dentro un volo solo (tranne "stacchi", che chiede stacchi perfetti di fila tra un volo e l'altro).
export type MissionKind = "pesci" | "serie" | "stacco" | "anelli" | "rimbalzi" | "oro" | "incontri" | "fila";
export type Mission = { id: string; kind: MissionKind; n: number; reward: number };
export type MissionStats = Record<MissionKind, number>;
const M_TIERS: Record<MissionKind, number[]> = {
  pesci: [3, 10, 20, 35, 55, 80, 110, 150],
  stacco: [1],
  serie: [5, 10, 15, 25, 40, 60],
  anelli: [1, 2, 3, 5, 7, 10],
  rimbalzi: [2, 3, 4, 6, 8],
  oro: [1, 2, 3, 5, 7],
  incontri: [1, 3, 5, 8, 12, 16],
  fila: [2, 3, 5, 8],
};
const M_REWARD = [25, 60, 130, 250, 420, 650, 950, 1300];
export const MISSIONS: Mission[] = (() => {
  const out: Mission[] = [];
  const kinds = Object.keys(M_TIERS) as MissionKind[];
  for (let t = 0; t < 8; t++)
    for (const k of kinds) {
      const n = M_TIERS[k][t];
      if (n === undefined) continue;
      // "stacchi di fila" parte dal secondo giro
      const tier = k === "fila" ? t + 1 : t;
      out.push({ id: `${k}:${n}`, kind: k, n, reward: M_REWARD[Math.min(tier, M_REWARD.length - 1)] });
    }
  return out;
})();
export function missionText(m: Mission): string {
  switch (m.kind) {
    case "pesci":
      return `Prendi ${m.n} pesci in un volo`;
    case "serie":
      return `Fai una serie di ${m.n} pesci`;
    case "stacco":
      return "Fai uno stacco perfetto";
    case "anelli":
      return m.n === 1 ? "Passa in un anello del vento" : `Passa in ${m.n} anelli del vento`;
    case "rimbalzi":
      return `Rimbalza ${m.n} volte sulla neve`;
    case "oro":
      return m.n === 1 ? "Prendi un pesce d'oro" : `Prendi ${m.n} pesci d'oro`;
    case "incontri":
      return m.n === 1 ? "Incontra qualcuno nel cielo" : `Incontra ${m.n} cose nel cielo`;
    case "fila":
      return `${m.n} stacchi perfetti di fila`;
  }
}
export const activeMissions = (done: string[]) => MISSIONS.filter((m) => !done.includes(m.id)).slice(0, 3);
