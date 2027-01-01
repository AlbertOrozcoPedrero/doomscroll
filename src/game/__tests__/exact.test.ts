/** Everything does exactly what its text says: the ones that didn't (2026-12-31). */
import { BASE } from '../balance';
import { bossOrderFor, BOSSES } from '../bosses';
import { BAD_KINDS, BAD_POSTS } from '../deck';
import { startAs, newSave } from '../economy';
import { applyResult, carryOn, ctxFromSave, finishNight, handFacts, applyObject, nightPays, savesLeft, skipsLeft, startNight } from '../engine';
import { drawFriends, friendOdds, friendPool, FRIEND_MAP, friendText } from '../friends';
import { ChainPost, scorePot } from '../hands';
import { rngFor } from '../rng';
import { bossFor } from '../run';
import type { BossId, NightState, SaveData } from '../types';

const run = (more: Partial<SaveData> = {}): SaveData => ({ ...newSave(7), bossOrder: undefined, ...more }) as SaveData;
/** A run on a night with this boss */
const withBoss = (id: BossId, more: Partial<SaveData> = {}): SaveData => {
  const tier = BOSSES.find((b) => b.id === id)!.tier;
  for (let seed = 1; seed < 400; seed++) for (const day of [3, 6]) {
    const s = run({ seed, day, bossOrder: bossOrderFor(seed), ...more });
    if (bossFor(s, day) === id) return s;
  }
  throw new Error(`no ${tier} ${id}`);
};
const post = (i: number, type: ChainPost['type']): ChainPost => ({ id: `p${i}`, type, seen: 5, liked: true });

describe('VIP List: Rare friends show up 2× as often', () => {
  const share = (save: SaveData, pool = friendPool(save, BASE)) => {
    const odds = friendOdds(pool, save, BASE);
    const all = odds.reduce((a, w) => a + w, 0);
    return odds.reduce((a, w, i) => a + (pool[i].rarity === 'rare' ? w : 0), 0) / all;
  };
  const vip = (s: SaveData) => ({ ...s, upgrades: { ...s.upgrades, vip: 1 } });

  it('exactly twice the chance, whoever you follow', () => {
    for (const friends of [[], ['again', 'copy'].map((x) => `rule.${x}`), Object.values(FRIEND_MAP).filter((f) => f.rarity === 'common').map((f) => f.id)]) {
      const s = run({ friends });
      expect(share(vip(s))).toBeCloseTo(2 * share(s), 10);
    }
  });
  it('as drawn', () => {
    const rare = (s: SaveData) => { let n = 0; for (let i = 0; i < 20000; i++) if (drawFriends(s, friendPool(s, BASE), 1, BASE, rngFor(i, 'vip'))[0].rarity === 'rare') n++; return n; };
    const x = rare(vip(run())) / rare(run());
    expect(x).toBeGreaterThan(1.88);
    expect(x).toBeLessThan(2.12);
  });
  it('the others keep their odds between them, and only Rare ones left is fine', () => {
    const s = vip(run());
    const pool = friendPool(s, BASE);
    const odds = friendOdds(pool, s, BASE);
    const at = (r: string) => odds[pool.findIndex((f) => f.rarity === r)];
    expect(at('common') / at('uncommon')).toBeCloseTo(BASE.friends.weight.common / BASE.friends.weight.uncommon, 10);
    expect(share(s, pool.filter((f) => f.rarity === 'rare'))).toBe(1);
  });
});

it("a boss's cut is exactly that, for Nia & Niko too", () => {
  const five = [0, 1, 2, 3, 4].map((i) => post(i, 'pets'));
  for (const even of [false, true]) {
    const b = { ...BASE, hand: { ...BASE.hand, even } };
    const full = scorePot(b, { posts: five }, 0);
    const cut = scorePot({ ...b, tonight: { repeat: 0.25 } }, { posts: five }, 0, undefined, [], undefined, ['five']);
    expect(cut.total).toBe(Math.round(full.total * 0.25));
    // (what the scoring shows adds up to it)
    expect(Math.round((cut.even ?? cut.points) * (cut.even === undefined ? cut.mult : cut.even + cut.boss!.delta))).toBe(cut.total);
  }
});

