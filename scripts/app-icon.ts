/**
 * The app icon (Albert's pick, 2026-12-27): the four categories in their colours, the like in the middle.
 * Writes the icon, the loading screen's picture, the browser tab's and Android's three layers.
 *   npx tsx scripts/app-icon.ts
 */
import sharp from 'sharp';
import { PATHS, TYPE_PATHS } from '../src/components/iconPaths';

const INK = '#1a0f2e';
const S = 1024;
type Cat = 'fitness' | 'pets' | 'food' | 'travel';
/** column, row, colour, its shadow */
const CATS: [Cat, number, number, string, string][] = [
  ['fitness', 0, 0, '#19a64a', '#0f7a37'],
  ['pets', 1, 0, '#ff7a2b', '#d9550f'],
  ['food', 0, 1, '#d81e6b', '#a50f4e'],
  ['travel', 1, 1, '#2478f0', '#1455b8'],
];

const cross = (c: string, w: number) => `<path d="M512 0V1024M0 512H1024" stroke="${c}" stroke-width="${w}"/>`;
const squares = CATS.map(([, x, y, c, dark]) => `<rect x="${x * 512}" y="${y * 512}" width="512" height="512" fill="${c}"/><path d="M${x * 512 + 512} ${y * 512}V${y * 512 + 512}H${x * 512}Z" fill="${dark}"/>`).join('') + cross(INK, 36) + cross('#fff', 18);

const icons = (ink: boolean) =>
  CATS.map(([k, x, y]) => {
    const d = TYPE_PATHS[k];
    return `<g transform="translate(${x ? 789 : 235} ${y ? 789 : 235}) scale(12.5) translate(-12 -12)" fill="none" stroke-linecap="round" stroke-linejoin="round">${ink ? `<path d="${d}" stroke="${INK}" stroke-width="4.5"/>` : ''}<path d="${d}" stroke="#fff" stroke-width="2.3"${k === 'fitness' ? '' : ' fill="#fff"'}/></g>`;
  }).join('');

const at = (body: string) => `<g transform="translate(512 522) scale(19) translate(-12 -12.4)" stroke-linejoin="round">${body}</g>`;
// the outline goes on last, so the shadow never runs over it
const heart = at(
  `<path d="${PATHS.heart}" fill="#fff" stroke="#fff" stroke-width="5"/><clipPath id="h"><path d="${PATHS.heart}"/></clipPath><path d="${PATHS.heart}" fill="#ff2f55"/><path d="M24 2C24 12 16 17 5 14L8 24H26Z" fill="#c4123f" clip-path="url(#h)"/><path d="${PATHS.heart}" fill="none" stroke="${INK}" stroke-width="2"/>`,
);

const svg = (body: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${body}</svg>`);
/** Android cuts its layers to any shape: what matters stays in the middle */
const safe = (body: string) => `<g transform="translate(512 512) scale(.6) translate(-512 -512)">${body}</g>`;

async function main() {
  const icon = squares + icons(true) + heart;
  const png = (body: string) => sharp(svg(body)).png({ compressionLevel: 9 });
  await png(icon).removeAlpha().toFile('assets/icon.png');
  await sharp(await png(icon).toBuffer()).resize(48, 48).removeAlpha().png().toFile('assets/favicon.png');
  await png(`<clipPath id="r"><rect width="${S}" height="${S}" rx="230"/></clipPath><g clip-path="url(#r)">${icon}</g>`).toFile('assets/splash-icon.png');
  await png(squares).removeAlpha().toFile('assets/android-icon-background.png');
  await png(safe(icons(true) + heart)).toFile('assets/android-icon-foreground.png');
  await png(safe(icons(false) + at(`<path d="${PATHS.heart}" fill="#fff" stroke="#fff" stroke-width="2"/>`))).toFile('assets/android-icon-monochrome.png');
}
main();
