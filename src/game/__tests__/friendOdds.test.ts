/** Friend offers: a rarity first (its share from balance), then any friend of that rarity with the same chance. */
import { makeSave } from '../../../test/fixtures';
import { getBalance } from '../balance';
import { FRIEND_MAP } from '../friends';
import { friendCandidates, friendOfferWeights, packKeys, PACK_MAP } from '../shop';
import { rngFor } from '../rng';

describe('friend offer odds', () => {
  const save = makeSave({ friends: [] });
  const cands = friendCandidates(save);
  const w = friendOfferWeights(save, cands);
  const share = (r: string) => cands.reduce((a, f, i) => a + (FRIEND_MAP[f.id].rarity === r ? w[i] : 0), 0);

  it('each rarity gets its share, however many friends it has', () => {
    const rw = getBalance('normal').friends.rarityWeights;
    for (const r of ['common', 'uncommon', 'rare', 'legend'] as const) expect(share(r)).toBeCloseTo(rw[r], 6);
  });

  it('every friend of a rarity has the same chance', () => {
    for (const r of ['common', 'uncommon', 'rare', 'legend']) {
      const ws = cands.map((f, i) => (FRIEND_MAP[f.id].rarity === r ? w[i] : null)).filter((x): x is number => x !== null);
      expect(ws.length).toBeGreaterThan(0);
      expect(new Set(ws.map((x) => x.toFixed(9))).size).toBe(1);
    }
  });

  it('packs follow the odds: commons are most of the cards, legends are rare', () => {
    const pack = Object.values(PACK_MAP).find((p) => p.kind === 'friends')!;
    const count: Record<string, number> = {};
    for (let i = 0; i < 3000; i++) for (const id of packKeys(save, { ...pack, size: 1 }, rngFor(7, 'odds', i))) count[FRIEND_MAP[id].rarity] = (count[FRIEND_MAP[id].rarity] ?? 0) + 1;
    expect(count.common / 3000).toBeGreaterThan(0.6);
    expect((count.legend ?? 0) / 3000).toBeLessThan(0.03);
  });
});
