/** Reveal: the upcoming-posts strip shows the next 3 by default (balance start.foresee); Sneak Peek adds posts (capped). */
import { makeNight, makeSave } from '../../../test/fixtures';
import { getBalance } from '../balance';
import { ctxFromSave, foreseeCount, upcomingPosts } from '../engine';
import { STEPS, UPGRADES } from '../economy';

const B = getBalance();
const withUp = (foresee: number) => makeSave({ upgrades: { ...makeSave().upgrades, foresee } });

describe('reveal', () => {
  it('you foresee the next posts from the start', () => {
    const s = makeSave();
    const ctx = ctxFromSave(s);
    expect(B.start.foresee).toBe(3);
    expect(foreseeCount(ctx)).toBe(3);
    expect(upcomingPosts(ctx, makeNight(s))).toHaveLength(3);
  });

  it('Sneak Peek adds 1 a step', () => {
    expect(foreseeCount(ctxFromSave(withUp(1)))).toBe(4);
    expect(foreseeCount(ctxFromSave(withUp(2)))).toBe(5);
    const u = UPGRADES.find((x) => x.id === 'foresee')!;
    expect(u.describe(B, 1)).toBe('[foresee:Foresee] 1 more post');
    expect(u.name).toBe('Sneak Peek');
  });

  it('the strip shows that many posts, capped at the strip size', () => {
    const s = withUp(2);
    expect(upcomingPosts(ctxFromSave(s), makeNight(s))).toHaveLength(5);
    expect(foreseeCount(ctxFromSave(withUp(STEPS)))).toBeLessThanOrEqual(B.foresee.max);
  });
});