describe('Ghosted: a friend that is off does nothing at all', () => {
  it('no skips from the last one, all of them from another', () => {
    const skips = (friends: string[]) => { const s = withBoss('ghosted', { friends }); return skipsLeft(ctxFromSave(s), startNight(s)); };
    expect(skips(['rule.skips.6'])).toBe(BASE.sleep.skips);
    expect(skips(['rule.skips.6', 'pets.seen.4'])).toBe(BASE.sleep.skips + 6);
  });
  it('nothing from them when you beat the target either', () => {
    const s = withBoss('ghosted', { friends: ['rule.pay.3', 'pets.seen.4'] });
    const ctx = ctxFromSave(s);
    const n = startNight(s);
    expect(nightPays(ctx, n)).toHaveLength(1);
    const h = scorePot(ctx.b, { posts: [0, 1, 2, 3, 4].map((i) => post(i, 'pets')) }, 0);
    expect(nightPays(ctx, { ...n, hands: [h] })).toHaveLength(0);
  });
  it('nor what they do in the morning', () => {
    const s = withBoss('ghosted', { friends: ['rule.object'] });
    const after = (save: SaveData) => { const n: NightState = { ...startNight(save), earned: 1e9, ended: 'target' }; return applyResult(save, finishNight(ctxFromSave(save), n)); };
    expect(after(s).objects ?? []).toHaveLength(0);
    expect(after(withBoss('repost', { friends: ['rule.object'] })).objects).toHaveLength(1);
  });
});

it('the friends that count your feed see it as it is now, not as the target started', () => {
  const s = run();
  const ctx = ctxFromSave(s);
  const n = startNight(s);
  expect(handFacts(ctx, n)).toMatchObject({ thin: 0, joined: 0, layered: 0 });
  expect(handFacts(ctx, applyObject(ctx, n, 'make.viral')).layered).toBe(1);
  expect(handFacts(ctx, applyObject(ctx, n, 'make.delete')).thin).toBe(1);
  expect(handFacts(ctx, applyObject(ctx, n, 'copy.2')).joined).toBe(2);
});

it("Ad Break's bad posts aren't posts your feed has gained", () => {
  const s = withBoss('adbreak');
  expect(handFacts(ctxFromSave(s), startNight(s)).joined).toBe(0);
});

it('a friend that joins during a target gives all it says on that one too', () => {
  const s = run();
  const was = ctxFromSave(s);
  const n = { ...startNight(s), sleepiness: (100 / BASE.sleep.skips) * 5 };
  expect(skipsLeft(was, n)).toBe(BASE.sleep.skips - 5);
  const withSkips = ctxFromSave({ ...s, friends: ['rule.skips.6'] });
  expect(skipsLeft(withSkips, carryOn(was, withSkips, n))).toBe(BASE.sleep.skips + 1);
  const withLikes = ctxFromSave({ ...s, friends: ['rule.likes.5'] });
  const after = carryOn(was, withLikes, n);
  expect(after.likesLeft).toBe(n.likesLeft + BASE.hand.size);
  expect(savesLeft(withLikes, after)).toBe(0);
  const slot = ctxFromSave({ ...s, extraSlots: 1 });
  expect(skipsLeft(slot, carryOn(was, slot, n))).toBe(BASE.sleep.skips - 5 - BASE.objects.slotSkips);
  expect(carryOn(was, was, n)).toBe(n);
});

it("Rage bait: a post you delete is one of the good posts you can't like", () => {
  const s = run();
  const ctx = ctxFromSave(s);
  expect(applyObject(ctx, { ...startNight(s), noLikes: 2 }, 'make.delete').noLikes).toBe(1);
});

it('every boss and bad post says it in the first person', () => {
  for (const k of BAD_KINDS) expect(BAD_POSTS[k].text(BASE)).toMatch(/^I /);
  for (const b of BOSSES) expect(b.description).toMatch(/\b(I|my)\b/);
  expect(friendText(FRIEND_MAP['rule.again'])).toMatch(/last scoring post/);
  expect(startAs(newSave(1), 'pip').character).toBe('pip');
});
