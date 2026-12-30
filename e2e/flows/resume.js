// The game closes in the middle of a target (a reload): Continue is back on the same post, with what you had done.
const { phone, cleanEnd, sel } = require('../lib');

module.exports = {
  name: 'closed in the middle of a target: Continue goes on from there',
  async run({ browser, url, check }) {
    const p = await phone(browser, url);
    const { page, tap, waitFor } = p;
    // (the same run every time: its first posts are good ones)
    await page.addInitScript(() => { let k = 7; Math.random = () => ((k = (k * 16807) % 2147483647) / 2147483647); });
    await page.reload();
    await tap('menu-new-run');
    await tap('how-to-skip');
    await tap('start-run');
    await p.skipTo('like-button');
    const at = async () => { const { tonight: t, record } = JSON.parse(await p.stored()); return { index: t.night.index, liked: t.night.likedCount, saved: t.night.saved?.length ?? 0, hud: await p.text('hud-earned'), likes: await p.text('like-button'), acts: record.acts }; };
    for (let i = 0; i < 3; i++) {
      await page.locator(sel('like-button')).last().click();
      await page.waitForTimeout(1300);
    }
    const was = await at();
    check('likes and scrolls are kept', was.index > 0 && was.liked > 0 && was.acts.startsWith('N '));
    const shots = process.env.SHOTS;
    if (shots) await page.screenshot({ path: `${shots}/resume-before.jpg`, type: 'jpeg', quality: 85 });
    await page.reload();
    await tap('menu-continue');
    await waitFor('like-button');
    await page.waitForTimeout(1200);
    if (shots) await page.screenshot({ path: `${shots}/resume-after.jpg`, type: 'jpeg', quality: 85 });
    const now = await at();
    check('the same post, score and likes, and nothing done twice', JSON.stringify(now) === JSON.stringify(was));
    await page.locator(sel('like-button')).last().click();
    await page.waitForTimeout(1300);
    check('and it goes on', (await at()).acts.length > was.acts.length);

    // leaving says so, and comes back to it too
    await tap('options-button');
    await tap('exit-run');
    await tap('confirm-ok');
    const left = JSON.parse(await p.stored()).tonight.night.index;
    await tap('menu-continue');
    await waitFor('like-button');
    check('left for the menu: the same', JSON.parse(await p.stored()).tonight.night.index === left);
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
