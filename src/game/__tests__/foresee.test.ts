/** Reveal: the upcoming-posts strip shows nothing by default; the Reveal upgrade, friends and items add posts (they stack, capped). */
import { makeNight, makeSave } from '../../../test/fixtures';
import { getBalance } from '../balance';
import { ctxFromSave, foreseeCount, nextPost, upcomingPosts, useItem } from '../engine';
import { itemInfo } from '../items';
import { collectionEntries } from '../collection';
import { UPGRADES } from '../economy';
import { FRIEND_MAP } from '../friends';
import { FX } from '../testing/sampleFriends';
import { AMOUNTS } from '../testing/sampleItems';

const B = getBalance('normal');
const withUp = (foresee: number, friends: string[] = []) => makeSave({ friends, upgrades: { ...makeSave().upgrades, foresee } });

describe('reveal', () => {
  it('you foresee nothing by default', () => {
    const s = makeSave({ friends: [] });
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

  it('friends and the upgrade stack (Reveal 1 + The Snoop = 1 + 2), capped at the strip size', () => {
    expect(foreseeCount(ctxFromSave(withUp(1, ['snoop'])))).toBe(1 + FX.foresee);
    expect(foreseeCount(ctxFromSave(withUp(0, ['snoop', 'insider'])))).toBe(FX.foresee + FX.foreseeBig);
    const s = withUp(1, ['snoop']);
    expect(upcomingPosts(ctxFromSave(s), makeNight(s))).toHaveLength(1 + FX.foresee);
    expect(foreseeCount(ctxFromSave(withUp(B.foresee.maxLevel, ['snoop', 'insider'])))).toBeLessThanOrEqual(B.foresee.max);
    expect(['snoop', 'insider', 'oracle', 'grandpa'].map((id) => FRIEND_MAP[id].rarity)).toEqual(['common', 'uncommon', 'rare', 'legend']);
  });

  it('Reveal items add to it tonight, 1 less each scroll', () => {
    const s = withUp(1);
    const ctx = ctxFromSave(s);
    const key = 'sneakpreview';
    expect(itemInfo(key).family).toBe('reveal');
    let n = useItem(ctx, makeNight(s, { items: [key] }), 0);
    expect(n.revealBonus).toBe(AMOUNTS.revealUncommon);
    expect(foreseeCount(ctx, n)).toBe(1 + AMOUNTS.revealUncommon);
    expect(upcomingPosts(ctx, n)).toHaveLength(1 + AMOUNTS.revealUncommon);
    n = nextPost(ctx, { ...n, sleepiness: 0 });
    expect(foreseeCount(ctx, n)).toBe(AMOUNTS.revealUncommon);
    expect(['peek', 'sneakpreview', 'spoileralert', 'crystalball'].map((k) => itemInfo(k).rarity)).toEqual(['common', 'uncommon', 'rare', 'legend']);
  });

  it('reveal friends sit in their own Reveal group in the collection', () => {
    const all = collectionEntries();
    for (const id of ['snoop', 'insider', 'oracle', 'grandpa']) expect(all.find((e) => e.id === id)!.group).toBe('reveal');
    expect(all.find((e) => e.id === 'peek')!.group).toBe('reveal');
  });
});
