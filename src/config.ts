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
      { name: "Collinetta gelata", desc: "Lisciata a colpi di pinna.", cost: 40 },
      { name: "Scivolo di ghiaccio", desc: "Lucido come uno specchio.", cost: 350 },
      { name: "Trampolino del ghiacciaio", desc: "Si sente il vento già in cima.", cost: 1050 },
      { name: "Parete dell'iceberg", desc: "Giù a capofitto da un iceberg intero.", cost: 3500 },
      { name: "Cima del Monte Brrr", desc: "Più in alto ci sono solo le nuvole.", cost: 7450 },
    ],
  },
  {
    key: "slitta",
    title: "Slitta",
    blurb: "Meno attrito sullo scivolo e sulla neve, meno resistenza dell'aria.",
    items: [
      { name: "Vassoio di latta", desc: "Gratta sul ghiaccio e frena nel vento.", cost: 0 },
      { name: "Slittino di legno", desc: "Pattini incerati. Scivola meglio.", cost: 35 },
      { name: "Bob a goccia", desc: "Muso affusolato, meno attrito d'aria.", cost: 240 },
      { name: "Slitta da corsa", desc: "Pattini d'acciaio lucidati a specchio.", cost: 950 },
      { name: "Siluro artico", desc: "Carenato come un pesce. Fende il vento.", cost: 2950 },
      { name: "Slitta cometa", desc: "Leggera come un fiocco, veloce come un lampo.", cost: 6400 },
    ],
  },
  {
    key: "ali",
    title: "Alianti",
    blurb: "Più portanza: si plana più a lungo e si risale meglio.",
    items: [
      { name: "Pinne e basta", desc: "Si sbattono forte. Plana come un sasso.", cost: 0 },
      { name: "Sciarpa a mantello", desc: "La sciarpa della nonna, aperta al vento.", cost: 50 },
      { name: "Aquilone a rombi", desc: "Trovato impigliato in una boa.", cost: 400 },
      { name: "Ali di tela cerata", desc: "Cucite con le pinne. Quasi vere.", cost: 1250 },
      { name: "Deltaplano artico", desc: "Telaio d'alluminio, tela blu ghiaccio.", cost: 4050 },
      { name: "Ali dell'albatro", desc: "Prestate da un amico. Volano da sole.", cost: 8500 },
    ],
  },
  {
    key: "razzi",
    title: "Razzi",
    blurb: "Spinta dove punta il becco. Spazio per accenderli.",
    items: [
      { name: "Niente razzi", desc: "Si vola solo di planata.", cost: 0 },
      { name: "Bottiglia frizzante", desc: "Agitata bene: una spinta gentile.", cost: 110 },
      { name: "Razzetto di latta", desc: "Fischia, fuma, spinge.", cost: 900 },
      { name: "Doppio razzo", desc: "Uno per lato, spinta doppia.", cost: 2900 },
      { name: "Motore a getto", desc: "Ruggisce come una tempesta.", cost: 6700 },
      { name: "Razzo polare", desc: "Punta in su e sali e sali.", cost: 13700 },
    ],
  },
  {
    key: "carburante",
    title: "Carburante",
    blurb: "Quanti secondi restano accesi i razzi.",
    items: [
      { name: "Un goccio", desc: "Un colpo di tosse del razzo.", cost: 0 },
      { name: "Borraccia", desc: "Un po' di spinta in più.", cost: 70 },
      { name: "Tanica", desc: "Il razzo resta acceso più a lungo.", cost: 650 },
      { name: "Bidone", desc: "Pesante, ma dura tanto.", cost: 1650 },
      { name: "Serbatoio", desc: "Spinta per mezzo volo.", cost: 5050 },
      { name: "Serbatoio polare", desc: "Si spegne quando lo dici tu.", cost: 10650 },
    ],
  },
];
// nome storico usato altrove
export const UPGRADES = SHOP;

export type Levels = Record<UpKey, number>;

// statistiche per oggetto
export const RAMP_DROP = [10, 20, 34, 55, 85, 130]; // dislivello dello scivolo (m)
export const RAMP_LIP = [3, 6, 10, 16, 24, 34]; // altezza del dente sopra la banchisa (m)
export const RAMP_EXIT = [10, 14, 18, 22, 25, 28]; // angolo di uscita (gradi)
export const SLED_FRICTION = [0.12, 0.08, 0.055, 0.038, 0.026, 0.016]; // attrito radente
export const SLED_DRAG = [1.3, 1.15, 1.0, 0.86, 0.74, 0.62]; // moltiplicatore della resistenza del corpo
export const WING_LIFT = [0.045, 0.085, 0.13, 0.18, 0.24, 0.31]; // portanza per v² e per radiante
export const WING_DRAG = [0.0004, 0.0006, 0.0007, 0.0008, 0.0009, 0.001]; // resistenza propria dell'ala
export const PITCH_RATE = 2.6; // rad/s reali con la freccia premuta
export const BOOST_THRUST = [0, 26, 38, 54, 74, 100]; // m/s²
export const BOOST_FUEL = [0.6, 0.8, 1.1, 1.6, 2.2, 3]; // secondi reali di razzo
export const fuelOf = (lv: { razzi: number; carburante: number }) => (lv.razzi > 0 ? BOOST_FUEL[lv.carburante] : 0);

// paga a fine giornata: distanza, quota massima, velocità massima, durata del volo
export const PAY = {
  perMeter: 0.35,
  perAltitude: 0.5,
  perKmh: 0.2,
  perSecond: 1.5,
  perGag: 8, // ogni incontro nel cielo
};

// obiettivi a livelli: ognuno paga un premio una volta sola
export type StatKey = "dist" | "alt" | "kmh" | "time";
export type Goal = { stat: StatKey; value: number; reward: number };
const tiers = (stat: StatKey, values: number[], base: number): Goal[] =>
  values.map((value, i) => ({ stat, value, reward: Math.round((base * (1 + i * 1.5)) / 10) * 10 }));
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
