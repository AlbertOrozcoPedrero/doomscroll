// Music games: the menu's button, a song that starts and takes taps, leaving it, and your run untouched. How songs end and
// are judged is tested in jest.
const { phone, cleanEnd } = require('../lib');

module.exports = {
  name: 'music games: from the menu into Freya\'s song and back',
  async run({ browser, url, save, check }) {
    const p = await phone(browser, url, { save });
    await p.waitFor('menu-music');
    const [cont, music] = await Promise.all(['menu-continue', 'menu-music'].map((id) => p.page.locator(`[data-testid="${id}"]`).boundingBox()));
    check('its button is under Continue and New run, as wide as them', music.y > cont.y && Math.abs(music.width - cont.width) < 1);
    const before = await p.stored();
    await p.tap('menu-music');
    await p.waitFor('music-games-screen');
    await p.tap('song-tile-freya');
    await p.waitFor('skip-beat');
    await p.page.waitForTimeout(1500);
    await p.page.touchscreen.tap(190, 500);
    check('the song runs and takes a tap', await p.has('skip-beat'));
    await p.tap('song-close');
    await p.gone('song');
    await p.tap('music-games-back');
    await p.gone('music-games-screen');
    check('playing leaves your run untouched', (await p.stored()) === before);
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
