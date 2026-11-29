# Pinguino Volante

Gioco della serie "Videogiochi della mia infanzia". Lancia-e-potenzia: Pino, un pinguino con il berretto a righe e
gli occhialoni da aviatore, vuole volare fino alla Montagna dell'Aurora, alla fine del mondo (5.000 m), entro la notte
dell'aurora (giorno 31). Ogni volo è un giorno: giù dallo scivolo di ghiaccio con lo slittino, plana inclinandoti
(picchiare dà velocità, tirare su troppo fa stallare), accendi i razzi e lancia il krill nei nidi dei pulcini sugli igloo.

I pesci (distanza, quota, velocità, tempo in aria, pesciolini al volo, rimbalzi sulle foche, krill consegnato, tappe
nuove) si spendono nell'officina: scivolo (dal mucchietto di neve alla cima del Monte Brrr), ali (dalle pinne nude alle
ali dell'albatro, si vedono addosso a Pino), razzi, secchielli di krill, portafortuna (calamita + bonus). Lungo la
strada: le foche pigre, il pupazzo di ghiaccio, la stazione meteo, il lago gelato (si scivola), il ghiacciaio, due
tratti di mare aperto (veloce e piatto si rimbalza, sennò splash), l'arco di ghiaccio, la baia delle balene, il faro
dei ghiacci. Le foche fanno da trampolino, il vapore degli igloo e lo spruzzo delle balene spingono su, le stelle
polari ricaricano i razzi, gli skua frenano. Il cielo passa dal giorno polare al tramonto alla notte con l'aurora.
Progressi salvati in localStorage.

Canvas 2D, tutto disegnato nel codice (`src/rider.ts` per Pino, `src/scenery.ts` per il mondo), fisica in `src/sim.ts`
(scivolo, planata con stallo, rimbalzi, foche, acqua, scivolata), mondo deterministico in `src/world.ts`, numeri in
`src/config.ts`, musica (una marcetta originale in Re maggiore) ed effetti con Web Audio (`src/audio.ts`), classifica
condivisa della serie (`src/scores.ts`, GAME = pinguino-volante: distanza, quota massima, krill nei nidi).

```sh
bun run build   # dist/
bun run dev     # build + http://localhost:5195
bun run check   # typecheck
bun run tune    # pilota automatico: quanti voli servono per arrivare all'aurora
```

Comandi: frecce su/giù o W/S per inclinarsi, Spazio razzi, X krill, M audio, P pausa.
Telefono: tasti ▲▼, RAZZO e KRILL sullo schermo.

Materiali itch in `itch/` (`itch/shots.sh` rifà copertina e screenshot).

Fino a v05.1 questo repo era "Vola, Befana!" e poi "Pizza Volante" (`davide97g/pizza-volante`, il vecchio URL
reindirizza qui).

Licenze: nessun asset esterno (grafica, musica ed effetti generati nel codice).
Font da Google Fonts: Fredoka e Lilita One (SIL Open Font License).
