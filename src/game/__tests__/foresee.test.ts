/** Reveal: the upcoming-posts strip shows nothing by default; the Reveal upgrade adds posts (capped). */
import { makeNight, makeSave } from '../../../test/fixtures';
import { getBalance } from '../balance';
import { ctxFromSave, foreseeCount, upcomingPosts } from '../engine';
import { UPGRADES } from '../economy';

const B = getBalance('normal');
const withUp = (foresee: number) => makeSave({ upgrades: { ...makeSave().upgrades, foresee } });

describe('reveal', () => {
  it('you foresee nothing by default', () => {
    const s = makeSave();
    const ctx = ctxFromSave(s);
    expect(foreseeCount(ctx)).toBe(0);
    expect(upcomingPosts(ctx, makeNight(s))).toEqual([]);
  });

  it('the Reveal upgrade adds 1 a level, up to its max level', () => {
    expect(foreseeCount(ctxFromSave(withUp(1)))).toBe(1);
    expect(foreseeCount(ctxFromSave(withUp(3)))).toBe(3);
    const u = UPGRADES.find((x) => x.id === 'foresee')!;
    expect(u.maxLevel?.(B)).toBe(B.foresee.maxLevel);
    expect(u.describe(2, B)).toBe('Reveal the next 2 posts');
    expect(u.name).toBe('Reveal');
  });

  it('the strip shows that many posts, capped at the strip size', () => {
    const s = withUp(2);
    expect(upcomingPosts(ctxFromSave(s), makeNight(s))).toHaveLength(2);
    expect(foreseeCount(ctxFromSave(withUp(B.foresee.maxLevel)))).toBeLessThanOrEqual(B.foresee.max);
  });
});
