/** Friends that are Hyped, Trending or Viral themselves (friends.ts `buzz`). */
import { makeSave } from '../../../test/fixtures';
import { BASE } from '../balance';
import { friendLines } from '../currently';
import { ctxFromSave } from '../engine';
import { addFriend, FRIEND_MAP, friendIn, friendsOf, friendSellValue, rollBuzz, sellFriend } from '../friends';
import { buyFriend, friendCost, rollSuggestions } from '../friendShop';
import { ChainPost, scorePot } from '../hands';
import { mulberry32 } from '../rng';
import { migrateSave } from '../storage';
import { Buzz, SaveData } from '../types';

const B = BASE.friends.buzz;
const pets: ChainPost[] = Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, type: 'pets', seen: 5 }));
const score = (friends: string[], buzz: Record<string, Buzz> = {}) => {
  const ctx = ctxFromSave(makeSave({ friends, buzz }));
  return scorePot(ctx.b, { posts: pets }, 0, () => '', ctx.friends);
};

describe('what it gives every hand', () => {
  it('Hyped dopamine, Trending Rush, Viral ×Rush, even from a friend that does nothing in this hand', () => {
    const plain = score(['food.seen.4']);
    expect(score(['food.seen.4'], { 'food.seen.4': 'rare' }).points).toBe(plain.points + B.hyped);
    expect(score(['food.seen.4'], { 'food.seen.4': 'trending' }).mult).toBe(plain.mult + B.trending);
    expect(score(['food.seen.4'], { 'food.seen.4': 'viral' }).mult).toBe(plain.mult * B.viral);
  });

  it('in bar order: what adds before what the friend does, what multiplies after it', () => {
    const base = score([]).mult;
    // (penta.like.x3: ×3 on this hand)
    expect(score(['penta.like.x3'], { 'penta.like.x3': 'trending' }).mult).toBe((base + B.trending) * 3);
    expect(score(['food.seen.4', 'risk.like.3'], { 'food.seen.4': 'viral' }).mult).toBe(base * B.viral + 3);
    expect(score(['risk.like.3', 'food.seen.4'], { 'food.seen.4': 'viral' }).mult).toBe((base + 3) * B.viral);
  });

  it('a copy keeps its own, and does not copy its neighbour\'s', () => {
    const own = ctxFromSave(makeSave({ friends: ['rule.copy', 'risk.like.3'], buzz: { 'risk.like.3': 'viral' } })).friends;
    expect(own.map((f) => f.buzz)).toEqual([undefined, 'viral']);
    expect(ctxFromSave(makeSave({ friends: ['rule.copy', 'risk.like.3'], buzz: { 'rule.copy': 'rare' } })).friends.map((f) => f.buzz)).toEqual(['rare', undefined]);
  });
});

describe('getting one', () => {
  it('comes up as often as the balance says, and more often with the Talent Scout voucher', () => {
    const count = (scout = 0) => {
      const s = makeSave({ upgrades: { ...makeSave().upgrades, scout } });
      const r = mulberry32(5);
      const out = { rare: 0, trending: 0, viral: 0, none: 0 };
      for (let i = 0; i < 40000; i++) out[rollBuzz(s, BASE, r) ?? 'none']++;
      return out;
    };
    for (const id of ['rare', 'trending', 'viral'] as const) {
      expect(count()[id] / 40000).toBeCloseTo(B.odds[id], 1.8);
      expect(count(1)[id] / 40000).toBeCloseTo(B.odds[id] * BASE.friends.scout, 1.8);
    }
  });

  it('is on offer the same way every time you look, and costs more', () => {
    const seed = Array.from({ length: 400 }, (_, i) => i + 1).find((x) => rollSuggestions(makeSave({ seed: x, day: 2 })).friends.some((o) => o.buzz))!;
    const save = makeSave({ seed, day: 2, clout: 50 });
    const { friends, objects } = rollSuggestions(save);
    expect(rollSuggestions(save).friends).toEqual(friends);
    const o = friends.find((x) => x.buzz)!;
    const cost = friendCost(save, o.friend, o.buzz);
    expect(cost).toBe(friendCost(save, o.friend) + B.price[o.buzz!]);
    const after = buyFriend({ ...save, shop: { day: 2, rerolls: 0, offers: [], packs: [], friends, objects } } as SaveData, o.id);
    expect(after.clout).toBe(50 - cost);
    expect(friendsOf(after).map((f) => f.buzz)).toEqual([o.buzz]);
  });

  it('sells for more; the same friend back without it is a plain one', () => {
    const save = addFriend(makeSave({ clout: 0 }), 'penta.like.x3', BASE, 'viral');
    const f = FRIEND_MAP['penta.like.x3'];
    expect(friendSellValue(friendIn(save, f.id)!, BASE)).toBe(Math.floor((BASE.friends.price[f.rarity] + B.price.viral) * BASE.friends.sellShare));
    const sold = sellFriend(save, 0, BASE);
    expect(sold.clout).toBe(friendSellValue({ ...f, buzz: 'viral' }, BASE));
    expect(friendsOf(addFriend(sold, f.id, BASE))[0].buzz).toBeUndefined();
  });

  it('its tooltip says so in a line of its own, and a saved run keeps it', () => {
    expect(friendLines({ ...FRIEND_MAP['pets.seen.4'], buzz: 'viral' }, 'x').map((l) => l.text)).toEqual(['x', `[icon:flame] Viral: every hit ×${B.viral} Rush`]);
    expect(friendLines(FRIEND_MAP['pets.seen.4'], 'x')).toHaveLength(1);
    const kept = migrateSave(JSON.parse(JSON.stringify(makeSave({ friends: ['pets.seen.4'], buzz: { 'pets.seen.4': 'rare' } }))));
    expect(friendsOf(kept!)[0].buzz).toBe('rare');
  });
});
