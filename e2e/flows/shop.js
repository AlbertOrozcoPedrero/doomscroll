// The shop, as it comes in the game: friends and objects suggested; Follow puts a friend in your bar.
// (Continue, and what comes after the shop, is in core.js; the packs have flows of their own.)
// SHOTS=dir saves a 2× screenshot.
const path = require('path');
const { phone, cleanEnd } = require('../lib');

const shot = async (p, name) => { if (process.env.SHOTS) await p.page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`) }); };
const stored = async (p) => JSON.parse(await p.stored());

module.exports = {
  name: 'shop: follow a friend',
  async run({ browser, url, saves, check }) {
    const p = await phone(browser, url, { save: saves.shop });
    const { page } = p;
    await p.tap('menu-continue');
    await p.waitFor('friend-shop');
    await page.waitForTimeout(600);
    await shot(p, '00-friends');
    // (both suggestions can be objects: refresh until a friend shows; the new ones slide in first)
    const findAdd = () => page.evaluate(() => document.querySelector('[data-testid^="add-"]')?.getAttribute('data-testid'));
    for (let i = 0; i < 4 && !(await findAdd()); i++) { await p.tap('new-set'); await page.waitForTimeout(1200); }
    const firstAdd = await findAdd();
    const before = (await stored(p)).friends.length;
    await p.tap(firstAdd);
    // (the save is written just after)
    await page.waitForTimeout(200);
    check('Follow puts the friend in your bar', (await stored(p)).friends.length === before + 1);
    check('straight on, no message', /Continue/.test(await p.text('to-shop')));
    cleanEnd(p, check);
    await p.ctx.close();
  },
};
