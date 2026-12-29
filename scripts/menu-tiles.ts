/**
 * Builds the main menu's wall (assets/menu/wall.webp, and wall.json: where each card is).
 *
 *   npx tsx scripts/menu-tiles.ts
 *
 * Made of the game's own art, as stickers (Sticker.tsx: white border, dark ring, hard shadow) on the screens' violet with
 * manga dots:
 *   - post:    a girl's post, with her face, her account and the heart / share / save buttons. Every girl is on it.
 *   - friend:  a friend's picture, round
 *   - object:  an object's product picture, square
 * 3 columns of 7 posts and 3 others, each column wraps (they're all as tall as the tile), so it repeats in both
 * directions. Seeded: same output every run. New art: run it again.
 */
import fs from 'fs';
import path from 'path';
import sharp, { type Sharp } from 'sharp';
import { GIFT_GIRLS } from '../src/game/girls';
import { hash, mulberry32 } from '../src/game/rng';
import { IconName, PATHS } from '../src/components/iconPaths';

const ROOT = path.join(__dirname, '..');
const INK = '#1a1426'; // AnimeText INK
const PINK = '#ff3d7f'; // Sticker S.pink

// ---- geometry (points; the tile is shown at the screen's width) ----
const TILE_W = 390;
const COLS = 3;
const PITCH = TILE_W / COLS;
const CARD_W = 112;
const POST_H = 168; // the posts' pictures are 2:3
const GAP = 20;
const POSTS = 7;
const OTHERS = 3;
const TILE_H = POSTS * (POST_H + GAP) + OTHERS * (CARD_W + GAP);
/** each column starts somewhere else */
const PHASE = [0, 0.36, 0.71];
const SCALE = 2;

