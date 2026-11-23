/** Foresight: the upcoming-posts strip shows nothing by default; the Foresight upgrade and friends add posts (they stack, capped). */
import { makeNight, makeSave } from '../../../test/fixtures';
import { getBalance } from '../balance';
import { ctxFromSave, foreseeCount, upcomingPosts } from '../engine';
import { UPGRADES } from '../economy';
import { FRIEND_MAP } from '../friends';

const B = getBalance('normal');
const withUp = (foresee: number, friends: string[] = []) => makeSave({ friends, upgrades: { ...makeSave().upgrades, foresee } });

describe('foresight', () => {
  it('you foresee nothing by default', () => {
    const s = makeSave({ friends: [] });
    const ctx = ctxFromSave(s);
    expect(foreseeCount(ctx)).toBe(0);
    expect(upcomingPosts(ctx, makeNight(s))).toEqual([]);
  });

  it('the Foresight upgrade adds 1 a level, up to its max level', () => {
    expect(foreseeCount(ctxFromSave(withUp(1)))).toBe(1);
    expect(foreseeCount(ctxFromSave(withUp(3)))).toBe(3);
    const u = UPGRADES.find((x) => x.id === 'foresee')!;
    expect(u.maxLevel?.(B)).toBe(B.foresee.maxLevel);
    expect(u.describe(2, B)).toBe('See the next 2 posts coming');
  });

  it('friends and the upgrade stack (Foresight 1 + The Snoop = 1 + 2), capped at the strip size', () => {
    expect(foreseeCount(ctxFromSave(withUp(1, ['snoop'])))).toBe(1 + B.friendFx.foresee);
    expect(foreseeCount(ctxFromSave(withUp(0, ['snoop', 'insider'])))).toBe(B.friendFx.foresee + B.friendFx.foreseeBig);
    const s = withUp(1, ['snoop']);
    expect(upcomingPosts(ctxFromSave(s), makeNight(s))).toHaveLength(1 + B.friendFx.foresee);
    expect(foreseeCount(ctxFromSave(withUp(B.foresee.maxLevel, ['snoop', 'insider'])))).toBeLessThanOrEqual(B.foresee.max);
    expect(FRIEND_MAP.snoop.rarity).toBe('common');
    expect(FRIEND_MAP.insider.rarity).toBe('uncommon');
  });
});
