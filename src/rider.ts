// Pino, il pinguino che vuole volare: seduto sullo slittino, berretto a righe e occhialoni da aviatore.
// Slitta, ali e razzo cambiano con i potenziamenti. Disegnato nel codice (vettoriale).
// Guarda a destra (x avanti, y in giù). Unità: 40 = 1 metro. Il centro è il sedile dello slittino.

export const RIDER_UNIT = 40;
// quanto sta sopra il terreno il centro quando i pattini toccano (in metri)
export const RIDER_LIFT = 0.72;

export type Pose = {
  t: number;
  wind: number; // 0..1
  boost: boolean;
  sled: number; // livello della slitta (0..5)
  wing: number; // cosa per volare (indice del negozio, 0..10)
  rocket: number; // livello dei razzi (0..5)
  flying?: boolean;
  blink?: boolean;
  dizzy?: boolean;
};

const INK = "#0d1b2a";
const BACK = "#2c3e63"; // il dorso: blu ardesia, non nero
const BELLY = "#fbf6ea";
const ORANGE = "#ff9f1c";
function sf(g: CanvasRenderingContext2D, fill: string, w = 2.2) {
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = w;
  g.strokeStyle = INK;
  g.stroke();
}

function drawWings(g: CanvasRenderingContext2D, p: Pose, fl: number) {
  const w = p.wind;
  // disegni a mano solo per le 6 ali storiche: le cose nuove per volare usano la più simile
  switch ([0, 1, 2, 2, 4, 3, 4, 4, 3, 5, 5][p.wing] ?? 0) {
    case 1: {
      // sciarpa lunghissima a mantello
      g.beginPath();
      g.moveTo(-4, -28);
      g.quadraticCurveTo(-30 - w * 10, -40 + fl * 3, -62 - w * 14, -30 + fl * 6);
      g.lineTo(-58 - w * 12, -14 + fl * 5);
      g.quadraticCurveTo(-30, -18 + fl * 2, -6, -18);
      g.closePath();
      sf(g, "#e94f37");
      g.save();
      g.clip();
      g.strokeStyle = "#ffd166";
      g.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.moveTo(-14 - i * 11, -50);
        g.lineTo(-20 - i * 11, 0);
        g.stroke();
      }
      g.restore();
      break;
    }
    case 2: {
      // aquilone a rombi tenuto sopra la testa
      g.strokeStyle = INK;
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(4, -30);
      g.lineTo(-4, -78);
      g.stroke();
      g.beginPath();
      g.moveTo(-4, -104 + fl);
      g.lineTo(30, -82);
      g.lineTo(-4, -64);
      g.lineTo(-40, -84 + fl);
      g.closePath();
      sf(g, "#fbf6ea");
      g.save();
      g.clip();
      g.fillStyle = "#e94f37";
      g.fillRect(-4, -110, 40, 23);
      g.fillRect(-44, -87, 40, 26);
      g.restore();
      g.beginPath();
      g.moveTo(-4, -104 + fl);
      g.lineTo(-4, -64);
      g.moveTo(-40, -84 + fl);
      g.lineTo(30, -82);
      g.lineWidth = 1.4;
      g.stroke();
      // coda con i fiocchi
      g.beginPath();
      g.moveTo(-40, -84 + fl);
      g.quadraticCurveTo(-56, -76 + fl * 4, -70, -82 + fl * 6);
      g.stroke();
      for (const [x, y] of [[-52, -79], [-64, -80]]) {
        g.beginPath();
        g.ellipse(x, y + fl * 4, 3, 1.6, 0.4, 0, Math.PI * 2);
        sf(g, "#ffd166", 1);
      }
      break;
    }
    case 3: {
      // ali di tela cerata cucite alle pinne
      g.beginPath();
      g.moveTo(-6, -24);
      g.quadraticCurveTo(-30, -62 - fl * 4, -64, -58 - fl * 6);
      g.quadraticCurveTo(-48, -46, -50, -36 - fl * 2);
      g.quadraticCurveTo(-36, -30, -40, -20);
      g.quadraticCurveTo(-22, -18, -6, -14);
      g.closePath();
      sf(g, "#f1c453");
      g.strokeStyle = "#b07d1b";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-8, -22);
      g.lineTo(-56, -52 - fl * 5);
      g.moveTo(-8, -18);
      g.lineTo(-46, -32 - fl * 2);
      g.stroke();
      break;
    }
    case 4: {
      // deltaplano artico con i montanti
      g.strokeStyle = INK;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-6, -76);
      g.lineTo(-2, -30);
      g.moveTo(14, -76);
      g.lineTo(20, -26);
      g.moveTo(-2, -36);
      g.lineTo(20, -30);
      g.stroke();
      g.beginPath();
      g.moveTo(-66, -72 + fl * 0.5);
      g.quadraticCurveTo(0, -84, 66, -74);
      g.lineTo(10, -92);
      g.closePath();
      sf(g, "#5bc0eb");
      g.save();
      g.clip();
      g.fillStyle = "#fbf6ea";
      g.fillRect(-20, -96, 14, 30);
      g.fillRect(14, -96, 14, 30);
      g.restore();
      g.beginPath();
      g.moveTo(-66, -72 + fl * 0.5);
      g.quadraticCurveTo(0, -84, 66, -74);
      g.lineTo(10, -92);
      g.closePath();
      g.lineWidth = 2.2;
      g.stroke();
      break;
    }
    case 5: {
      // ali dell'albatro: lunghe, bianche, punte scure
      for (const k of [0.75, 1]) {
        const lift = k === 1 ? 0 : 6;
        g.beginPath();
        g.moveTo(-4, -26);
        g.quadraticCurveTo(-24, -64 - fl * 5 + lift, -82 * k, -70 * k - fl * 7 + lift);
        g.quadraticCurveTo(-60 * k, -50 * k + lift, -58 * k, -40 * k - fl * 2 + lift);
        g.quadraticCurveTo(-30, -26, -6, -16);
        g.closePath();
        sf(g, k === 1 ? "#fdfdfb" : "#e6edf3");
        if (k === 1) {
          g.save();
          g.clip();
          g.fillStyle = "#3a4a63";
          g.beginPath();
          g.moveTo(-90, -100);
          g.lineTo(-60, -80);
          g.lineTo(-56, -30);
          g.lineTo(-100, -30);
          g.fill();
          g.restore();
          g.beginPath();
          g.moveTo(-4, -26);
          g.quadraticCurveTo(-24, -64 - fl * 5, -82, -70 - fl * 7);
          g.quadraticCurveTo(-60, -50, -58, -40 - fl * 2);
          g.quadraticCurveTo(-30, -26, -6, -16);
          g.closePath();
          g.lineWidth = 2.2;
          g.strokeStyle = INK;
          g.stroke();
        }
      }
      break;
    }
  }
}