const rng = mulberry32(hash('menu-wall', 7));
const shuffle = <T,>(a: readonly T[]) => {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const png64 = async (img: Sharp) => `data:image/png;base64,${(await img.png().toBuffer()).toString('base64')}`;
/** a picture, cut to w × h points */
const data = (file: string, w: number, h: number) => png64(sharp(path.join(ROOT, file)).resize(w * SCALE, h * SCALE, { fit: 'cover' }));

type Girl = (typeof GIFT_GIRLS)[number];
type Slot = { kind: 'post'; girl: Girl; pic: string } | { kind: 'friend' | 'object'; pic: string };

// ---- the cards ----
/** a girl's pictures, in a random order */
const pics = Object.fromEntries(
  GIFT_GIRLS.map((g) => [g.id, shuffle(fs.readdirSync(path.join(ROOT, 'originals/posts', g.category)).filter((f) => new RegExp(`^${g.id}-\\d+\\.webp$`).test(f)))]),
);
const panels = (dir: string) => shuffle(fs.readdirSync(path.join(ROOT, 'assets', dir)).filter((f) => f.endsWith('.webp') && !f.endsWith('.off.webp')).map((f) => `assets/${dir}/${f}`));
const friends = panels('friend-panels');
const objects = panels('object-panels');

/** Where the others are in a column: never next to each other (the column wraps) */
const PLACES = [[1, 4, 8], [2, 5, 9], [0, 3, 6]];
/** (round the column: nobody next to somebody of her category, or herself) */
const fits = (col: Girl[]) => col.every((g, i) => g.category !== col[(i + 1) % col.length].category);
let deal: Girl[][];
do {
  // every girl once, some twice (never in the same column)
  const all = [...shuffle(GIFT_GIRLS), ...shuffle(GIFT_GIRLS).slice(0, COLS * POSTS - GIFT_GIRLS.length)];
  deal = Array.from({ length: COLS }, (_, c) => all.slice(c * POSTS, (c + 1) * POSTS));
} while (!deal.every((col) => fits(col) && new Set(col.map((g) => g.id)).size === POSTS));

const columns: Slot[][] = deal.map((girls, c) => {
  const left = [...girls];
  return Array.from({ length: POSTS + OTHERS }, (_, k): Slot => {
    const at = PLACES[c].indexOf(k);
    if (at >= 0) return (at + c) % 2 ? { kind: 'object', pic: objects.pop()! } : { kind: 'friend', pic: friends.pop()! };
    const girl = left.shift()!;
    return { kind: 'post', girl, pic: `originals/posts/${girl.category}/${pics[girl.id].pop()}` };
  });
});

// ---- drawing ----
/** her face, cropped from her cut-out as in the game (GirlFace.tsx, which a script can't import) */
const FACES = fs.readFileSync(path.join(ROOT, 'src/components/GirlFace.tsx'), 'utf8');
const FACE = 18;
async function face(id: string) {
  const [cx, cy, w] = FACES.match(new RegExp(`${id}: \\{.*face: \\[(\\d+), (\\d+), (\\d+)\\]`))!.slice(1).map(Number);
  const r = Math.round(w / 0.9 / 2);
  // (room round it, for a face at the edge of its picture)
  const cut = await sharp(path.join(ROOT, `assets/girls/${id}.png`)).extend({ top: r, bottom: r, left: r, right: r, background: '#2c2645' }).png().toBuffer();
  return png64(sharp(cut).extract({ left: cx, top: cy, width: r * 2, height: r * 2 }).flatten({ background: '#2c2645' }).resize(FACE * SCALE));
}
/** a line of text in the game's font, as a picture (`h` points tall, with its width) */
async function words(text: string, size: number) {
  const { data: buf, info } = await sharp({
    text: { text: `<span foreground="white">${text}</span>`, font: `Rounded Mplus 1c ExtraBold ${size}`, fontfile: path.join(ROOT, 'node_modules/@expo-google-fonts/m-plus-rounded-1c/800ExtraBold/MPLUSRounded1c_800ExtraBold.ttf'), rgba: true, dpi: 72 * SCALE },
  }).png().toBuffer({ resolveWithObject: true });
  return { src: `data:image/png;base64,${buf.toString('base64')}`, w: info.width / SCALE, h: info.height / SCALE };
}

const icon = (n: IconName, x: number, y: number, on = false) =>
  `<g transform="translate(${x} ${y}) scale(${15 / 24})" stroke-linecap="round" stroke-linejoin="round"><path d="${PATHS[n]}" fill="none" stroke="${INK}" stroke-width="6"/><path d="${PATHS[n]}" fill="${on ? PINK : 'none'}" stroke="#fff" stroke-width="2.4"/></g>`;

let uid = 0;
/** a card: the ring and its hard shadow, the white border, the picture */
async function draw(s: Slot, x: number, y: number, h: number, liked: boolean) {
  const id = `c${uid++}`;
  const w = CARD_W;
  const r = s.kind === 'friend' ? w / 2 : 17;
  const box = (out: number, dy: number, fill: string) => `<rect x="${-out}" y="${dy - out}" width="${w + 2 * out}" height="${h + 2 * out}" rx="${r + out}" fill="${fill}"/>`;
  let over = '';
  if (s.kind === 'post') {
    const at = await words(`@${s.girl.handle}`, 8.5);
    over = `<rect y="${h * 0.6}" width="${w}" height="${h * 0.4}" fill="url(#shade)"/>
      ${icon('heart', w - 23, 80, liked)}${icon('share', w - 23, 101)}${icon('bookmark', w - 23, 122)}
      <circle cx="17" cy="${h - 17}" r="${FACE / 2 + 1.5}" fill="#fff"/><clipPath id="${id}f"><circle cx="17" cy="${h - 17}" r="${FACE / 2}"/></clipPath>
      <image href="${await face(s.girl.id)}" x="8" y="${h - 26}" width="${FACE}" height="${FACE}" clip-path="url(#${id}f)"/>
      <image href="${at.src}" x="31" y="${h - 17 - at.h / 2}" width="${at.w}" height="${at.h}"/>`;
  }
  return `<g transform="translate(${x} ${y})">${box(1, 5, INK)}${box(2.5, 0, INK)}${box(0, 0, '#fff')}
    <clipPath id="${id}"><rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="${r - 3}"/></clipPath>
    <g clip-path="url(#${id})"><image href="${await data(s.pic, w, h)}" width="${w}" height="${h}"/>${over}</g></g>`;
}

async function main() {
  const cards: { x: number; y: number; w: number; h: number; kind: Slot['kind'] }[] = [];
  let body = '';
  for (const [c, col] of columns.entries()) {
    const x = c * PITCH + (PITCH - CARD_W) / 2;
    let y = PHASE[c] * TILE_H + GAP / 2 - TILE_H;
    // (twice round, so what goes over an edge is there on the other side too)
    for (let k = 0; k < col.length * 2; k++) {
      const s = col[k % col.length];
      const h = s.kind === 'post' ? POST_H : CARD_W;
      if (y + h + GAP > 0 && y - GAP < TILE_H) {
        cards.push({ x, y: Math.round(y * 10) / 10, w: CARD_W, h, kind: s.kind });
        body += await draw(s, x, y, h, (k % col.length) % 3 === c);
      }
      y += h + GAP;
    }
  }
  const dot = TILE_H / Math.round(TILE_H / 10);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE_W * SCALE}" height="${TILE_H * SCALE}" viewBox="0 0 ${TILE_W} ${TILE_H}">
    <defs><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${INK}" stop-opacity="0"/><stop offset="1" stop-color="${INK}" stop-opacity="0.8"/></linearGradient>
    <pattern id="dots" width="10" height="${dot}" patternUnits="userSpaceOnUse"><circle cx="5" cy="${dot / 2}" r="1.8" fill="#fff" fill-opacity="0.13"/></pattern></defs>
    <rect width="${TILE_W}" height="${TILE_H}" fill="#38207c"/><rect width="${TILE_W}" height="${TILE_H}" fill="url(#dots)"/>${body}</svg>`;
  const out = path.join(ROOT, 'assets', 'menu');
  const file = path.join(out, 'wall.webp');
  await sharp(Buffer.from(svg), { unlimited: true }).webp({ quality: 80 }).toFile(file);
  // the tile's size and its cards, for the component
  fs.writeFileSync(path.join(out, 'wall.json'), JSON.stringify({ width: TILE_W, height: TILE_H, cards }) + '\n');
  console.log(file, fs.statSync(file).size, 'bytes', `${TILE_W} × ${TILE_H}, ${cards.length} cards`);
}
main();
