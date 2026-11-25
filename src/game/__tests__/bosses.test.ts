import { BOSS_MAP } from '../bosses';
import { newSave } from '../economy';
import { ctxFromSave, nextPost, startNight, typeWeight } from '../engine';
import { bossFor, bossTier, isBossNight, skipNight } from '../run';

describe('weekend bosses', () => {
  const save = newSave(3);
  it('Saturday has a minor boss, Sunday the major one, every week', () => {
    for (const w of [0, 1, 2]) {
      const sat = 6 + w * 7;
      expect(bossTier(sat)).toBe('minor');
      expect(bossTier(sat + 1)).toBe('major');
      expect(BOSS_MAP[bossFor(save, sat)!].tier).toBe('minor');
      expect(BOSS_MAP[bossFor(save, sat + 1)!].tier).toBe('major');
      expect(bossFor(save, sat - 1)).toBeNull();
    }
    const sats = [6, 13, 20].map((d) => bossFor(save, d));
    expect(new Set(sats).size).toBe(3); // no repeats in a run
  });

  it("boss nights (both) can't be skipped", () => {
    expect(isBossNight(6) && isBossNight(7)).toBe(true);
    const sat = { ...save, day: 6 };
    expect(skipNight(sat)).toBe(sat);
  });

  it('minor bosses do what they say', () => {
    const at = (id: string) => {
      // find a seed whose first Saturday is this boss
      for (let s = 1; s < 500; s++) if (bossFor(newSave(s), 6) === id) return { ...newSave(s), day: 6 };
      throw new Error(id);
    };
    const ad = at('adbreak');
    const normal = { ...ad, day: 5 };
    expect(typeWeight(ctxFromSave(ad), startNight(ad), 'ads')).toBeCloseTo(typeWeight(ctxFromSave(normal), startNight(normal), 'ads') * ctxFromSave(ad).b.bosses.adBreakMult);
    const qc = at('quietchat');
    const withFriend = { ...qc, friends: ['food-see'] };
    expect(ctxFromSave(withFriend).shareFriends).toEqual([]);
    expect(ctxFromSave(withFriend).hooks.length).toBe(1); // friends still work
    const dim = at('dimscreen');
    const n0 = startNight(dim);
    const n1 = nextPost(ctxFromSave(dim), n0);
    expect(n0.battery - n1.battery).toBeCloseTo(ctxFromSave(dim).b.battery.perSwipe * ctxFromSave(dim).b.bosses.dimBatteryMult, 1);
    const sl = at('slump');
    let n = startNight(sl);
    const c = ctxFromSave(sl);
    for (let i = 0; i < 40; i++) n = nextPost(c, { ...n, sleepiness: 0, battery: 100 });
    expect(n.posts.some((p) => p.viewSteps.some((s) => s.source.includes('Slump')))).toBe(true);
  });
});
