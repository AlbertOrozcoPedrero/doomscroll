// On a slow connection: a new run started at once waits in the dark for its bedroom (no picture popping in halfway through
// the pick-up), and the portraits are loaded before you tap through the character select.
const { phone, cleanEnd } = require('../lib');
const SLOW_MS = Number(process.env.SLOW_MS || 1200);

module.exports = {
  name: 'slow connection: the bedroom is there before the pick-up starts',
  async run({ browser, url, check }) {
    const p = await phone(browser, url, { slow: SLOW_MS });
    const { page, asked } = p;
    // every frame: is the room showing (the dark on its way out), and is its picture there
    await page.evaluate(() => {
      window.__room = { frames: 0, bare: 0, dark: 0 };
      const look = () => {
        const dark = document.querySelector('[data-testid="stage-dark"]');
        const img = document.querySelector('[data-testid^="room-"] img');
        if (dark && document.querySelector('[data-testid^="room-"]')) {
          if (Number(getComputedStyle(dark).opacity) > 0.98) window.__room.dark++;
          else {
            window.__room.frames++;
            if (!img || !img.complete || !img.naturalWidth) window.__room.bare++;
          }
        }
        requestAnimationFrame(look);
      };
      look();
    });
    await p.tap('menu-new-run');
    // (a new player: how to play comes first)
    await p.tap('how-to-skip');
    await page.waitForTimeout(SLOW_MS * 3);
    const portraits = () => new Set(asked.filter((u) => /portrait/.test(u))).size;
    check('the portraits are on their way before you tap', portraits() >= 4);
    await p.tap('character-hana');
    await p.tap('start-run');
    await page.waitForFunction(() => window.__room.frames > 60, null, { timeout: 20000 });
    const room = await page.evaluate(() => window.__room);
    console.log('   ', JSON.stringify(room));
    check('it waited in the dark for the bedroom', room.dark > 5);
    check('the bedroom was there in every frame that showed it', room.bare === 0);
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
