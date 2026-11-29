// Numeri del gioco: potenziamenti, tappe del viaggio, guadagni.
// Le unità sono metri e secondi; il denaro sono i pesci.

export const G = 9.8;
export const TIME_SCALE = 2.2; // il gioco gira più veloce del tempo reale: run brevi, velocità vere
export const GOAL = 5000; // la Montagna dell'Aurora

export type UpKey = "rampa" | "ali" | "razzi" | "krill" | "sasso";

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
      { name: "Bottiglia frizzante", desc: "Agitata bene: una spinta breve.", cost: 70 },
      { name: "Razzetto di latta", desc: "Fischia, fuma, spinge.", cost: 240 },
      { name: "Doppio razzo", desc: "Uno per lato, spinta lunga.", cost: 600 },
      { name: "Motore a getto", desc: "Rubato a un gatto delle nevi.", cost: 1400 },
      { name: "Razzo polare", desc: "Fino all'aurora e oltre.", cost: 2900 },
    ],
  },
  {
    key: "krill",
    title: "Secchielli",
    levels: [
      { name: "Nessun secchiello", desc: "Compra secchielli di krill per i pulcini.", cost: 0 },
      { name: "2 secchielli", desc: "Lanciali nei nidi sugli igloo: dentro = pesci a palate.", cost: 30 },
      { name: "3 secchielli", desc: "Un pulcino affamato in più.", cost: 110 },
      { name: "4 secchielli", desc: "Krill fresco di giornata.", cost: 300 },
      { name: "6 secchielli", desc: "Mezza colonia sfamata.", cost: 650 },
      { name: "8 secchielli", desc: "Pulcini sazi fino a primavera.", cost: 1300 },
    ],
  },
  {
    key: "sasso",
    title: "Portafortuna",
    levels: [
      { name: "Pinne vuote", desc: "Nessun potere, solo freddo.", cost: 0 },
      { name: "Sassolino liscio", desc: "Attira i pesci vicini. +10% pesci.", cost: 60 },
      { name: "Ciottolo lucido", desc: "Calamita più forte. +20% pesci.", cost: 220 },
      { name: "Sasso a cuore", desc: "Pesci da lontano. +30% pesci.", cost: 520 },
      { name: "Geode di ghiaccio", desc: "Attira tutto. +45% pesci.", cost: 1150 },
      { name: "La pietra del nonno", desc: "Ha visto l'aurora. +60% pesci.", cost: 2200 },
    ],
  },
];

export type Levels = Record<UpKey, number>;

// statistiche per livello
export const RAMP_DROP = [9, 15, 23, 36, 52, 72]; // dislivello dello scivolo (m)
export const RAMP_EXIT = [8, 10, 12, 14, 16, 18]; // angolo di uscita (gradi)
export const WING_LIFT = [0.024, 0.029, 0.034, 0.039, 0.045, 0.052]; // rotazione della velocità per m/s
export const WING_DRAG = [0.0028, 0.0021, 0.00155, 0.00115, 0.0008, 0.00055]; // resistenza base
export const WING_PITCH = [1.7, 1.85, 2.0, 2.15, 2.3, 2.5]; // rad/s
export const BOOST_THRUST = [0, 9, 11, 13, 16, 20]; // m/s²
export const BOOST_FUEL = [0, 0.9, 1.3, 1.8, 2.4, 3.2]; // secondi
export const BUCKETS = [0, 2, 3, 4, 6, 8];
export const MAGNET = [0, 3, 5, 8, 11, 15]; // raggio (m)
export const BONUS = [0, 0.1, 0.2, 0.3, 0.45, 0.6];

// guadagni (pesci)
export const PAY = {
  perMeter: 0.22,
  perAltitude: 0.45, // per metro di quota massima sopra il terreno
  perKmh: 0.18, // per km/h di velocità massima
  perSecond: 1.2, // per secondo in aria
  fish: 2, // pesciolino preso al volo
  nest: 30, // krill nel nido
  igloo: 8, // krill sull'igloo
  seal: 6, // rimbalzo su una foca
};

// tappe del viaggio: bonus la prima volta che le superi
export type Milestone = { x: number; name: string; bonus: number };
export const MILESTONES: Milestone[] = [
  { x: 150, name: "Le foche pigre", bonus: 15 },
  { x: 400, name: "Il pupazzo di ghiaccio", bonus: 30 },
  { x: 800, name: "La stazione meteo", bonus: 60 },
  { x: 1300, name: "Il lago gelato", bonus: 100 },
  { x: 2000, name: "Il ghiacciaio", bonus: 150 },
  { x: 2800, name: "L'arco di ghiaccio", bonus: 220 },
  { x: 3600, name: "La baia delle balene", bonus: 300 },
  { x: 4300, name: "Il faro dei ghiacci", bonus: 400 },
  { x: GOAL, name: "La Montagna dell'Aurora", bonus: 0 },
];

// calendario: ogni volo è un giorno; l'aurora si accende la notte del giorno 31
export const DEADLINE = 31;
export function dateOf(run: number): string {
  return `giorno ${run}`;
}
export function dayLabel(run: number): string {
  return `Giorno ${run}`;
}

// obiettivo del giorno: la prossima tappa oltre il record
export function dailyGoal(best: number): Milestone | undefined {
  return MILESTONES.find((m) => m.x > best);
}

export function fish(pt: number): string {
  return `${String(Math.round(pt)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} 🐟`;
}
