# Ritaglia i fogli di sprite generati (fondo magenta) in PNG trasparenti singoli + art/out/manifest.json.
# uv run --with pillow --with numpy python tools/cut-art.py
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / "art"
RAW, OUT = ROOT / "raw", ROOT / "out"
OUT.mkdir(exist_ok=True)
# foglio -> (chiave nel gioco, primo indice): le ali e i razzi partono da 1 (lo 0 è "niente")
SHEETS = {"penguin": ("pino", 0), "sleds": ("slitta", 0), "wings": ("ali", 1), "rockets": ("razzi", 1), "fuel": ("carburante", 0), "ramps": ("rampa", 0), "sky": ("cielo", 0), "clouds": ("nuvole", 0), "wings2": ("volo", 0), "mountains": ("montagne", 0), "wings3": ("ali3", 0), "scarf-neck": ("sciarpa", 0)}
# quanti oggetti per riga in ogni foglio
LAYOUT = {"penguin": [3], "sleds": [3, 3], "wings": [3, 2], "rockets": [3, 2], "fuel": [3, 3], "ramps": [3, 3], "sky": [3, 3, 3], "clouds": [2, 2], "wings2": [3, 3], "mountains": [1], "wings3": [5, 4], "scarf-neck": [1]}
MAXW = 420
MAXW_KEY = {"montagne": 1600}  # lato massimo dello sprite esportato

def key(a):
    rgb = a[..., :3].astype(np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    # quanto è magenta: rosso e blu alti, verde basso
    mag = np.minimum(r, b) - g
    alpha = np.clip((200 - mag) / 90, 0, 1)  # mag>=200 trasparente, <=110 pieno
    # despill: togli la dominante magenta sui bordi
    spill = np.clip(np.minimum(r, b) - g, 0, None) * (1 - alpha)
    rgb[..., 0] -= spill * 0.8
    rgb[..., 2] -= spill * 0.8
    out = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
    return out

def spans(mask1d, gap):
    idx = np.where(mask1d)[0]
    if not len(idx):
        return []
    out, s, p = [], idx[0], idx[0]
    for i in idx[1:]:
        if i - p > gap:
            out.append((s, p + 1)); s = i
        p = i
    out.append((s, p + 1))
    return out

manifest = {}
for sheet, (k, first) in SHEETS.items():
    f = RAW / f"{sheet}.png"
    if not f.exists():
        print("manca", f); continue
    a = key(np.array(Image.open(f).convert("RGB")))
    solid = a[..., 3] > 40
    # righe: le (n-1) strisce orizzontali vuote più larghe, come per le colonne
    nr = len(LAYOUT[sheet])
    occr = solid.sum(1) > 2
    ys_ = np.where(occr)[0]
    emr = [e for e in spans(~occr, 1) if e[0] > ys_[0] and e[1] <= ys_[-1]]
    emr = sorted(sorted(emr, key=lambda e: e[1] - e[0])[-(nr - 1):]) if nr > 1 else []
    edr = [ys_[0]] + [y for e in emr for y in e] + [ys_[-1] + 1]
    rows = [(edr[i], edr[i + 1]) for i in range(0, len(edr), 2)]
    if len(rows) != len(LAYOUT[sheet]):
        print(sheet, "righe trovate", len(rows), file=sys.stderr)
    items = []
    for (y0, y1) in rows:
        n = LAYOUT[sheet][len(items) and min(len(LAYOUT[sheet]) - 1, rows.index((y0, y1)))]
        occ = solid[y0:y1].sum(0) > 1
        xs = np.where(occ)[0]
        # i tagli: le n-1 strisce vuote più larghe tra il primo e l'ultimo pixel pieno
        empty = [e for e in spans(~occ, 1) if e[0] > xs[0] and e[1] <= xs[-1]]
        empty = sorted(sorted(empty, key=lambda e: e[1] - e[0])[-(n - 1):]) if n > 1 else []
        edges = [xs[0]] + [x for e in empty for x in e] + [xs[-1] + 1]
        cols = [(edges[i], edges[i + 1]) for i in range(0, len(edges), 2)]
        for (x0, x1) in cols:
            sub = solid[y0:y1, x0:x1]
            if not sub.any():
                print(sheet, "colonna vuota", y0, y1, x0, x1, empty, file=sys.stderr); continue
            ys = np.where(sub.any(1))[0]
            items.append((y0 + ys[0], y0 + ys[-1] + 1, x0, x1))
    names = []
    for i, (y0, y1, x0, x1) in enumerate(items):
        p = 6
        crop = Image.fromarray(a[max(0, y0 - p):y1 + p, max(0, x0 - p):x1 + p])
        s = min(1, MAXW_KEY.get(k, MAXW) / max(crop.size))
        if s < 1:
            crop = crop.resize((round(crop.width * s), round(crop.height * s)), Image.LANCZOS)
        name = f"{k}-{first + i}.png"
        crop.save(OUT / name, optimize=True)
        names.append(name)
    manifest[k] = [None] * first + names
    print(sheet, len(items), "sprite")
# le cose per volare nell'ordine del negozio: wings.png (vecchie ali-1..5) e wings2.png (volo-0..5) mescolate
if "ali" in manifest and "volo" in manifest:
    a, v = manifest["ali"], manifest.pop("volo")
    # aereo di carta, sciarpa, ombrello, aquilone, parapendio, tela cerata, deltaplano, balsa, tuta alare, albatro, aurora
    manifest["ali"] = [v[0], a[1], v[1], a[2], v[2], a[3], a[4], v[3], v[4], a[5], v[5]]
# v12: cose per volare senza cinghie, rifatte sul pinguino di Adelia (wings3.png); ombrello e tuta alare restano
if "ali" in manifest and "ali3" in manifest:
    a, n = manifest["ali"], manifest.pop("ali3")
    # aereo, coda della sciarpa, ombrello, aquilone, parapendio, tela cerata, deltaplano, balsa, tuta alare, albatro, aurora
    manifest["ali"] = [n[0], n[1], a[2], n[2], n[3], n[4], n[5], n[6], a[8], n[7], n[8]]
# vignette della storia (illustrazioni intere, niente magenta): jpg larghi 960
story = []
for n in ["story-1", "story-2", "story-3", "story-4", "story-win"]:
    f = RAW / f"{n}.png"
    if not f.exists():
        print("manca", f); continue
    im = Image.open(f).convert("RGB")
    im = im.resize((960, round(im.height * 960 / im.width)), Image.LANCZOS)
    im.save(OUT / f"{n}.jpg", quality=84, optimize=True)
    story.append(f"{n}.jpg")
if story:
    manifest["storia"] = story
json.dump(manifest, open(OUT / "manifest.json", "w"), indent=1)
