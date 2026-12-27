// Hands: likes fill a hand of 5, a skip doesn't; the 5th like scores it as the manga strips (HandScoreStrips), stepped
// through on a paused clock, and its total lands in the counter. The "hands" save: only pets, a friend who
// fires on pets and one who never does here. SHOTS=dir saves a 2× screenshot of each stage.
const path = require('path');
const { phone, sel, cleanEnd } = require('../lib');

const shot = async (p, name) => { if (process.env.SHOTS) await p.page.screenshot({ path: path.join(process.env.SHOTS, `hands-${name}.png`) }); };

module.exports = {
  name: 'hands: five likes fill one, and it scores as the manga strips',
  async run({ browser, url, saves, check }) {
    const p = await phone(browser, url, { save: saves.hands });
    const { page } = p;
    // a controllable clock (installed, then the page reloads: the save stays)
    await page.clock.install();
    await page.reload();
    await page.waitForTimeout(1500);
    if (await p.has('menu-continue')) await p.tap('menu-continue');
    // the shop's only way on: the next posts
    await p.skipTo('to-shop', 20000);
    await p.tap('to-shop');
    await p.gone('friend-shop', 20000);
    await p.tap('play-night');
    await p.gone('round-screen', 20000);
    await page.waitForTimeout(600);
    // (outlined text is drawn several times over: its first line is the text)
    const line = async (id) => (await p.text(id)).split('\n')[0].trim();
    const count = (id) => page.locator(sel(id)).count();
    const post = () => page.evaluate(() => [...document.querySelectorAll('[data-testid^="post-"]')].map((e) => e.getAttribute('data-testid')).filter((id) => /^post-\d+$/.test(id)).join(','));
    const next = async () => { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(600); };
    const like = () => page.locator(sel('like-button')).last().click();

    check('a new hand: 5 empty places', (await count('hand-place')) === 5 && (await count('hand-card-^')) === 0);
    // a skip: one less, and the post stays out of the hand
    const skips = Number(await line('hud-skips'));
    await next();
    check('a skip costs a skip and adds no card', Number(await line('hud-skips')) === skips - 1 && (await count('hand-card-^')) === 0);

    // four likes: a card each, the hand named with what it's worth, nothing earned yet
    const cards = [];
    for (let i = 0; i < 4; i++) {
      await like();
      await page.waitForTimeout(500);
      cards.push(await count('hand-card-^'));
      await next();
    }
    check('each like puts its post in the hand', cards.join() === '1,2,3,4');
    check('the hand so far has its name and its worth', (await p.has('hand-name')) && /^\d+ × \d+(\.\d+)? = \d+$/.test(await line('hand-total')));
    check('nothing is earned until it scores', (await line('hud-earned')) === '0' && !(await p.has('hand-score-layer')));
    await shot(p, 'four-likes');

    // the 5th like scores it: step through the moment on a paused clock
    // (a little ahead: the page's clock keeps running while we ask it the time)
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 200);
    await like();
    for (let t = 0; t < 40 && !(await p.has('hand-score')); t++) await page.clock.runFor(20);
    check('the 5th like scores the hand', await p.has('hand-score'));
    check('its 5 posts and your friends come in, the one it sets off in colour, the other off', (await count('hand-score-card-^')) === 5 && (await p.has('hand-score-friend-pets.seen.4-on')) && (await p.has('hand-score-friend-travel.seen.4-off')));
    const before = await post();
    await page.keyboard.press('ArrowDown');
    await page.mouse.wheel(0, 200);
    await page.clock.runFor(400);
    check('the feed does not scroll while a hand scores', before !== '' && (await post()) === before);

    // what it shows, step by step: the numbers that fly in, the score, the total
    const read = () => page.evaluate(() => {
      const first = (id) => document.querySelector(`[data-testid="${id}"]`)?.innerText.trim().split('\n')[0].trim();
      return { on: !!document.querySelector('[data-testid="hand-score-layer"]'), num: first('hand-score-num'), chips: first('hand-score-chips-now'), mult: first('hand-score-mult'), total: first('hand-score-total'), who: document.querySelector('[data-testid^="hand-score-chibi-"]')?.getAttribute('data-testid'), earned: first('hud-earned') };
    });
    let seen = await read();
    let friendNums = 0;
    let lastNum;
    let chips, mult, total;
    let early = false;
    const who = new Set();
    const shots = new Set();
    const once = async (name, cond) => { if (cond && !shots.has(name)) { shots.add(name); await shot(p, name); } };
    for (let t = 0; t < 30000 && seen.on; t += 50) {
      if (seen.num && seen.num !== lastNum && seen.num === '+4') friendNums++;
      lastNum = seen.num;
      if (!seen.total) { chips = seen.chips ?? chips; mult = seen.mult ?? mult; }
      total = seen.total ?? total;
      if (seen.who) who.add(seen.who.split('-').pop());
      if (seen.earned !== '0') early = true;
      await once('score-number', seen.num);
      await once('score-total', seen.total);
      await page.clock.runFor(50);
      seen = await read();
    }
    const n = (x) => Number(String(x).replace(/,/g, ''));
    check('the friend\'s +4s fly into the score', friendNums > 0);
    check('its girl is there all along', who.has('hello'));
    check('the two halves make the total', n(total) > 0 && Math.round(n(chips) * n(mult)) === n(total));
    await page.clock.runFor(200);
    check('it lands: the counter goes up by the total, not before', !seen.on && !early && n(await line('hud-earned')) === n(total));
    // (a target of 1000 or more is shortened: 1.2k)
    const target = (await line('hud-target')).replace(/[^\d.,k]/g, '');
    check('one hand is not the whole target here (the night goes on)', n(total) < n(target.replace('k', '')) * (target.endsWith('k') ? 1000 : 1));
    check('the next hand starts empty', (await count('hand-place')) === 5 && (await count('hand-card-^')) === 0);
    await shot(p, 'landed');
    await page.clock.resume();
    await next();
    check('the feed scrolls again', (await post()) !== before);

    // a second hand: Skip jumps to its total
    const earned = n(await line('hud-earned'));
    for (let i = 0; i < 5; i++) {
      await like();
      if (i < 4) await next();
    }
    await page.waitForSelector(sel('hand-score-skip'));
    await page.waitForTimeout(250);
    await shot(p, 'skip');
    await p.tap('hand-score-skip');
    await p.waitFor('hand-score-total', 600).catch(() => {});
    check('Skip jumps to the total', await p.has('hand-score-total'));
    await p.gone('hand-score-layer');
    check('and it lands', n(await line('hud-earned')) > earned);

    // no scrolls left: the feed stays on a good post until you like it (a bad one still goes by)
    for (let i = 0; i < 40 && Number(await line('hud-skips')) > 0; i++) await next();
    let on = await post();
    for (let i = 0; i < 8; i++) {
      await next();
      const now = await post();
      if (now === on) break;
      on = now;
    }
    await page.mouse.move(180, 480);
    await page.mouse.down();
    await page.mouse.move(180, 180, { steps: 8 });
    await shot(p, 'no-scrolls');
    await page.mouse.up();
    await page.waitForTimeout(600);
    check('no scrolls left: it stays on the post', Number(await line('hud-skips')) === 0 && (await post()) === on && (await count('hand-card-^')) === 0);
    await like();
    await next();
    check('liked, it scrolls on', (await post()) !== on);
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
