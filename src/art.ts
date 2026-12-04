// Sprite generati (Codex image gen, ritagliati da tools/cut-art.py): art/manifest.json elenca i file per gruppo.
// Se mancano il gioco usa i disegni vettoriali di rider.ts e le icone SVG.
export type ArtKey = "pino" | "rampa" | "slitta" | "ali" | "razzi" | "carburante" | "cielo" | "nuvole" | "montagne" | "storia" | "sciarpa";
export type Sprite = { img: HTMLImageElement; w: number; h: number };

export const ART: Partial<Record<ArtKey, (string | null)[]>> = {};
export const SPR: Partial<Record<ArtKey, (Sprite | null)[]>> = {};

function img(src: string): Promise<Sprite | null> {
  return new Promise((res) => {
    const i = new Image();
    i.onload = () => res({ img: i, w: i.naturalWidth, h: i.naturalHeight });
    i.onerror = () => res(null);
    i.src = src;
  });
}

export async function loadArt() {
  try {
    const r = await fetch("art/manifest.json", { cache: "no-cache" });
    if (!r.ok) return;
    const m = (await r.json()) as Partial<Record<ArtKey, (string | null)[]>>;
    await Promise.all(
      (Object.keys(m) as ArtKey[]).map(async (k) => {
        const list = m[k]!.map((f) => (f ? `art/${f}` : null));
        ART[k] = list;
        SPR[k] = await Promise.all(list.map((u) => (u ? img(u) : Promise.resolve(null))));
      }),
    );
  } catch {
    /* niente sprite: si disegna a mano */
  }
}
