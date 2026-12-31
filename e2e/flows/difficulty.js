// The difficulties: picked on New run, and on the third one the clock scrolls a post you leave alone (also after a reload).
const { phone, cleanEnd } = require('../lib');

module.exports = {
  name: 'difficulty',
  async run({ browser, url, save, check }) {
    const s = JSON.parse(save);
    const p = await phone(browser, url, { save: JSON.stringify({ ...s, day: 1, character: 'freya', meta: { ...s.meta, wins: { freya: 2 }, beaten: { freya: 2 } } }) });
    const night = async () => JSON.parse(await p.stored()).tonight?.night;
    await p.tap('menu-new-run');
    await p.waitFor('difficulty-3');
    check('4 is locked, 1 and 2 have their star', (await p.has('difficulty-star-2')) && !(await p.has('difficulty-star-3')));
    await p.tap('start-run');
    await p.skipTo('post-timer');
    check('the run is on the highest one open', JSON.parse(await p.stored()).difficulty === 3);
    // (a bad post costs no skip, but its time runs out too)
    const from = (await night()).index;
    await p.page.waitForTimeout(6500);
    check('left alone, the post goes by', (await night()).index > from);
    await p.page.reload();
    await p.tap('menu-continue');
    await p.waitFor('post-timer');
    const back = (await night()).index;
    await p.page.waitForTimeout(6500);
    check('and after closing the game and opening it again', (await night()).index > back);
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
