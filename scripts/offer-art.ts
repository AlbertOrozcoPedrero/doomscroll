/**
 * The pictures of the shop's offers that aren't a card:
 *   assets/packs/parcel.webp          the object pack: originals/shop/parcel.png (drawn on flat green), cut out and with the
 *                                     stickers' white border and dark edge round it
 *   assets/characters/blur/<id>.webp  the characters' faces, too blurred to know who: the ones asking to follow you in the
 *                                     friend pack (they're nobody in particular, and never the friends inside)
 * then writes src/components/offerArt.generated.ts.
 *
 *   npx tsx scripts/offer-art.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { PLAYABLE } from '../src/game/characters';

const SIDE = 480;
/** the border and the edge, in px of the finished picture (shown at about a third of its size) */
const WHITE = 10;
const EDGE = 7;

/** `mask` (0-255) grown by `r` px, its edge smooth */
function grow(mask: Float32Array, w: number, h: number, r: number) {
  const out = new Float32Array(w * h);
  const reach = Math.ceil(r + 1);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let best = 0;
      for (let dy = -reach; dy <= reach && best < 1; dy++)
        for (let dx = -reach; dx <= reach && best < 1; dx++) {
          const m = mask[(y + dy) * w + x + dx];
          if (y + dy < 0 || y + dy >= h || x + dx < 0 || x + dx >= w || !m) continue;
          best = Math.max(best, Math.min(1, m * Math.max(0, Math.min(1, r + 1 - Math.hypot(dx, dy)))));
        }
      out[y * w + x] = best;
    }
  return out;
}

async function parcel() {
  const src = sharp('originals/shop/parcel.png').removeAlpha();
  const { data, info } = await src.raw().toBuffer({ resolveWithObject: true });
  const cut = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0; i < info.width * info.height; i++) {
    const [r, g, b] = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
    const green = g - Math.max(r, b);
    cut[i * 4] = r;
    cut[i * 4 + 1] = Math.min(g, Math.max(r, b));
    cut[i * 4 + 2] = b;
    cut[i * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, (110 - green) / 70)));
  }
  const pad = WHITE + EDGE + 2;
  const box = await sharp(cut, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
  const { data: px, info: at } = await sharp(await sharp(box).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 40 }).toBuffer())
    .resize(SIDE - pad * 2, SIDE - pad * 2, { fit: 'inside' }).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .raw().toBuffer({ resolveWithObject: true });
  const [w, h] = [at.width, at.height];
  const mask = Float32Array.from({ length: w * h }, (_, i) => px[i * 4 + 3] / 255);
  const white = grow(mask, w, h, WHITE);
  const edge = grow(mask, w, h, WHITE + EDGE);
  const out = Buffer.alloc(w * h * 4);
  const ink = [0x1a, 0x14, 0x26];
  for (let i = 0; i < w * h; i++) {
    for (let c = 0; c < 3; c++) {
      const under = ink[c] * (1 - white[i]) + 255 * white[i];
      out[i * 4 + c] = Math.round(under * (1 - mask[i]) + px[i * 4 + c] * mask[i]);
    }
    out[i * 4 + 3] = Math.round(edge[i] * 255);
  }
  await sharp(out, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 88 }).toFile('assets/packs/parcel.webp');
  return { w, h };
}

async function main() {
  mkdirSync('assets/characters/blur', { recursive: true });
  const size = await parcel();
  await Promise.all(PLAYABLE.map((c) => sharp(`assets/characters/tile/${c.id}.webp`).extract({ left: 10, top: 20, width: 180, height: 180 }).resize(96, 96).blur(5.5).webp({ quality: 80 }).toFile(`assets/characters/blur/${c.id}.webp`)));
  writeFileSync('src/components/offerArt.generated.ts', `// Made by scripts/offer-art.ts: don't edit.
/** the object pack's parcel, and its shape (width / height) */
export const PARCEL: number = require('../../assets/packs/parcel.webp');
export const PARCEL_SHAPE = ${(size.w / size.h).toFixed(4)};
/** the characters' faces, too blurred to know who */
export const BLURRED: number[] = [
${PLAYABLE.map((c) => `  require('../../assets/characters/blur/${c.id}.webp'),`).join('\n')}
];
`);
}
main();
