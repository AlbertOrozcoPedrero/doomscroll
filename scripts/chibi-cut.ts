/**
 * Cuts a girl's chibi mood sheet (post-art-prompt.md Part 5: a 3×3 grid on white) into 9 transparent WebPs:
 * assets/girls/chibi/<girl>/<mood>.webp. The white connected to the sheet's edge becomes transparent (the
 * chibis' dark outline keeps white clothes and eyes inside); the 9 biggest patches are her bodies (by grid
 * cell) and every small patch (sparkles, hearts, tears) goes with the nearest body; each is made a sticker
 * (white border, faint shadow).
 *
 *   npx tsx scripts/chibi-cut.ts reports/incoming/more/freya-chibi.jpg [more sheets…]
 */
import path from 'path';
import { mkdirSync } from 'fs';
import sharp from 'sharp';

export const CHIBI_MOODS = ['hello', 'tease', 'win', 'excited', 'jackpot', 'bust', 'thanks', 'flirty', 'goodnight'] as const;
const BOYS = process.argv.includes('--boys'); // the boys' go to assets/boys/chibi
const OUT = path.join(__dirname, '..', 'assets', BOYS ? 'boys' : 'girls', 'chibi');
const SIZE = 384; // longest side of each chibi
const WHITE = 232; // a pixel this light in every channel counts as background (if it touches the outside)

const SPECK = 40; // a drawn patch smaller than this (in pixels) is a speck, not part of her
const BORDER = 12; // the sticker's white border, in sheet pixels
const PAD = BORDER + 10; // room around the chibi for the border and its shadow
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

/**
 * A sticker: a thick white border around the drawing (its shape grown by BORDER, from a distance map, with a
 * soft 1 px edge) and a faint shadow a little below it. Takes and returns a raw RGBA buffer.
 */
function sticker(src: Buffer, W: number, H: number): Buffer {
  const BIG = 1e9;
  const d = new Float64Array(W * H);
  for (let i = 0; i < W * H; i++) d[i] = src[i * 4 + 3] > 40 ? 0 : BIG;
  // two-pass chamfer distance (1, √2) to the nearest drawn pixel
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let v = d[i];
    if (x > 0) v = Math.min(v, d[i - 1] + 1);
    if (y > 0) { v = Math.min(v, d[i - W] + 1); if (x > 0) v = Math.min(v, d[i - W - 1] + Math.SQRT2); if (x < W - 1) v = Math.min(v, d[i - W + 1] + Math.SQRT2); }
    d[i] = v;
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x; let v = d[i];
    if (x < W - 1) v = Math.min(v, d[i + 1] + 1);
    if (y < H - 1) { v = Math.min(v, d[i + W] + 1); if (x < W - 1) v = Math.min(v, d[i + W + 1] + Math.SQRT2); if (x > 0) v = Math.min(v, d[i + W - 1] + Math.SQRT2); }
    d[i] = v;
  }
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const white = clamp(BORDER + 0.5 - d[i]); // the border's coverage
    const up = y >= SHADOW_DY ? d[i - SHADOW_DY * W] : BIG;
    const shade = 0.3 * clamp((BORDER + SHADOW_BLUR - up) / SHADOW_BLUR);
    const a = src[i * 4 + 3] / 255;
    // art over white over shadow
    const baseA = white + shade * (1 - white);
    const outA = a + baseA * (1 - a);
    for (let c = 0; c < 3; c++) {
      const base = baseA ? (255 * white + SHADOW_RGB[c] * shade * (1 - white)) / baseA : 0;
      out[i * 4 + c] = outA ? Math.round((src[i * 4 + c] * a + base * baseA * (1 - a)) / outA) : 0;
    }
    out[i * 4 + 3] = Math.round(outA * 255);
  }
  return out;
}
const SHADOW_DY = 4;
const SHADOW_BLUR = 5;
const SHADOW_RGB = [20, 10, 40];

