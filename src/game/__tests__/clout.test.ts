/**
 * Clout: the shop's money, apart from dopamine (the night's score). Balatro-like cash-out when you pass a
 * night: the night's pay (3 / a minor boss 4 / a major one 5), +1 per like left, +1 interest per 5 held (max 5),
 * + #motivation likes. Missing the target pays nothing. A run starts with 4.
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { BASE } from '../balance';
import { applyResult, ctxFromSave, finishNight, nightPayout, startNight } from '../engine';
import { newSave } from '../economy';
import { makeSave } from '../../../test/fixtures';

describe('clout', () => {
  it('a run starts with 4', () => {
    expect(newSave(1).clout).toBe(BASE.clout.start);
  });

  it('pays the night (3, a minor boss 4, a major one 5), likes left, interest; nothing when you miss', () => {
    const r = (day: number, handsLeft = 0, passed = true) => ({ day, passed, handsLeft });
    expect(nightPayout(0, r(1), BASE)).toEqual({ night: 3, likes: 0, interest: 0, seals: 0, filters: 0, total: 3 });
    expect(nightPayout(0, r(3), BASE).night).toBe(4);
    expect(nightPayout(0, r(6), BASE).night).toBe(5);
    expect(nightPayout(0, r(1, 2), BASE).likes).toBe(2);
    expect(nightPayout(12, r(1), BASE).interest).toBe(2);
    expect(nightPayout(100, r(1), BASE).interest).toBe(5);
    expect(nightPayout(100, r(1, 3, false), BASE).total).toBe(0);
  });

  it('a passed night adds its pay to your clout; dopamine above the target no longer does', () => {
    const save = makeSave({ clout: 10 });
    const ctx = ctxFromSave(save);
    const night = { ...startNight(save, 1, ctx), earned: 10_000, handsLeft: 2, ended: 'asleep' as const };
    const after = applyResult(save, finishNight(ctx, night));
    // 3 (night) + 2 (likes left) + 2 (interest on 10)
    expect(after.clout).toBe(10 + 3 + 2 + 2);
    expect(after.lastPayout).toEqual({ night: 3, likes: 2, interest: 2, seals: 0, filters: 0, total: 7 });
  });

  it('prices are in clout (Balatro-like)', () => {
    expect(BASE.packs.kinds.category.price).toBe(4);
    expect(BASE.shop.priceStep).toBe(1);
  });
});
