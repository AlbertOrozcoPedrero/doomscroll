/**
 * Google Play's own pictures, made from the game's: the icon (512 × 512) and the banner at the top of the page, the
 * "feature graphic" (1024 × 500). The banner has no text but the name, so it's the same in every language.
 *   npx tsx scripts/play-graphics.ts
 */
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { PATHS } from '../src/components/iconPaths';

/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require('playwright');

const OUT = 'store/google-play';
const INK = '#1a0f2e';
const uri = (file: string, type: string) => `data:${type};base64,${fs.readFileSync(file).toString('base64')}`;

/** One character of each category (dressed: the store's pictures are for everyone), on its colour and its shadow (as in the icon): sticker, colours, middle, tilt */
const WHO: [string, string, string, number, number][] = [
  ['boys/chibi/finn/win', '#19a64a', '#0f7a37', 118, -5],
  ['girls/chibi/hana/hello', '#ff7a2b', '#d9550f', 312, 4],
  ['boys/chibi/ming/excited', '#d81e6b', '#a50f4e', 712, -4],
  ['girls/chibi/priya/hello', '#2478f0', '#1455b8', 906, 5],
];
/** How far the bands lean, from top to bottom */
const LEAN = 90;

const bands = WHO.map(([, c, dark], i) => {
  const x = i * 256;
  const from = i ? x + LEAN / 2 : -LEAN;
  const to = i < 3 ? x + 256 + LEAN / 2 : 1024 + LEAN;
  return `<path d="M${from} 0H${to}L${to - LEAN} 500H${from - LEAN}Z" fill="${c}"/><path d="M${to} 0L${to - LEAN} 500H${from - LEAN}Z" fill="${dark}"/>`;
}).join('');
const lines = [1, 2, 3].map((i) => `M${i * 256 + LEAN / 2} 0L${i * 256 - LEAN / 2} 500`).join('');

const word = (t: string, color: string) => `<span style="color:${color}">${t}</span>`;
const page = () => `<style>
  @font-face { font-family: Rounded; src: url(${uri('assets/fonts/MPLUSRounded1c_900Black.ttf', 'font/ttf')}); }
  body { margin: 0; width: 1024px; height: 500px; overflow: hidden; position: relative; }
  body > * { position: absolute; }
  .who { height: 300px; bottom: 10px; filter: drop-shadow(5px 7px 0 rgba(26,15,46,.45)); }
  .logo { left: 0; right: 0; top: 26px; text-align: center; font: 900 128px/150px Rounded; white-space: nowrap;
    -webkit-text-stroke: 24px ${INK}; paint-order: stroke fill; filter: drop-shadow(0 6px 0 rgba(26,15,46,.5)); }
  .heart { width: 190px; left: 417px; bottom: 80px; filter: drop-shadow(5px 7px 0 rgba(26,15,46,.45)); }
</style>
<svg width="1024" height="500">${bands}<path d="${lines}" stroke="${INK}" stroke-width="16"/><path d="${lines}" stroke="#fff" stroke-width="8"/></svg>
${WHO.map(([file, , , x, tilt]) => `<img class="who" src="${uri(`assets/${file}.webp`, 'image/webp')}" style="left:${x}px;transform:translateX(-50%) rotate(${tilt}deg)">`).join('')}
<svg class="heart" viewBox="-2 -1 28 27" stroke-linejoin="round"><path d="${PATHS.heart}" stroke="#fff" stroke-width="5"/><path d="${PATHS.heart}" fill="#ff2f55" stroke="${INK}" stroke-width="2"/></svg>
<div class="logo">${word('Doom', '#fff')}${word('Scroll', '#ff3d7f')}</div>`;

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  // (Google rounds the corners itself)
  await sharp('assets/icon.png').resize(512, 512).ensureAlpha().png({ compressionLevel: 9 }).toFile(path.join(OUT, 'icon-512.png'));
  const browser = await chromium.launch();
  const tab = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await tab.setContent(page());
  await tab.evaluate(() => document.fonts.ready);
  const shot = await tab.screenshot();
  await browser.close();
  await sharp(shot).removeAlpha().png({ compressionLevel: 9 }).toFile(path.join(OUT, 'feature-graphic.png'));
}
void main();
