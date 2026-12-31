/**
 * The App Store's screenshots, from the real game (its web build), in every language: iPhone 6.9", 1320 × 2868.
 *
 *   npx expo export -p web --output-dir <web>
 *   npx tsx scripts/store-shots.ts --web=<web> --out=store/screenshots [--lang=es] [--only=shop]
 *
 * It needs an emoji font (FONTCONFIG_FILE can point to one that isn't installed), or the emoji come out as boxes.
 * Nothing is sent to our server: the votes' counter is blocked.
 */
import fs from 'fs';
import path from 'path';
import { startingDeck, SUITS } from '../src/game/deck';
import { newSave } from '../src/game/economy';
import { ensureShop } from '../src/game/shop';
import type { SaveData } from '../src/game/types';

/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require('playwright');
const { serve, sel, SAVE_KEY } = require('../e2e/lib.js');

const arg = (k: string, or = '') => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? or;
const web = arg('web');
const out = arg('out', 'store/screenshots');
const LANGS = arg('lang') ? [arg('lang')] : ['en', 'es'];
const only = arg('only');
const PORT = 8796;

const run = (seed: number, more: Partial<SaveData>): SaveData =>
  ensureShop({ ...newSave(seed), firstNightDone: true, deck: startingDeck(seed), ...more });
const crew = ['pets.seen.4', 'hyped.like.6', 'sparkle.like.6', 'triple.like.2', 'tripledouble.like.4'];
const freya = { character: 'freya', friends: crew, objects: ['make.viral', 'make.sparkle'], clout: 34 };
const wins = { freya: 2, finn: 1, hana: 1, ming: 1 };

type T = { page: any; tap(id: string): Promise<void>; wait(id: string): Promise<void>; has(id: string): Promise<boolean>; key(): Promise<void>; like(): Promise<void>; pause(ms: number): Promise<void> };
interface Shot { name: string; save?: SaveData; go(t: T): Promise<void> }

/** From the menu to the first post of the next target */
const toFeed = async (t: T) => {
  await t.tap('menu-continue');
  await t.wait('to-shop');
  await t.pause(1200);
  await t.tap('to-shop');
  for (let i = 0; i < 80 && !(await t.has('like-button')); i++) {
    // (not while a page slides in: the browser would scroll to its button, and the next page ends up out of place)
    for (const id of ['stage-skip', 'play-night']) if (!(await t.has('page-next')) && (await t.has(id))) await t.page.locator(sel(id)).first().click({ timeout: 800 }).catch(() => {});
    await t.pause(250);
  }
  await t.pause(1800);
};

const SHOTS: Shot[] = [
  { name: '1-post', save: run(21, { ...freya, day: 5, deck: startingDeck(21).filter((c) => SUITS.includes(c.type)) }), async go(t) { await toFeed(t); for (let i = 0; i < 3; i++) { await t.like(); await t.pause(700); await t.key(); await t.pause(900); } await t.pause(1200); } },
  { name: '2-hit', save: run(11, { ...freya, day: 10, deck: startingDeck(11).filter((c) => c.type === 'pets') }), async go(t) {
    await toFeed(t);
    for (let i = 0; i < 5; i++) { await t.like(); await t.pause(700); if (i < 4) { await t.key(); await t.pause(800); } }
    await t.wait('hand-score');
    for (let i = 0; i < 300 && !(await t.has('hand-score-total')); i++) await t.pause(40);
    await t.pause(350);
  } },
  { name: '3-shop', save: run(33, { ...freya, day: 5, clout: 48, objects: ['make.viral'] }), async go(t) { await t.tap('menu-continue'); await t.wait('friend-shop'); await t.pause(2500); } },
  // (Hana: Apple wants the store's pictures fit for everyone, whatever the game's own age rating)
  { name: '4-characters', async go(t) { await t.tap('menu-new-run'); await t.wait('start-run'); await t.tap('character-hana'); await t.pause(2000); } },
  { name: '5-boss', save: run(5, { ...freya, day: 10 }), async go(t) { await t.tap('menu-continue'); await t.wait('to-shop'); await t.pause(1000); await t.tap('to-shop'); await t.wait('round-screen'); await t.pause(3000); } },
  { name: '6-gallery', async go(t) { await t.tap('menu-gallery'); await t.wait('gallery-screen'); await t.pause(2500); } },
  { name: 'premium-review', async go(t) { await t.tap('menu-new-run'); await t.wait('start-run'); await t.tap('character-bianca'); await t.pause(2000); } },
];

async function shoot(browser: any, lang: string, s: Shot) {
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: lang === 'es' ? 'es-ES' : 'en-US' });
  await ctx.route(/workers\.dev/, (r: any) => r.abort());
  const save = s.save ?? { ...newSave(7), firstNightDone: true };
  const json = JSON.stringify({ ...save, meta: { ...save.meta, wins } });
  await ctx.addInitScript(([k, v, l]: string[]) => { localStorage.setItem('doomscroll.lang', l); if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, json, lang]);
  const page = await ctx.newPage();
  // the notch and the bar at the bottom, as on the phone
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34, left: 0, right: 0 } }).catch((e: Error) => console.log('no safe area:', e.message));
  await page.goto(`http://localhost:${PORT}/`);
  // (the browser's box around the focused button: phones don't have it)
  await page.addStyleTag({ content: '*{outline:none!important}' });
  const t: T = {
    page,
    wait: (id) => page.locator(sel(id)).first().waitFor({ state: 'attached', timeout: 20000 }),
    tap: async (id) => { await t.wait(id); await page.locator(sel(id)).first().click(); },
    has: async (id) => (await page.locator(sel(id)).count()) > 0,
    key: () => page.keyboard.press('ArrowDown'),
    like: () => page.locator(sel('like-button')).last().click({ timeout: 3000 }),
    pause: (ms) => page.waitForTimeout(ms),
  };
  const dir = path.join(out, lang);
  fs.mkdirSync(dir, { recursive: true });
  try { await s.go(t); console.log('✔', lang, s.name); } catch (e) { console.log('✘', lang, s.name, (e as Error).message.split('\n')[0]); }
  await page.screenshot({ path: path.join(dir, `${s.name}.jpg`), type: 'jpeg', quality: 93 });
  await ctx.close();
}

async function main() {
  const server = serve(web, PORT);
  const browser = await chromium.launch();
  const jobs = LANGS.flatMap((l) => SHOTS.filter((s) => s.name.includes(only)).map((s) => () => shoot(browser, l, s)));
  // four at a time
  await Promise.all([0, 1, 2, 3].map(async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await j(); }));
  await browser.close();
  server.close();
}
void main();
