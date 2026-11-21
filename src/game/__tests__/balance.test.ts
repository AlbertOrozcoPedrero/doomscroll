/** Central balance: prices are multiples of 5, and the Test difficulty is free with +1 of every charge. */
import { makeSave } from '../../../test/fixtures';
import { BASE, getBalance } from '../balance';
import { startNight } from '../engine';
import { ensureShop, offerCost, packCost, PACKS, reroll, rerollCost } from '../shop';
import { categoryPerkCost, typeBiasCost, upgradeCost, UPGRADES } from '../economy';

const step = BASE.shop.priceStep;

describe('prices', () => {
  it('every price is a multiple of the price step', () => {
    const b = getBalance('normal');
    for (let day = 1; day <= 21; day++) {
      const s = ensureShop(makeSave({ day, dopamine: 99999 }));
      for (const p of PACKS) expect(packCost(s, p.id) % step).toBe(0);
      for (const o of s.shop!.offers) {
        const c = offerCost(s, o);
        if (c !== null) expect(c % step).toBe(0);
      }
      expect(rerollCost(s) % step).toBe(0);
    }
    for (let lvl = 0; lvl <= 10; lvl++) {
      for (const u of UPGRADES) expect(upgradeCost(u.id, lvl, b) % step).toBe(0);
      expect(typeBiasCost(lvl, b) % step).toBe(0);
      expect(categoryPerkCost(lvl, b) % step).toBe(0);
    }
  });
});

describe('Test difficulty', () => {
  const s = ensureShop(makeSave({ day: 3, dopamine: 0, difficulty: 'test' }));
  it('the shop is free, refresh included, and never runs out of refreshes', () => {
    for (const p of PACKS) expect(packCost(s, p.id)).toBe(0);
    for (const o of s.shop!.offers) expect(offerCost(s, o) ?? 0).toBe(0);
    let r = s;
    for (let i = 0; i < 5; i++) {
      expect(rerollCost(r)).toBe(0);
      const next = reroll(r);
      expect(next).not.toBe(r);
      r = next;
    }
  });
  it('starts every night with +1 of every charge', () => {
    const n = startNight(s);
    const normal = startNight({ ...s, difficulty: 'normal' });
    expect(n.likesLeft).toBe(normal.likesLeft + 1);
    expect(n.reportsLeft).toBe(normal.reportsLeft + 1);
    expect(n.savesLeft).toBe(normal.savesLeft + 1);
    expect(n.shareCharges ?? getBalance('test').start.shares).toBe((normal.shareCharges ?? getBalance('normal').start.shares) + 1);
    expect(getBalance('test').start.follows).toBe(getBalance('normal').start.follows + 1);
  });
});

describe('short 🧠 numbers', () => {
  it('keeps big numbers short', () => {
    const { short, fmt } = require('../../theme');
    expect(short(999)).toBe('999');
    expect(short(1234)).toBe('1.2k');
    expect(short(16644)).toBe('16.6k');
    expect(short(166440)).toBe('166k');
    expect(short(1_250_000)).toBe('1.2M');
    expect(fmt(16644)).toBe('+16.6k');
    expect(fmt(-5)).toBe('−5');
  });
});
