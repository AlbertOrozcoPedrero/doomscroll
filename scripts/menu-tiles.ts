/**
 * Builds the main-menu wall tile (assets/menu/wall-1x.png and wall-2x.png).
 *
 *   npx tsx scripts/menu-tiles.ts
 *
 * The tile is drawn from the game's own pieces (no new art): category gradients and icons (content.ts /
 * iconPaths.ts), the action icons and the brain, the friends (avatar, colour, rarity, category) and the
 * theme colours. Cards are minimal versions of what the game shows:
 *   - post:   the post screen (category gradient + big category icon, effects box with Seen / Like rows,
 *             right rail, channel row, category chip); a few are rare / viral (gold / pink edge)
 *   - friend: the friend card (avatar with rarity ring + letter, name, category chip, blue Add button)
 *   - brain:  rarely, just the brain icon
 * 3 columns, each with its own vertical phase, and every column wraps (period = tile height), so the
 * tile repeats seamlessly in both directions. Seeded: same output every run.
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import { TYPES } from '../src/game/content';
import { FRIENDS } from '../src/game/friends';
import { loadSampleCards } from '../src/game/testing/samples';
// (the game has no friends yet: the wall shows the sample ones, as it was drawn)
loadSampleCards();
import { mulberry32, hash, pick } from '../src/game/rng';
import { colors, RARITY } from '../src/theme';
import { BRAIN, BRAIN_FOLDS, IconName, PATHS, TYPE_PATHS } from '../src/components/iconPaths';
import type { TypeId } from '../src/game/types';

// ---- geometry (1x points; the tile is shown at the screen width) ----
export const TILE_W = 390;
const COLS = 3;
const PITCH_X = TILE_W / COLS; // 130
const GAP = 8;
const CARD_W = PITCH_X - GAP; // 122
const CARD_H = Math.round((CARD_W * 16) / 9); // 217
const PITCH_Y = CARD_H + GAP; // 225
const ROWS = 8; // cards per column per tile: 24 different cards before anything repeats
export const TILE_H = PITCH_Y * ROWS; // 1800
const PHASE = [0, 0.42, 0.77]; // each column starts at a different height (fraction of a card)
const R = 12; // card corner radius

const rng = mulberry32(hash('menu-wall', 3));
const ICON_HEART = '#ff3b5c';
const ICON_EYE = '#8ab4ff';

const icon = (d: string, x: number, y: number, size: number, stroke: string, sw = 2, opacity = 1, fill = 'none') =>
  `<path d="${d}" transform="translate(${x} ${y}) scale(${size / 24})" stroke="${stroke}" stroke-width="${sw}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"/>`;
const ui = (n: IconName, x: number, y: number, size: number, stroke = '#fff', opacity = 1, fill = 'none') => icon(PATHS[n], x, y, size, stroke, 2, opacity, fill);
const brain = (x: number, y: number, size: number, opacity = 1) =>
  `<g opacity="${opacity}">${icon(BRAIN, x, y, size, '#9e2f5a', 1.6, 1, '#ff9ec0')}${icon(BRAIN_FOLDS, x, y, size, '#9e2f5a', 1.7)}</g>`;
const bar = (x: number, y: number, w: number, h: number, fill: string, opacity = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}" opacity="${opacity}"/>`;
const chip = (x: number, y: number, type: TypeId | 'all') =>
  `<rect x="${x}" y="${y}" width="22" height="17" rx="5" fill="rgba(0,0,0,0.35)" stroke="rgba(255,255,255,0.85)" stroke-width="1.2"/>` +
  (type === 'all' ? ui('star', x + 5, y + 2.5, 12) : icon(TYPE_PATHS[type], x + 5, y + 2.5, 12, '#fff', 2.2));

let uid = 0;
function postCard(x: number, y: number, type: TypeId, special: 'rare' | 'viral' | null) {
  const t = TYPES.find((tt) => tt.id === type)!;
  const [c0, c1] = pick(rng, t.colors);
  const id = `p${uid++}`;
  const edge = special === 'rare' ? colors.gold : special === 'viral' ? '#ff4dd2' : null;
  const like = 8 + Math.floor(rng() * 24);
  const seen = 14 + Math.floor(rng() * 22);
  return `<g transform="translate(${x} ${y})">
    <defs>
      <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient>
      <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
      <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.6"/></linearGradient>
      <clipPath id="${id}c"><rect width="${CARD_W}" height="${CARD_H}" rx="${R}"/></clipPath>
    </defs>
    <g clip-path="url(#${id}c)">
      <rect width="${CARD_W}" height="${CARD_H}" fill="url(#${id}g)"/>
      <rect width="${CARD_W}" height="${CARD_H}" fill="${colors.bg}" opacity="0.32"/>
      <rect width="${CARD_W}" height="60" fill="url(#${id}t)"/>
      <rect y="${CARD_H - 80}" width="${CARD_W}" height="80" fill="url(#${id}b)"/>
      ${icon(TYPE_PATHS[type], CARD_W / 2 - 28, 86, 56, '#fff', 1.8, 0.85)}
      <rect x="9" y="11" width="78" height="36" rx="9" fill="rgba(14,12,24,0.42)" stroke="rgba(255,255,255,0.08)"/>
      ${ui('eye', 14, 15.5, 11, ICON_EYE)}${bar(29, 19, seen, 4, '#fff', 0.85)}${brain(31 + seen, 15, 11)}
      ${ui('heart', 14, 31, 11, ICON_HEART)}${bar(29, 34.5, like, 4, '#fff', 0.85)}${brain(31 + like, 30.5, 11)}
      ${ui('heart', CARD_W - 20, 132, 13, '#fff', 0.95)}${ui('share', CARD_W - 20, 152, 13, '#fff', 0.95)}${ui('bookmark', CARD_W - 20, 172, 13, '#fff', 0.95)}
      ${chip(9, 160, type)}
      <circle cx="17" cy="191" r="7.5" fill="rgba(0,0,0,0.35)" stroke="rgba(255,255,255,0.7)" stroke-width="1.2"/>
      ${bar(29, 188.5, 34 + Math.floor(rng() * 22), 5, '#fff', 0.85)}
      ${bar(9, 204, 50 + Math.floor(rng() * 30), 4, '#fff', 0.45)}
      ${edge ? `<rect x="1" y="1" width="${CARD_W - 2}" height="${CARD_H - 2}" rx="${R - 1}" fill="none" stroke="${edge}" stroke-width="7" opacity="0.28"/><rect x="0.75" y="0.75" width="${CARD_W - 1.5}" height="${CARD_H - 1.5}" rx="${R - 0.75}" fill="none" stroke="${edge}" stroke-width="1.5"/>` : ''}
    </g>
  </g>`;
}

function friendCard(x: number, y: number, id: string) {
  const f = FRIENDS.find((ff) => ff.id === id)!;
  const r = RARITY[f.rarity];
  const cx = CARD_W / 2;
  return `<g transform="translate(${x} ${y})">
    <rect width="${CARD_W}" height="${CARD_H}" rx="${R}" fill="${colors.surface}" stroke="${colors.border}"/>
    <circle cx="${cx}" cy="64" r="29" fill="none" stroke="${f.rarity === 'common' ? 'rgba(255,255,255,0.35)' : r.color}" stroke-width="2.5"/>
    <circle cx="${cx}" cy="64" r="25" fill="${f.color}"/>
    <text x="${cx}" y="74" font-size="28" text-anchor="middle" font-family="Noto Color Emoji">${f.avatar}</text>
    <circle cx="${cx + 21}" cy="85" r="8" fill="${r.color}" stroke="${colors.bg}" stroke-width="2"/>
    <text x="${cx + 21}" y="88.5" font-size="9.5" font-weight="900" text-anchor="middle" fill="#0b0a12" font-family="Inter, Helvetica, Arial, sans-serif">${r.letter}</text>
    ${bar(cx - 34, 108, 68, 6, '#fff', 0.9)}
    ${chip(cx - 11, 122, f.type ?? 'all')}
    ${bar(18, 150, 86, 4, colors.textDim, 0.7)}${bar(18, 159, 60, 4, colors.textDim, 0.7)}
    <rect x="18" y="${CARD_H - 38}" width="${CARD_W - 36}" height="24" rx="12" fill="#3b82f6"/>
    ${ui('plus', cx - 7, CARD_H - 33, 14, '#fff')}
  </g>`;
}

function brainCard(x: number, y: number) {
  const id = `b${uid++}`;
  return `<g transform="translate(${x} ${y})">
    <defs><radialGradient id="${id}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ff9ec0" stop-opacity="0.22"/><stop offset="1" stop-color="#ff9ec0" stop-opacity="0"/></radialGradient></defs>
    <rect width="${CARD_W}" height="${CARD_H}" rx="${R}" fill="${colors.surface}" stroke="${colors.border}"/>
    <circle cx="${CARD_W / 2}" cy="${CARD_H / 2}" r="58" fill="url(#${id})"/>
    ${brain(CARD_W / 2 - 30, CARD_H / 2 - 30, 60)}
  </g>`;
}

// ---- pick the 24 cards: mostly posts, 5 friends, 2 brains. Columns wrap, so "next to" is cyclic:
// no two friends / brains touching and no category twice in a row (top and bottom of a column included).
type Slot = { kind: 'post'; type: TypeId; special: 'rare' | 'viral' | null } | { kind: 'friend'; id: string } | { kind: 'brain' };
const postTypes = TYPES.map((t) => t.id).filter((t) => t !== 'ads');
const FRIENDS_PER_COL = [2, 1, 2];
const BRAINS_PER_COL = [0, 1, 1];
const friendPool = [...FRIENDS].sort(() => rng() - 0.5);
const near = (a: number, b: number) => Math.abs(a - b) <= 1 || Math.abs(a - b) === ROWS - 1;
const columns: Slot[][] = [];
for (let c = 0; c < COLS; c++) {
  const col: (Slot | null)[] = Array(ROWS).fill(null);
  const taken: number[] = [];
  const place = (n: number, make: () => Slot) => {
    for (let i = 0; i < n; i++) {
      let k = Math.floor(rng() * ROWS);
      while (taken.some((t) => near(t, k))) k = Math.floor(rng() * ROWS);
      taken.push(k);
      col[k] = make();
    }
  };
  place(FRIENDS_PER_COL[c], () => ({ kind: 'friend', id: friendPool.pop()!.id }));
  place(BRAINS_PER_COL[c], () => ({ kind: 'brain' }));
  for (let k = 0; k < ROWS; k++) {
    if (col[k]) continue;
    const around = [col[(k + ROWS - 1) % ROWS], col[(k + 1) % ROWS]].map((x) => (x?.kind === 'post' ? x.type : null));
    let type = pick(rng, postTypes);
    while (around.includes(type)) type = pick(rng, postTypes);
    const sp = rng();
    col[k] = { kind: 'post', type, special: sp < 0.07 ? 'rare' : sp < 0.1 ? 'viral' : null };
  }
  columns.push(col as Slot[]);
}

let body = '';
/** Where each card sits in the tile (1x), so the menu can tell which card a tap landed on. */
const cards: { x: number; y: number; w: number; h: number; kind: Slot['kind'] }[] = [];
columns.forEach((col, c) => {
  const x = c * PITCH_X + GAP / 2;
  const phase = PHASE[c] * PITCH_Y;
  // draw one extra card above so the column wraps: card k and k + ROWS are the same card
  for (let k = -1; k < ROWS; k++) {
    const y = phase + k * PITCH_Y + GAP / 2;
    if (y + CARD_H <= 0 || y >= TILE_H) continue;
    const s = col[(k + ROWS) % ROWS];
    cards.push({ x, y: Math.round(y * 10) / 10, w: CARD_W, h: CARD_H, kind: s.kind });
    body += s.kind === 'post' ? postCard(x, y, s.type, s.special) : s.kind === 'friend' ? friendCard(x, y, s.id) : brainCard(x, y);
  }
});

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE_W}" height="${TILE_H}" viewBox="0 0 ${TILE_W} ${TILE_H}">
  <rect width="${TILE_W}" height="${TILE_H}" fill="${colors.bg}"/>${body}</svg>`;

async function main() {
  const out = path.join(__dirname, '..', 'assets', 'menu');
  fs.mkdirSync(out, { recursive: true });
  const html = `<!doctype html><html><body style="margin:0;background:${colors.bg}">${svg}</body></html>`;
  const browser = await chromium.launch();
  for (const scale of [1, 2]) {
    const page = await browser.newPage({ viewport: { width: TILE_W, height: TILE_H }, deviceScaleFactor: scale });
    await page.setContent(html);
    await page.waitForTimeout(300);
    const file = path.join(out, `wall-${scale}x.png`);
    await page.locator('svg').screenshot({ path: file, omitBackground: false });
    console.log(file, fs.statSync(file).size, 'bytes');
    await page.close();
  }
  await browser.close();
  // keep the tile size in one place for the component
  fs.writeFileSync(path.join(out, 'wall.json'), JSON.stringify({ width: TILE_W, height: TILE_H, cards }) + '\n');
}
main();
