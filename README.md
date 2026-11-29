# Pinguino Volante

Gioco della serie "Videogiochi della mia infanzia". Lancia-e-potenzia: Pino, un pinguino con il berretto a righe e
gli occhialoni da aviatore, vuole volare. Ogni volo è un tentativo: giù dallo scivolo di ghiaccio con lo slittino,
plana sopra il pendio innevato e la banchisa inclinandoti (picchiare dà velocità, tirare su troppo fa stallare),
accendi i razzi. Una sola ambientazione, uno solo scopo: volare lontano, fino al traguardo finale di 6.000 m.

Ogni volo paga in pesci per distanza, quota massima e velocità massima. I pesci si spendono nell'officina, solo in
attrezzatura da volo: scivolo (dislivello e angolo), slitta (attrito e aerodinamica), ali, razzi (spinta),
carburante (secondi di razzo). Ali, slitta e razzi si vedono addosso a Pino. L'officina mostra i record (distanza,
quota, velocità) e la scala dei traguardi (100 m … 6.000 m), piantati come paletti nella neve. Raggiunto il
traguardo finale compare il pannello di vittoria, e si può continuare a volare. Progressi in localStorage.

Canvas 2D, tutto disegnato nel codice (`src/rider.ts` per Pino, `src/scenery.ts` per il paesaggio), fisica in
`src/sim.ts` (scivolo, planata con stallo, razzi, rimbalzi e scivolata), terreno deterministico in `src/world.ts`,
numeri in `src/config.ts`, musica (una marcetta originale in Re maggiore) ed effetti con Web Audio (`src/audio.ts`),
classifica condivisa della serie (`src/scores.ts`, GAME = pinguino-volante: distanza, quota massima, velocità).

```sh
bun run build   # dist/
bun run dev     # build + http://localhost:5195
bun run check   # typecheck
bun run tune    # pilota automatico: quanti voli servono per il traguardo finale
```

Comandi: frecce su/giù o W/S per inclinarsi, Spazio razzi, M audio, P pausa.
Telefono: tasti ▲▼ e RAZZO sullo schermo.

Materiali itch in `itch/` (`itch/shots.sh` rifà copertina e screenshot).

Fino a v05.1 questo repo era "Vola, Befana!" e poi "Pizza Volante" (`davide97g/pizza-volante`, il vecchio URL
reindirizza qui).

Licenze: nessun asset esterno (grafica, musica ed effetti generati nel codice).
Font da Google Fonts: Fredoka e Lilita One (SIL Open Font License).