export function drawRider(g: CanvasRenderingContext2D, p: Pose) {
  const w = p.wind;
  const fl = Math.sin(p.t * 14) * (0.4 + w);
  const fl2 = Math.sin(p.t * 11 + 1.3) * (0.4 + w);
  g.lineJoin = "round";
  g.lineCap = "round";

  // --- ali dietro al corpo
  drawWings(g, p, fl);

  // --- sciarpa gialla al vento (tranne col mantello, che è già una sciarpa)
  if (p.wing !== 1) {
    g.beginPath();
    g.moveTo(-2, -28);
    g.quadraticCurveTo(-20 - w * 10, -30 + fl * 3, -36 - w * 16, -22 + fl2 * 6);
    g.lineTo(-32 - w * 14, -16 + fl2 * 5);
    g.quadraticCurveTo(-18 - w * 6, -22 + fl, 0, -22);
    sf(g, "#ffd166", 1.8);
  }

  // --- razzo sulla schiena
  if (p.rocket > 0) {
    const big = 1 + p.rocket * 0.08;
    const pairs = p.rocket >= 3 ? [-6, 6] : [0];
    for (const dy of pairs) {
      g.save();
      g.translate(-24, -12 + dy * big);
      g.scale(big, big);
      g.beginPath();
      g.roundRect(-16, -5, 22, 10, 4);
      sf(g, p.rocket >= 4 ? "#c7d3df" : p.rocket === 1 ? "#7fd1ae" : "#e94f37", 1.6);
      g.beginPath();
      g.moveTo(-16, -5);
      g.lineTo(-22, -7);
      g.lineTo(-22, 7);
      g.lineTo(-16, 5);
      sf(g, "#5b6b80", 1.4);
      if (p.rocket === 1) {
        // la bottiglia: tappo e etichetta
        g.fillStyle = "#fbf6ea";
        g.fillRect(-10, -5, 8, 10);
      } else {
        g.fillStyle = "#ffd166";
        g.fillRect(-6, -5, 3, 10);
      }
      g.restore();
    }
  }

  // --- slitta: dal vassoio di latta alla slitta cometa
  const SLED = ["#9aa5b5", "#b5793d", "#d1495b", "#2a6f97", "#5bc0eb", "#ffd166"];
  const sl = Math.max(0, Math.min(5, p.sled));
  g.beginPath();
  g.moveTo(-34, 30);
  g.lineTo(28, 30);
  g.quadraticCurveTo(42, 30, 40, 18);
  g.strokeStyle = INK;
  g.lineWidth = 5;
  g.stroke();
  g.strokeStyle = sl >= 3 ? "#e6eef5" : "#9fb3c8";
  g.lineWidth = 2.6;
  g.stroke();
  g.strokeStyle = INK;
  g.lineWidth = 2;
  g.beginPath();
  for (const x of [-26, 0, 22]) {
    g.moveTo(x, 18);
    g.lineTo(x, 29);
  }
  g.stroke();
  g.beginPath();
  if (sl >= 2) {
    // carena affusolata: il muso fende l'aria
    g.moveTo(-38, 19);
    g.lineTo(-36, 11);
    g.lineTo(18, 9);
    g.quadraticCurveTo(38 + sl * 2, 11, 40 + sl * 2, 17);
    g.lineTo(28, 19);
    g.closePath();
  } else g.roundRect(-36, 12, 66, 7, 3);
  sf(g, SLED[sl], 2);
  g.fillStyle = "rgba(255,255,255,0.35)";
  g.fillRect(-32, 13.5, 50, 1.6);
  if (sl === 5) {
    // scia di stelline della slitta cometa
    g.fillStyle = "#fff3b0";
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(-42 - i * 7, 16 + Math.sin(p.t * 10 + i) * 2, 1.6 - i * 0.4, 0, Math.PI * 2);
      g.fill();
    }
  }

  // --- piedi arancioni puntati avanti
  g.beginPath();
  g.ellipse(20, 9, 8, 3.4, 0.1, 0, Math.PI * 2);
  sf(g, ORANGE, 1.6);

  // --- corpo a uovo
  g.beginPath();
  g.ellipse(0, -10, 20, 23, 0, 0, Math.PI * 2);
  sf(g, BACK);
  // pancia
  g.beginPath();
  g.ellipse(7, -6, 13, 18, -0.1, 0, Math.PI * 2);
  g.fillStyle = BELLY;
  g.fill();

  // --- pinna davanti: sbatte se vola senza ali vere, sennò stringe il telaio
  g.save();
  g.translate(-2, -18);
  const flap = p.wing === 0 && p.flying ? Math.sin(p.t * 30) * 0.7 : p.wing >= 2 ? -0.9 : 0.15 * Math.sin(p.t * 3);
  g.rotate(flap - 0.3);
  g.beginPath();
  g.moveTo(0, -4);
  g.quadraticCurveTo(-8, 4, -24, 10);
  g.quadraticCurveTo(-8, 10, 2, 6);
  g.closePath();
  sf(g, BACK, 1.8);
  g.restore();

  // --- testa
  g.save();
  g.translate(6, -38);
  g.beginPath();
  g.arc(0, 0, 14, 0, Math.PI * 2);
  sf(g, BACK);
  // mascherina chiara del muso
  g.beginPath();
  g.ellipse(5, 3, 8.5, 8, 0, 0, Math.PI * 2);
  g.fillStyle = BELLY;
  g.fill();
  // guanciotte
  g.fillStyle = "rgba(255,140,140,0.55)";
  g.beginPath();
  g.ellipse(6, 7, 3, 1.8, 0, 0, Math.PI * 2);
  g.fill();
  // becco
  g.beginPath();
  g.moveTo(11, -1);
  g.quadraticCurveTo(24, 1, 25, 4);
  g.quadraticCurveTo(18, 6, 11, 5);
  g.closePath();
  sf(g, ORANGE, 1.6);
  g.beginPath();
  g.moveTo(12, 2.4);
  g.lineTo(22, 3.6);
  g.lineWidth = 1;
  g.stroke();
  // occhio
  if (p.dizzy) {
    g.strokeStyle = INK;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(5, -4);
    g.lineTo(9, 0);
    g.moveTo(9, -4);
    g.lineTo(5, 0);
    g.stroke();
  } else if (p.blink) {
    g.strokeStyle = INK;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(4.5, -1.5);
    g.quadraticCurveTo(7, 0, 9.5, -1.5);
    g.stroke();
  } else {
    g.beginPath();
    g.ellipse(7, -2, 2.6, 3.2, 0, 0, Math.PI * 2);
    g.fillStyle = INK;
    g.fill();
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(7.8, -3.2, 1, 0, Math.PI * 2);
    g.fill();
  }
  // berretto a righe con il pompon
  g.beginPath();
  g.moveTo(-14, -2);
  g.quadraticCurveTo(-14, -17, 0, -17);
  g.quadraticCurveTo(12, -17, 13, -6);
  g.closePath();
  sf(g, "#5bc0eb", 2);
  g.save();
  g.clip();
  g.fillStyle = "#fbf6ea";
  for (const y of [-14, -9]) g.fillRect(-16, y, 32, 2.6);
  g.restore();
  g.beginPath();
  g.roundRect(-15, -5, 29, 5, 2.5);
  sf(g, "#2a6f97", 1.6);
  const pomX = -10 - w * 4;
  const pomY = -18 + fl * 0.8;
  g.beginPath();
  g.arc(pomX, pomY, 4, 0, Math.PI * 2);
  sf(g, "#fbf6ea", 1.6);
  // occhialoni da aviatore alzati sul berretto
  g.beginPath();
  g.arc(2, -9, 3.6, 0, Math.PI * 2);
  sf(g, "#9be7ff", 1.5);
  g.beginPath();
  g.arc(9, -8, 3.2, 0, Math.PI * 2);
  sf(g, "#9be7ff", 1.5);
  g.fillStyle = "rgba(255,255,255,0.8)";
  g.fillRect(0.5, -11, 1.6, 1.6);
  g.restore();

  // fiammata del razzo
  if (p.boost && p.rocket > 0) {
    const fx = -24 - 22 * (1 + p.rocket * 0.08);
    const len = 22 + p.rocket * 4 + Math.sin(p.t * 40) * 4;
    const r = g.createRadialGradient(fx, -12, 0, fx, -12, len);
    r.addColorStop(0, "rgba(255,250,210,0.95)");
    r.addColorStop(0.35, "rgba(120,220,255,0.6)");
    r.addColorStop(1, "rgba(80,140,255,0)");
    g.fillStyle = r;
    g.beginPath();
    g.ellipse(fx - len * 0.5, -12, len, len * 0.45, 0, 0, Math.PI * 2);
    g.fill();
  }
}
