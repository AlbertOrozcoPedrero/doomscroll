/**
 * The pictures of the shop's offers that aren't a card:
 *   assets/packs/parcel.webp          the object pack: originals/shop/parcel.png (drawn on flat green), cut out and with the
 *                                     stickers' white border and dark edge round it
 *   assets/packs/parcel-{open,front,tape}.webp  the same picture, for its opening (BoxOpen)
 *   assets/characters/blur/<id>.webp  the characters' faces, too blurred to know who: the ones asking to follow you in the
 *                                     friend pack (they're nobody in particular, and never the friends inside)
 *   assets/posts-blur/<id>.webp       a post of each character, too blurred to know which: the pile of the feed pack (random ones,
 *                                     never the posts inside: PackOffer's offerSeed)
 * then writes src/components/offerArt.generated.ts.
 *
 *   npx tsx scripts/offer-art.ts
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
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

/** `px` (RGBA, with room round it) as a sticker: a white border and a dark edge round its shape */
async function sticker(px: Buffer, w: number, h: number, white = WHITE, edge = EDGE) {
  const mask = Float32Array.from({ length: w * h }, (_, i) => px[i * 4 + 3] / 255);
  const inner = grow(mask, w, h, white);
  const outer = grow(mask, w, h, white + edge);
  const out = Buffer.alloc(w * h * 4);
  const ink = [0x1a, 0x14, 0x26];
  for (let i = 0; i < w * h; i++) {
    for (let c = 0; c < 3; c++) {
      const under = ink[c] * (1 - inner[i]) + 255 * inner[i];
      out[i * 4 + c] = Math.round(under * (1 - mask[i]) + px[i * 4 + c] * mask[i]);
    }
    out[i * 4 + 3] = Math.round(outer[i] * 255);
  }
  return out;
}

/** The box in its picture (px of the original): the line between its top and its front, its top, and the tape */
const FRONT = 222;
const TOP = '158,86 1094,86 1184,216 66,216';
const TAPE = '558,75 701,75 721,225 720,350 716,390 629,417 535,417 535,225';
const TAPE_BOX = { left: 533, top: 73, width: 190, height: 346 };
/** the inside, seen through the top: the sides, and the back wall in a hard shadow */
const INSIDE = `<polygon points="${TOP}" fill="#4a2a12"/><polygon points="158,86 250,216 66,216" fill="#8a5628"/><polygon points="1094,86 1000,216 1184,216" fill="#5f3817"/><polygon points="158,86 1094,86 1070,120 182,120" fill="#6b4019"/>
  <rect x="548" y="70" width="162" height="17" fill="#120802"/><path d="M158 86L250 216M1094 86L1000 216" stroke="#120802" stroke-width="5" fill="none"/><polygon points="${TOP}" fill="none" stroke="#120802" stroke-width="7" stroke-linejoin="round"/>`;
const svg = (w: number, h: number, body: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);