async function cut(file: string) {
  const girl = path.basename(file).replace(/-chibi\.\w+$/, '');
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const px = (i: number) => data[i * 4] >= WHITE && data[i * 4 + 1] >= WHITE && data[i * 4 + 2] >= WHITE;
  // flood fill the background from the edges
  const bg = new Uint8Array(W * H);
  const stack: number[] = [];
  for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
  while (stack.length) {
    const i = stack.pop()!;
    if (bg[i] || !px(i)) continue;
    bg[i] = 1;
    const x = i % W, y = (i / W) | 0;
    if (x > 0) stack.push(i - 1);
    if (x < W - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - W);
    if (y < H - 1) stack.push(i + W);
  }
  // the drawn patches: specks (JPEG noise) become background; every other patch gets a label
  const label = new Int32Array(W * H).fill(-1);
  const comps: { px: number[]; x0: number; y0: number; x1: number; y1: number }[] = [];
  for (let s0 = 0; s0 < W * H; s0++) {
    if (bg[s0] || label[s0] >= 0) continue;
    const pxs: number[] = [s0]; label[s0] = comps.length;
    for (let k = 0; k < pxs.length; k++) {
      const i = pxs[k], x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && !bg[j] && label[j] < 0) { label[j] = comps.length; pxs.push(j); }
    }
    if (pxs.length < SPECK) { for (const i of pxs) { bg[i] = 1; label[i] = -2; } continue; }
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (const i of pxs) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    comps.push({ px: pxs, x0, y0, x1, y1 });
  }
  // soften the edge: background next to the drawing fades instead of a hard cut
  for (let i = 0; i < W * H; i++) {
    if (bg[i]) { data[i * 4 + 3] = 0; continue; }
    const x = i % W, y = (i / W) | 0;
    const nb = (x > 0 && bg[i - 1]) || (x < W - 1 && bg[i + 1]) || (y > 0 && bg[i - W]) || (y < H - 1 && bg[i + W]);
    if (nb) { const light = Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]); if (light > 200) data[i * 4 + 3] = Math.round(255 * (255 - light) / 55); }
  }
  // the 9 chibis: the biggest patches are bodies, each in the cell of the grid its middle is in; every
  // other patch (a sparkle, a heart, a tear, a hand drawn apart) goes with the body nearest to it
  const cellOf = (x: number, y: number) => Math.min(2, Math.floor((y / H) * 3)) * 3 + Math.min(2, Math.floor((x / W) * 3));
  const BODY = (W * H) / 9 / 25;
  const gap = (a: (typeof comps)[0], b: (typeof comps)[0]) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1));
  const bodies = comps.filter((c) => c.px.length >= BODY);
  const owner = comps.map((c) => {
    const body = c.px.length >= BODY ? c : bodies.reduce((best, b) => (gap(c, b) < gap(c, best) ? b : best), bodies[0]);
    return cellOf((body.x0 + body.x1) / 2, (body.y0 + body.y1) / 2);
  });
  mkdirSync(path.join(OUT, girl), { recursive: true });
  for (let m = 0; m < 9; m++) {
    const mine = comps.filter((_, k) => owner[k] === m);
    if (!mine.length) { console.warn(`${girl} ${CHIBI_MOODS[m]}: empty cell`); continue; }
    const left = Math.min(...mine.map((c) => c.x0)), top = Math.min(...mine.map((c) => c.y0));
    const w = Math.max(...mine.map((c) => c.x1)) - left + 1, h = Math.max(...mine.map((c) => c.y1)) - top + 1;
    // her patches only (a neighbour's patch inside this box stays out)
    const art = Buffer.alloc((w + 2 * PAD) * (h + 2 * PAD) * 4);
    const sw = w + 2 * PAD, sh = h + 2 * PAD;
    for (const c of mine) for (const i of c.px) {
      const x = i % W, y = (i / W) | 0, o = ((y - top + PAD) * sw + (x - left + PAD)) * 4;
      data.copy(art, o, i * 4, i * 4 + 4);
    }
    const out = path.join(OUT, girl, `${CHIBI_MOODS[m]}.webp`);
    await sharp(sticker(art, sw, sh), { raw: { width: sw, height: sh, channels: 4 } }).resize(SIZE, SIZE, { fit: 'inside' }).webp({ quality: 88, alphaQuality: 100, effort: 6 }).toFile(out);
    console.log(out.replace(path.join(__dirname, '..') + '/', ''), `${w}x${h}`);
  }
}

(async () => {
  const files = process.argv.slice(2).filter((a) => a !== '--boys');
  if (!files.length) { console.error('usage: chibi-cut.ts <girl>-chibi.jpg …'); process.exit(1); }
  for (const f of files) await cut(f);
})();
