/**
 * Builds the old shop's background tile (originals/shop/bg@2x.png; the app doesn't show it since the old shop grid went, on 2026-12-29): a deep violet (not one of the good posts'
 * colours) with white doodles at low opacity: the 4 good posts' icons (pets, fitness, food, travel) mixed with
 * social-media doodles (hearts, eyes, stars, sparkles, flames, bolts, thumbs up, camera) and squiggles / dots.
 *
 *   npx tsx scripts/shop-bg.ts
 *
 * Seamless: every doodle near an edge is drawn again on the other side, so the tile repeats in both
 * directions. Seeded: same output every run. One tile (1x and 2x); the screen repeats it (ImageBackground resizeMode="repeat").
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import { mulberry32 } from '../src/game/rng';
import { PATHS, TYPE_PATHS } from '../src/components/iconPaths';

export const BG_COLOR = '#2b1857';
const TILE = 320; // points (2x file: 640 px)
const INK = 'rgba(255,255,255,0.16)';

const SUITS = ['pets', 'fitness', 'food', 'travel'] as const;
const DOODLES = ['heart', 'eye', 'star', 'sparkle', 'flame', 'bolt', 'thumbsUp', 'camera', 'hash', 'at', 'film', 'gift', 'cup', 'phone', 'chart', 'moon'] as const;

const rnd = mulberry32(20261128);
const range = (a: number, b: number) => a + rnd() * (b - a);

type Mark = { d: string; x: number; y: number; s: number; r: number; w: number; fill?: boolean };
const marks: Mark[] = [];

// a jittered grid, so doodles are spread out evenly but don't look aligned
const N = 8;
const cell = TILE / N;
let k = 0;
let suitN = 0;
for (let gy = 0; gy < N; gy++)
  for (let gx = 0; gx < N; gx++, k++) {
    const x = gx * cell + range(0.2, 0.8) * cell;
    const y = gy * cell + range(0.2, 0.8) * cell;
    // every other one a good post's icon, a bit bigger
    const suit = rnd() < 0.42;
    const d = suit ? TYPE_PATHS[SUITS[suitN++ % 4]] : PATHS[DOODLES[Math.floor(rnd() * DOODLES.length)]];
    marks.push({ d, x, y, s: suit ? range(1.15, 1.5) : range(0.75, 1.05), r: range(-28, 28), w: 1.6 });
  }

// squiggles and dots in between
const extras: string[] = [];
const at = (x: number, y: number, body: string) => {
  // seamless: draw it again across every edge it's near
  for (const dx of [-TILE, 0, TILE]) for (const dy of [-TILE, 0, TILE]) extras.push(`<g transform="translate(${x + dx} ${y + dy})">${body}</g>`);
};
for (let i = 0; i < 60; i++) {
  const x = range(0, TILE);
  const y = range(0, TILE);
  const kind = i % 4;
  if (kind === 0) at(x, y, `<path d="M0 0q4 -5 8 0t8 0t8 0" transform="rotate(${range(-50, 50)})" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`);
  else if (kind === 1) at(x, y, `<circle r="${range(1.4, 2.4)}" fill="${INK}"/>`);
  else if (kind === 2) at(x, y, `<path d="M-4 0h8M0 -4v8" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`);
  else at(x, y, `<circle r="${range(3, 4.5)}" fill="none" stroke="${INK}" stroke-width="1.6"/>`);
}

const svgMarks: string[] = [];
for (const m of marks)
  for (const dx of [-TILE, 0, TILE])
    for (const dy of [-TILE, 0, TILE])
      svgMarks.push(
        `<path d="${m.d}" transform="translate(${m.x + dx} ${m.y + dy}) rotate(${m.r}) scale(${m.s}) translate(-12 -12)" fill="none" stroke="${INK}" stroke-width="${m.w}" stroke-linecap="round" stroke-linejoin="round"/>`,
      );

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}" viewBox="0 0 ${TILE} ${TILE}">
<rect width="${TILE}" height="${TILE}" fill="${BG_COLOR}"/>
${extras.join('\n')}
${svgMarks.join('\n')}
</svg>`;

(async () => {
  const out = path.join(__dirname, '..', 'originals', 'shop');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  // bg.png and bg@2x.png: the app reads them as a 320-point tile
  for (const scale of [1, 2]) {
    const page = await browser.newPage({ viewport: { width: TILE, height: TILE }, deviceScaleFactor: scale });
    await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
    const file = path.join(out, scale === 1 ? 'bg.png' : 'bg@2x.png');
    await page.locator('svg').screenshot({ path: file });
    console.log(file, fs.statSync(file).size, 'bytes');
    await page.close();
  }
  await browser.close();
})();
