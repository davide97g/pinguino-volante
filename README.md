# Pinguino Volante

Gioco della serie "Videogiochi della mia infanzia". Lancia-e-potenzia nello stile dei giochi di lancio Flash:
Pino, un pinguino col berretto a righe e gli occhialoni, vuole volare. Ogni giorno un lancio: giù dallo scivolo in
cima al dirupo, poi sopra la banchisa piatta. Le frecce ruotano Pino e lui resta inclinato dove lo lasci: picchiare
dà velocità, tirare su la trasforma in quota, oltre ~17° d'incidenza stalla. Spazio accende i razzi, che spingono
dove punta il becco. Toccata la neve rimbalza e scivola (radente va più lontano, di becco è un tonfo); sulla neve la slitta frena forte e si ferma in un paio di secondi. L'aria si fa rada salendo: lassù si va
fortissimo. Il cielo è pieno di gag per fasce di quota (`src/sky.ts`): gabbiani, albatri, nuvole, biplano con lo
striscione, mongolfiera, jet, pallone sonda, UFO, satellite. Traguardo: 6.000 m.

Per volare (11 oggetti, `WING_*` in `src/config.ts`): si parte con l'aereo di carta, poi sciarpa a mantello, ombrello
della nonna e parapendio (frenano la discesa, `WING_CHUTE`), aquilone, ali di tela cerata, deltaplano, aliante di
balsa, tuta alare (poca portanza, velocissima), ali dell'albatro, ali dell'aurora. Ognuno ha il suo sprite e il suo
aggancio a Pino (`RIG` in `src/sprite-rider.ts`).

A fine giornata si incassano pesci per distanza, quota massima, velocità massima e durata del volo, più i premi degli
obiettivi a livelli (distanza, quota, velocità, durata, ognuno pagato una volta). Il negozio ha cinque categorie a
schede (Scivolo, Slitta, Per volare, Razzi, Carburante) con tutti gli oggetti visibili: si compra quello che si vuole e
Pino usa il migliore. Menù con "Come si gioca", tre vignette di storia al primo giorno. Progressi in localStorage.

Canvas 2D. Sprite (Pino in tre pose, slitte, alianti, razzi, carburante, scivoli) generati con Codex image gen su
fondo magenta (`art/prompt.md`, fogli in `art/raw/`, non versionati) e ritagliati da `tools/cut-art.py`
(`uv run --with pillow --with numpy python tools/cut-art.py`) in `art/out/` + `manifest.json`; `src/art.ts` li carica,
`src/sprite-rider.ts` compone Pino. Senza sprite il gioco ripiega sui disegni vettoriali di `src/rider.ts`.
Fisica in `src/sim.ts` (portanza lineare fino allo stallo poi lastra piatta, resistenza indotta, razzi, rimbalzi),
numeri in `src/config.ts`, paesaggio in `src/scenery.ts`, musica ed effetti Web Audio (`src/audio.ts`), classifica
condivisa (`src/scores.ts`, GAME = pinguino-volante).

```sh
bun run build   # dist/
bun run dev     # build + http://localhost:5195
bun run check   # typecheck
bun run tune    # pilota automatico: quanti giorni servono per il traguardo finale
```

Comandi: ◀▶ o ▲▼ (anche WASD) ruotano Pino, Spazio razzi, M audio, P pausa. Negozio: 1-6 schede, ←→ e Invio.
Telefono: tasti ▲▼ e RAZZO sullo schermo.

Materiali itch in `itch/` (`itch/shots.sh` rifà copertina e screenshot).

Fino a v05.1 questo repo era "Vola, Befana!" e poi "Pizza Volante" (`davide97g/pizza-volante`, il vecchio URL
reindirizza qui).

Licenze: grafica generata per questo gioco (Codex image gen) o disegnata nel codice; musica ed effetti generati nel codice.
Font da Google Fonts: Fredoka e Lilita One (SIL Open Font License).
