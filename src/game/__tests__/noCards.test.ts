/**
 * The game as it ships today: no friends and no items (the Balatro set is still to be written; tests load the old
 * ones as samples in test/setup.js). Without them, whole runs still play: the shop, packs, prizes, skips, events.
 */
it('no friends, no items: whole runs play (fuzz and a bot), nothing offers what doesn\'t exist', () => {
  jest.isolateModules(() => {
    const { FRIENDS } = require('../friends');
    const { allItemKeys } = require('../items');
    expect(FRIENDS).toHaveLength(0);
    expect(allItemKeys()).toHaveLength(0);
    const { fuzzRun } = require('../testing/fuzz');
    for (const seed of [1, 2, 3]) {
      const r = fuzzRun({ seed, chaos: false, loaded: false, maxNights: 6, maxSteps: 200 });
      expect(r.nights).toBeGreaterThan(0);
    }
    const { simulateRun } = require('../sim/core');
    const { greedyBot } = require('../sim/bots');
    const run = simulateRun(1, greedyBot, { maxNights: 6 });
    expect(run.nights.length).toBeGreaterThan(0);
    // the shop offers no friend / item offers and no packs whose cards don't exist
    const { ensureShop, packChoices } = require('../shop');
    const { newSave } = require('../economy');
    const s = ensureShop({ ...newSave(5), day: 2 });
    expect(s.shop.offers.every((o: { kind: string }) => o.kind !== 'friends' && o.kind !== 'items')).toBe(true);
    for (const p of s.shop.packs) expect(['category'].includes(require('../shop').PACK_MAP[p.packId].kind)).toBe(true);
    void packChoices;
  });
});
