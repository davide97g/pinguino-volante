// Numeri del gioco: potenziamenti, tappe del viaggio, guadagni.
// Le unità sono metri e secondi; il denaro sono i pesci.

export const G = 9.8;
export const TIME_SCALE = 2.2; // il gioco gira più veloce del tempo reale: run brevi, velocità vere
export const GOAL = 6000; // il traguardo finale: si vola fin qui

export type UpKey = "rampa" | "slitta" | "ali" | "razzi" | "carburante";

export type Level = { name: string; desc: string; cost: number };
export type Upgrade = { key: UpKey; title: string; levels: Level[] };

export const UPGRADES: Upgrade[] = [
  {
    key: "rampa",
    title: "Scivolo",
    levels: [
      { name: "Mucchietto di neve", desc: "Due passi di pancia e via.", cost: 0 },
      { name: "Collinetta gelata", desc: "Lisciata a colpi di pinna. Più slancio.", cost: 40 },
      { name: "Scivolo di ghiaccio", desc: "Lucido come uno specchio.", cost: 160 },
      { name: "Trampolino del ghiacciaio", desc: "Si sente il vento già in cima.", cost: 450 },
      { name: "Parete dell'iceberg", desc: "Giù a capofitto da un iceberg intero.", cost: 1100 },
      { name: "Cima del Monte Brrr", desc: "Più in alto ci sono solo le nuvole.", cost: 2400 },
    ],
  },
  {
    key: "slitta",
    title: "Slitta",
    levels: [
      { name: "Vassoio di latta", desc: "Gratta sul ghiaccio e frena nel vento.", cost: 0 },
      { name: "Slittino di legno", desc: "Pattini incerati. Scivola meglio.", cost: 45 },
      { name: "Bob a goccia", desc: "Muso affusolato, meno attrito d'aria.", cost: 180 },
      { name: "Slitta da corsa", desc: "Pattini d'acciaio lucidati a specchio.", cost: 480 },
      { name: "Siluro artico", desc: "Carenato come un pesce. Fende il vento.", cost: 1150 },
      { name: "Slitta cometa", desc: "Leggera come un fiocco, veloce come un lampo.", cost: 2500 },
    ],
  },
  {
    key: "ali",
    title: "Ali",
    levels: [
      { name: "Pinne e basta", desc: "Si sbattono forte. Plana come un sasso.", cost: 0 },
      { name: "Sciarpa a mantello", desc: "La sciarpa della nonna, aperta al vento.", cost: 50 },
      { name: "Aquilone a rombi", desc: "Trovato impigliato in una boa.", cost: 190 },
      { name: "Ali di tela cerata", desc: "Cucite con le pinne. Quasi vere.", cost: 500 },
      { name: "Deltaplano artico", desc: "Telaio d'alluminio, tela blu ghiaccio.", cost: 1200 },
      { name: "Ali dell'albatro", desc: "Prestate da un amico. Volano da sole.", cost: 2600 },
    ],
  },
  {
    key: "razzi",
    title: "Razzi",
    levels: [
      { name: "Niente razzi", desc: "Si vola solo di planata.", cost: 0 },
      { name: "Bottiglia frizzante", desc: "Agitata bene: una spinta gentile.", cost: 70 },
      { name: "Razzetto di latta", desc: "Fischia, fuma, spinge.", cost: 240 },
      { name: "Doppio razzo", desc: "Uno per lato, spinta doppia.", cost: 600 },
      { name: "Motore a getto", desc: "Ruggisce come una tempesta.", cost: 1400 },
      { name: "Razzo polare", desc: "Una spinta che non finisce più.", cost: 2900 },
    ],
  },
  {
    key: "carburante",
    title: "Carburante",
    levels: [
      { name: "Un goccio", desc: "Basta per un colpo di tosse del razzo.", cost: 0 },
      { name: "Borraccia", desc: "Un po' di spinta in più.", cost: 60 },
      { name: "Tanica", desc: "Il razzo resta acceso più a lungo.", cost: 220 },
      { name: "Bidone", desc: "Pesante, ma dura tanto.", cost: 540 },
      { name: "Serbatoio", desc: "Spinta per mezzo volo.", cost: 1250 },
      { name: "Serbatoio polare", desc: "Si spegne quando lo dici tu.", cost: 2700 },
    ],
  },
];

export type Levels = Record<UpKey, number>;

// statistiche per livello
export const RAMP_DROP = [9, 15, 23, 36, 52, 72]; // dislivello dello scivolo (m)
export const RAMP_EXIT = [8, 10, 12, 14, 16, 18]; // angolo di uscita (gradi)
export const SLED_FRICTION = [0.06, 0.045, 0.035, 0.025, 0.017, 0.01]; // attrito sullo scivolo e a terra
export const SLED_DRAG = [1.25, 1.1, 0.95, 0.82, 0.7, 0.58]; // moltiplicatore della resistenza dell'aria
export const WING_LIFT = [0.024, 0.029, 0.034, 0.039, 0.045, 0.052]; // rotazione della velocità per m/s
export const WING_DRAG = [0.0028, 0.0021, 0.00155, 0.00115, 0.0008, 0.00055]; // resistenza base
export const WING_PITCH = [1.7, 1.85, 2.0, 2.15, 2.3, 2.5]; // rad/s
export const BOOST_THRUST = [0, 9, 11, 13, 16, 20]; // m/s²
export const BOOST_FUEL = [0.5, 0.9, 1.3, 1.8, 2.4, 3.2]; // secondi
export const fuelOf = (lv: { razzi: number; carburante: number }) => (lv.razzi > 0 ? BOOST_FUEL[lv.carburante] : 0);

// guadagni (pesci) a fine volo: distanza, quota massima, velocità massima
export const PAY = {
  perMeter: 0.3,
  perAltitude: 0.6, // per metro di quota massima sopra il terreno
  perKmh: 0.25, // per km/h di velocità massima
};

// traguardi di distanza: l'ultimo chiude il gioco
export const TARGETS = [100, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000, GOAL];
export const nextTarget = (best: number) => TARGETS.find((t) => t > best);

export function fish(pt: number): string {
  return `${String(Math.round(pt)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} 🐟`;
}
