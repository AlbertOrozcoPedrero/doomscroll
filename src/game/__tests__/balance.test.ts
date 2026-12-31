/** Central balance: prices are multiples of 5, and Test mode is free with +1 of every charge. */
import { makeSave } from '../../../test/fixtures';
import { BASE, getBalance } from '../balance';
import { startNight, targetFor } from '../engine';
import { ensureShop, voucherCost } from '../shop';
import { categoryPerkCost, upgradeCost, UPGRADES } from '../economy';

const step = BASE.shop.priceStep;

describe('prices', () => {
  it('every price is a multiple of the price step', () => {
    const b = getBalance();
    for (let day = 1; day <= 21; day++) {
      const s = ensureShop(makeSave({ day, clout: 99999 }));
      for (const o of s.vouchers!.offers) {
        expect(voucherCost(s, o) % step).toBe(0);
      }
    }
    for (let lvl = 0; lvl <= 10; lvl++) {
      for (const u of UPGRADES) expect(upgradeCost(u.id, lvl, b) % step).toBe(0);
      expect(categoryPerkCost(lvl, b) % step).toBe(0);
    }
  });
});

describe('Test mode', () => {
  const s = ensureShop(makeSave({ day: 3, clout: 0, test: true }));
  it('the voucher is free', () => {
    expect(s.vouchers!.offers).toHaveLength(1);
    for (const o of s.vouchers!.offers) expect(voucherCost(s, o)).toBe(0);
  });
  it('starts every night with +1 of every charge', () => {
    const n = startNight(s);
    const normal = startNight({ ...s, test: false });
    expect(n.handsLeft).toBe(normal.handsLeft + 1);
  });
});

describe('short 🧠 numbers', () => {
  it('keeps big numbers short', () => {
    const { short, fmt, bigTotal } = require('../../theme');
    expect(short(999)).toBe('999');
    expect(short(1234)).toBe('1.2k');
    expect(short(16644)).toBe('16.6k');
    expect(short(166440)).toBe('166k');
    expect(short(1_250_000)).toBe('1.2M');
    expect(short(999_999)).toBe('999k');
    expect(short(999_999_999)).toBe('999M');
    expect(short(32_736_898_863)).toBe('32.7B');
    expect(bigTotal(9_999_999)).toBe('9,999,999');
    expect(bigTotal(32_736_898)).toBe('32.7M');
    expect(fmt(16644)).toBe('+16.6k');
    expect(fmt(-5)).toBe('−5');
  });
});

it('every night asks for more than the one before, each boss by at least as much as the last one did, and every target is a round number', () => {
  const t = Array.from({ length: BASE.run.rounds * 3 }, (_, i) => targetFor(BASE, i + 1));
  expect(BASE.target.nights).toHaveLength(t.length);
  for (let i = 1; i < t.length; i++) expect(t[i]).toBeGreaterThan(t[i - 1]);
  const boss = t.filter((_, i) => i % 3 === 2);
  for (let i = 2; i < boss.length; i++) expect(boss[i] - boss[i - 1]).toBeGreaterThanOrEqual(boss[i - 1] - boss[i - 2]);
  // 3 figures at most, then zeros
  for (const x of t) expect(`${x}`).toMatch(/^\d{1,3}0+$/);
});
