// The animation lab (main menu → Animations): opens, builds a hand on the strip and scores it into the lab's
// counter, then plays every hand's moment with "Score now". SHOTS=dir saves a 2× screenshot of each stage.
const path = require('path');
const { phone, sel } = require('../lib');

module.exports = {
  name: 'Animation lab: every hand scoring, replayable',
  async run({ browser, url, check }) {
    const p = await phone(browser, url);
    const { page } = p;
    const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `lab-${name}.png`) }); };
    await p.tap('menu-animations', 20000);
    check('the lab opens from the main menu', await p.has('anim-lab'));
    await shot('0-open');
    // Build + score a Full with 2 likes: the strip fills, then the moment
    await p.tap('anim-lab-hand-full');
    await p.tap('anim-lab-likes-2');
    await p.tap('anim-lab-build');
    await page.waitForTimeout(2200);
    check('the posts joined the strip', (await page.locator(sel('hand-chip-lab-^')).count()) >= 4);
    await shot('1-strip');
    await page.locator(sel('hand-score-name-full')).waitFor({ state: 'attached', timeout: 6000 });
    await page.waitForTimeout(900);
    await shot('2-full-slide');
    await page.locator(sel('hand-score-mult')).waitFor({ state: 'attached', timeout: 8000 });
    await page.waitForTimeout(500);
    await shot('3-full-mult');
    await page.locator(sel('hand-score-total')).waitFor({ state: 'attached', timeout: 8000 });
    await page.waitForTimeout(400);
    await shot('4-full-total');
    await page.locator(sel('hand-score-layer')).waitFor({ state: 'detached', timeout: 8000 });
    check('the Full landed in the counter', (await p.text('anim-lab-earned')) !== '0');
    // every hand, Score now (pictures, all liked), at 2×
    await p.tap('anim-lab-likes-all');
    await p.tap('anim-lab-pace-2');
    for (const h of ['double', 'triple', 'twoDoubles', 'poker']) {
      await p.tap(`anim-lab-hand-${h}`);
      await p.tap('anim-lab-score');
      await page.locator(sel(`hand-score-name-${h}`)).waitFor({ state: 'attached', timeout: 4000 });
      await page.locator(sel('hand-score-total')).waitFor({ state: 'attached', timeout: 8000 });
      await page.waitForTimeout(200);
      await shot(`5-${h}`);
      await page.locator(sel('hand-score-layer')).waitFor({ state: 'detached', timeout: 8000 });
    }
    check('every hand played its moment', true);
    // each scoring style plays a Full with 2 likes to the end
    await p.tap('anim-lab-likes-2');
    await p.tap('anim-lab-pace-1');
    await p.tap('anim-lab-hand-full');
    for (const st of ['cards', 'band', 'panels', 'burst']) {
      await p.tap(`anim-lab-style-${st}`);
      await p.tap('anim-lab-score');
      await page.locator(sel('hand-score-name-full')).waitFor({ state: 'attached', timeout: 6000 });
      await page.waitForTimeout(700);
      await shot(`style-${st}-1-name`);
      if (st === 'burst') {
        // a card's 🧠 flying into the line, then a like's +1 into the ×
        await page.locator(sel('hand-score-pop')).first().waitFor({ state: 'attached', timeout: 6000 });
        await page.waitForTimeout(150);
        await shot('style-burst-1b-flying');
        await page.waitForTimeout(700);
        await shot('style-burst-1c-flying');
      }
      await page.locator(sel('hand-score-mult')).waitFor({ state: 'attached', timeout: 8000 });
      await page.waitForTimeout(300);
      await shot(`style-${st}-2-mult`);
      await page.locator(sel('hand-score-total')).waitFor({ state: 'attached', timeout: 8000 });
      // (Burst's line is there from the start: wait until the flying numbers are done, for its flash)
      if (st === 'burst') {
        await page.locator(sel('hand-score-flash')).waitFor({ state: 'attached', timeout: 8000 });
        await page.waitForTimeout(120);
      }
      else await page.waitForTimeout(350);
      await shot(`style-${st}-3-total`);
      await page.locator(sel('hand-score-layer')).waitFor({ state: 'detached', timeout: 8000 }).catch(() => check(`${st}: the moment ends`, false));
    }
    check('every scoring style plays to the end', true);
    // Burst with the result line without "="
    await p.tap('anim-lab-style-burst');
    await p.tap('anim-lab-result-plain');
    await p.tap('anim-lab-score');
    await page.locator(sel('hand-score-flash')).waitFor({ state: 'attached', timeout: 10000 });
    await page.waitForTimeout(120);
    await shot('style-burst-4-plain');
    await page.locator(sel('hand-score-layer')).waitFor({ state: 'detached', timeout: 8000 });
    await p.tap('anim-lab-result-eq');
    // the Post page: a picture with each filter, rarity and hashtag
    await p.tap('anim-lab-page-post');
    check('the Post page shows the caption', await p.has('anim-lab-caption'));
    await p.tap('anim-lab-pic-12');
    for (const f of ['bw', 'goldhour', 'sparkle']) {
      await p.tap(`anim-lab-filter-${f}`);
      await page.waitForTimeout(150);
      if (!(await p.has(`look-filter-${f}`))) check(`the ${f} filter shows`, false);
      await shot(`post-filter-${f}`);
    }
    await p.tap('anim-lab-filter-none');
    await p.tap('anim-lab-pic-4');
    for (const r of ['rare', 'trending', 'viral']) {
      await p.tap(`anim-lab-rarity-${r}`);
      await page.waitForTimeout(150);
      if (!(await p.has(`look-rarity-${r}`))) check(`the ${r} frame shows`, false);
      if (r !== 'rare') {
        // the holo foil: Skia (CanvasKit) draws the picture with the foil into a canvas
        await page.waitForTimeout(1200);
        const drew = await page.evaluate(() => !!document.querySelector('[data-testid="look-foil"] canvas'));
        if (!drew) console.log('    page errors:', p.errors.slice(0, 5));
        check(`${r}: the Skia foil draws (a canvas over the picture)`, drew);
        await page.waitForTimeout(2600);
        await shot(`post-rarity-${r}-glare`);
      }
      if (r === 'rare' && (await p.has('look-foil'))) check('Hyped: no foil', false);
      await shot(`post-rarity-${r}`);
    }
    await p.tap('anim-lab-rarity-common');
    await p.tap('anim-lab-pic-18');
    for (const t of ['relatable', 'motivation', 'duet']) {
      await p.tap(`anim-lab-seal-${t}`);
      if (!(await p.has(`look-hashtag-${t}`))) check(`the ${t} hashtag shows`, false);
    }
    await p.tap('anim-lab-seal-relatable');
    await p.tap('anim-lab-hide');
    await shot('post-hashtag-sticker');
    await p.tap('anim-lab-show');
    await p.tap('anim-lab-tagstyle-stamp');
    await p.tap('anim-lab-hide');
    check('a stamp instead of the sticker', (await p.has('look-stamp-relatable')) && !(await p.has('look-hashtag-relatable')));
    await shot('post-hashtag-stamp');
    await p.tap('anim-lab-show');
    // everything at once
    await p.tap('anim-lab-tagstyle-sticker');
    await p.tap('anim-lab-pic-7');
    await p.tap('anim-lab-filter-goldhour');
    await p.tap('anim-lab-rarity-viral');
    await shot('post-all');
    await p.tap('anim-lab-hide');
    await shot('post-all-full');
    check('every filter, rarity and hashtag shows', true);
    await p.tap('anim-lab-show');
    await p.tap('anim-lab-back');
    check('back to the main menu', !(await p.has('anim-lab')) && (await p.has('menu-animations')));
    await p.ctx.close();
  },
};
