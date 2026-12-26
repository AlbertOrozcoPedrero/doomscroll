/** Reveal: the upcoming-posts strip shows the next 3 by default (balance start.foresee); the Reveal upgrade adds posts (capped). */
import { makeNight, makeSave } from '../../../test/fixtures';
import { getBalance } from '../balance';
import { ctxFromSave, foreseeCount, upcomingPosts } from '../engine';
import { UPGRADES } from '../economy';

const B = getBalance('normal');
const withUp = (foresee: number) => makeSave({ upgrades: { ...makeSave().upgrades, foresee } });

describe('reveal', () => {
  it('you foresee the next posts from the start', () => {
    const s = makeSave();
    const ctx = ctxFromSave(s);
    expect(B.start.foresee).toBe(3);
    expect(foreseeCount(ctx)).toBe(3);
    expect(upcomingPosts(ctx, makeNight(s))).toHaveLength(3);
  });

  it('the Reveal upgrade adds 1 a level, up to its max level', () => {
    expect(foreseeCount(ctxFromSave(withUp(1)))).toBe(4);
    expect(foreseeCount(ctxFromSave(withUp(3)))).toBe(6);
    const u = UPGRADES.find((x) => x.id === 'foresee')!;
    expect(u.maxLevel?.(B)).toBe(B.foresee.maxLevel);
    expect(u.describe(2, B)).toBe('Foresee the next 5 posts');
    expect(u.name).toBe('Foresee');
  });

  it('the strip shows that many posts, capped at the strip size', () => {
    const s = withUp(2);
    expect(upcomingPosts(ctxFromSave(s), makeNight(s))).toHaveLength(5);
    expect(foreseeCount(ctxFromSave(withUp(B.foresee.maxLevel)))).toBeLessThanOrEqual(B.foresee.max);
  });
});
