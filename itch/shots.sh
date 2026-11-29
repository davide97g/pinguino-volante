#!/usr/bin/env bash
# Copertina itch (630x500) + screenshot (960x720), audio muto. Usa agent-browser sulla build locale.
# Uscita: itch/cover.png, itch/out/screenshots/*.png
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="$PWD/itch/out/screenshots"
mkdir -p "$OUT"
bun run build >/dev/null
bunx serve dist -l 5196 >/dev/null 2>&1 &
SRV=$!
ab() { agent-browser --namespace pinguino-volante --session pinguino-volante "$@" >/dev/null; }
trap 'kill $SRV 2>/dev/null; ab close || true' EXIT
until curl -s -o /dev/null localhost:5196/; do sleep 0.5; done
URL=http://localhost:5196/

# salvataggio a metà partita: razzi, slitta da corsa e deltaplano
MID='{"money":2600,"lv":{"rampa":3,"slitta":3,"ali":4,"razzi":3,"carburante":3},"run":14,"best":1840,"bestAlt":150,"bestKmh":480,"bestTime":40,"goals":["dist:100","dist:250","dist:500","dist:750","dist:1000","dist:1500","alt:10","alt:25","alt:50","alt:100","kmh:80","kmh:120","kmh:160","kmh:200","time:8","time:15","time:25"],"won":false,"wonRun":0,"playTime":600}'
# fine partita: tutto al massimo, in alto fino al cielo notturno
END='{"money":300,"lv":{"rampa":5,"slitta":5,"ali":5,"razzi":5,"carburante":5},"run":21,"best":5900,"bestAlt":1300,"bestKmh":1000,"bestTime":90,"goals":[],"won":false,"wonRun":0,"playTime":1300}'
# pilota automatico: razzi col becco in su (UP = assetto), poi plana
auto() { echo "(() => { const held = {}; const key = (k, on) => { if (!!held[k] === on) return; held[k] = on; window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { key: k })); };
  setInterval(() => { const { f, state } = __game(); if (state !== 'fly') return; const t = f.fuel > 0 ? $1 : (f.vy > 0 ? 0.25 : 0.05);
  key('ArrowUp', f.th < t - 0.04); key('ArrowDown', f.th > t + 0.04); key(' ', f.fuel > 0 && f.phase === 'air'); }, 30); return 1; })()"; }
abq() { agent-browser --namespace pinguino-volante --session pinguino-volante eval "$1" 2>/dev/null; }

# copertina: solo logo e Pino sopra la scena
ab set viewport 630 500
ab open $URL
ab eval 'localStorage.clear(); localStorage.setItem("pinguino-volante-muted","1"); 1'
ab open "${URL}?wing=5"
sleep 2.5
ab eval 'const s=document.createElement("style"); s.textContent="#corner,.tag,.cta,#title-board{display:none!important} .logo{margin-top:18px!important} .logo .a{font-size:58px!important} .logo .b{font-size:116px!important}"; document.head.append(s); document.activeElement.blur(); 1'
sleep 0.6
ab screenshot "$PWD/itch/cover.png"

ab set viewport 960 720
ab open "${URL}?wing=2"
sleep 2
ab eval 'document.getElementById("title-board").style.display="none"; document.activeElement.blur(); 1'
ab screenshot "$OUT/01-titolo.png"

ab eval "localStorage.setItem('pinguino-volante-v3', '$MID'); 1"
ab open $URL
sleep 1.5
ab click '#play'
sleep 1
ab click '[data-t="ali"]'
sleep 0.5
ab screenshot "$OUT/03-negozio.png"
ab eval "$(auto 0.55)"
ab press Space
sleep 0.8
ab press Space
until [ "$(abq '__game().f.y > 300 || __game().state !== "fly"')" = "true" ]; do sleep 0.3; done
ab screenshot "$OUT/02-volo.png"

# in alto, con tutto al massimo: cielo notturno, jet e UFO
ab eval "localStorage.setItem('pinguino-volante-v3', '$END'); 1"
ab open $URL
sleep 1.5
ab click '#play'
sleep 0.8
ab eval "$(auto 1.1)"
ab press Space
sleep 0.8
ab press Space
until [ "$(abq '__game().f.y > 2000 || __game().state !== "fly"')" = "true" ]; do sleep 0.3; done
ab screenshot "$OUT/04-in-alto.png"
ls "$OUT"