/** The parcel closed; open (the same picture: no tape, and its top is the way in); that one's front alone, for what comes out from behind it; and its tape */
async function parcel() {
  const src = await sharp('originals/shop/parcel.png').removeAlpha().png().toBuffer();
  const { data, info } = await sharp(src).raw().toBuffer({ resolveWithObject: true });
  const [W, H] = [info.width, info.height];
  // (what's green is out, in all of them alike: they lie exactly over each other)
  const alpha = Uint8Array.from({ length: W * H }, (_, i) => {
    const green = data[i * 3 + 1] - Math.max(data[i * 3], data[i * 3 + 2]);
    return Math.round(255 * Math.max(0, Math.min(1, (110 - green) / 70)));
  });
  const cut = (rgb: Buffer, from = 0) => {
    const out = Buffer.alloc(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const [r, g, b] = [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
      out.set([r, Math.min(g, Math.max(r, b)), b, i >= from * W ? alpha[i] : 0], i * 4);
    }
    return out;
  };
  let [x0, y0, x1, y1] = [W, H, 0, 0];
  alpha.forEach((a, i) => {
    if (a < 128) return;
    [x0, x1] = [Math.min(x0, i % W), Math.max(x1, i % W)];
    [y0, y1] = [Math.min(y0, Math.floor(i / W)), Math.max(y1, Math.floor(i / W))];
  });
  const pad = WHITE + EDGE + 2;
  const k = (SIDE - pad * 2) / (x1 - x0 + 1);
  const size = { w: SIDE, h: Math.round((y1 - y0 + 1) * k) + pad * 2 };
  const small = (rgba: Buffer) => sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
    .resize(size.w - pad * 2, size.h - pad * 2, { fit: 'fill' }).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).raw().toBuffer();
  const save = (px: Buffer, w: number, h: number, name: string) => sharp(px, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 88 }).toFile(`assets/packs/${name}.webp`);

  await save(await sticker(await small(cut(data)), size.w, size.h), size.w, size.h, 'parcel');

  // open: cardboard from beside the tape over the tape, and the inside over the top
  const patch = await sharp(src).extract({ left: 292, top: 214, width: 194, height: 214 }).png().toBuffer();
  const opened = await sharp(src).composite([{ input: patch, left: 532, top: 214 }, { input: svg(W, H, INSIDE), left: 0, top: 0 }]).removeAlpha().raw().toBuffer();
  const open = await sticker(await small(cut(opened)), size.w, size.h);
  await save(open, size.w, size.h, 'parcel-open');
  const line = Math.round((FRONT - y0) * k) + pad;
  const front = Buffer.from(open);
  front.fill(0, 0, line * size.w * 4);
  await save(front, size.w, size.h, 'parcel-front');

  // the tape, a sticker of its own
  const t = { w: Math.round(TAPE_BOX.width * k), h: Math.round(TAPE_BOX.height * k) };
  const room = 10;
  const strip = await sharp(src).ensureAlpha().composite([{ input: svg(W, H, `<polygon points="${TAPE}"/>`), blend: 'dest-in' }]).png().toBuffer();
  const tape = await sharp(await sharp(strip).extract(TAPE_BOX).toBuffer())
    .resize(t.w, t.h, { fit: 'fill' }).extend({ top: room, bottom: room, left: room, right: room, background: { r: 0, g: 0, b: 0, alpha: 0 } }).raw().toBuffer();
  await save(await sticker(tape, t.w + room * 2, t.h + room * 2, 5, 3), t.w + room * 2, t.h + room * 2, 'parcel-tape');
  const part = (n: number, of: number) => (n / of).toFixed(4);
  return {
    shape: part(size.w, size.h),
    line: part(line, size.h),
    tape: `{ x: ${part((TAPE_BOX.left - x0) * k + pad - room, size.w)}, y: ${part((TAPE_BOX.top - y0) * k + pad - room, size.h)}, w: ${part(t.w + room * 2, size.w)}, h: ${part(t.h + room * 2, size.h)} }`,
  };
}

/** A post of this character's: the first of theirs that's drawn */
function postOf(id: string): string {
  for (let n = 1; n < 60; n++)
    for (const dir of ['fitness', 'pets', 'food', 'travel', 'boys']) if (existsSync(`originals/posts/${dir}/${id}-${n}.webp`)) return `originals/posts/${dir}/${id}-${n}.webp`;
  throw new Error(`no post of ${id}`);
}

async function main() {
  mkdirSync('assets/posts-blur', { recursive: true });
  await Promise.all(PLAYABLE.map((c) => sharp(postOf(c.id)).resize(120, 156, { fit: 'cover' }).blur(8).webp({ quality: 80 }).toFile(`assets/posts-blur/${c.id}.webp`)));
  mkdirSync('assets/characters/blur', { recursive: true });
  const size = await parcel();
  await Promise.all(PLAYABLE.map((c) => sharp(`assets/characters/tile/${c.id}.webp`).extract({ left: 10, top: 20, width: 180, height: 180 }).resize(96, 96).blur(5.5).webp({ quality: 80 }).toFile(`assets/characters/blur/${c.id}.webp`)));
  writeFileSync('src/components/offerArt.generated.ts', `// Made by scripts/offer-art.ts: don't edit.
/** the object pack's parcel, and its shape (width / height) */
export const PARCEL: number = require('../../assets/packs/parcel.webp');
export const PARCEL_SHAPE = ${size.shape};
/** the same one open (its tape off), its front alone, and the tape; how far down its front starts, and where the tape was (parts of it) */
export const PARCEL_OPEN: number = require('../../assets/packs/parcel-open.webp');
export const PARCEL_FRONT: number = require('../../assets/packs/parcel-front.webp');
export const PARCEL_TAPE: number = require('../../assets/packs/parcel-tape.webp');
export const PARCEL_LINE = ${size.line};
export const PARCEL_TAPE_AT = ${size.tape};
/** the characters' faces, too blurred to know who */
export const BLURRED: number[] = [
${PLAYABLE.map((c) => `  require('../../assets/characters/blur/${c.id}.webp'),`).join('\n')}
];
/** a post of each character's, too blurred to know which */
export const BLURRED_POSTS: { who: string; art: number }[] = [
${PLAYABLE.map((c) => `  { who: '${c.id}', art: require('../../assets/posts-blur/${c.id}.webp') },`).join('\n')}
];
`);
}
main();
