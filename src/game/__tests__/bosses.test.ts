/** Weekend bosses: when they come, and what each one does to the hands. */
import { BASE } from '../balance';
import { bossEffect, BOSSES, BOSS_MAP } from '../bosses';
import { newSave } from '../economy';
import { ctxFromSave, finishNight, friendsOff, potNow, savesLeft, skipsLeft, startNight, upcomingPosts } from '../engine';
import { ChainPost, scorePot } from '../hands';
import { bossFor, bossTier, isBossNight, skipNight } from '../run';
import { BossId, SaveData, TypeId } from '../types';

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
    // no repeats
    expect(new Set([6, 13, 20].map((d) => bossFor(save, d))).size).toBe(3);
    const suns = [7, 14, 21].map((d) => bossFor(save, d));
    expect(new Set(suns).size).toBe(3);
  });

  it("boss nights (both) can't be skipped", () => {
    expect(isBossNight(6) && isBossNight(7)).toBe(true);
    const sat = { ...save, day: 6 };
    expect(skipNight(sat)).toBe(sat);
  });

  it('a run from before the bosses were redone gets new ones', () => {
    expect(BOSS_MAP[bossFor({ ...save, bossOrder: ['burnout', 'fatigue', 'overexposed'] as never }, 7)!].tier).toBe('major');
  });
});

/** Tonight with this boss (a night whose run draws it) */
function night(id: BossId, o: Partial<SaveData> = {}) {
  const day = BOSS_MAP[id].tier === 'minor' ? 6 : 7;
  for (let s = 1; s < 900; s++)
    if (bossFor(newSave(s), day) === id) {
      const save: SaveData = { ...newSave(s), day, ...o };
      const ctx = ctxFromSave(save);
      return { save, ctx, n: startNight(save, undefined, ctx) };
    }
  throw new Error(id);
}
const P = (id: string, type: TypeId, o: Partial<ChainPost> = {}): ChainPost => ({ id, type, seen: 5, ...o });
const FULL = [P('1', 'pets'), P('2', 'pets'), P('3', 'pets'), P('4', 'food'), P('5', 'food')];
const PAIRS = [P('1', 'pets'), P('2', 'pets'), P('3', 'food'), P('4', 'food'), P('5', 'travel')];
/** what these posts are worth on that night, after these hands */
const worthOf = (x: ReturnType<typeof night>, posts: ChainPost[], made: string[] = []) => potNow(x.ctx, { ...x.n, pot: { posts }, hands: made.map((id) => ({ id })) as never })!;
const plain = (posts: ChainPost[]) => scorePot(BASE, { posts }, 0).total;

describe('what each boss does', () => {
  it('every boss changes the night', () => {
    for (const { id } of BOSSES) {
      const e = bossEffect(id, BASE, newSave(1));
      expect(!!(e.balance || e.noLevels || e.hooks)).toBe(true);
    }
    expect(bossEffect(null, BASE, newSave(1))).toEqual({});
  });

  it('Shadowban: the category you liked most this week scores nothing, a Black & White post still does', () => {
    const x = night('shadowban', { weekLiked: { food: 9, pets: 4 } });
    expect(x.n.banned).toBe('food');
    expect(worthOf(x, FULL)).toMatchObject({ id: 'full', points: 15, mult: 5 });
    expect(worthOf(x, [...FULL.slice(0, 4), P('5', 'food', { wild: true })]).points).toBe(20);
    expect(night('shadowban', { weekLiked: {} }).n.banned).toBeDefined();
  });

  it('No Filter: rarities, filters and hashtags do nothing', () => {
    const h = worthOf(night('nofilter'), FULL.map((p) => ({ ...p, rarity: 'viral' as const, filter: 'goldhour' as const, seal: 'motivation' as const })));
    expect(h.total).toBe(plain(FULL));
    expect(h.clout).toBeUndefined();
  });

  it('Ghosted: your last friend is off, and one more after each hand', () => {
    const x = night('ghosted', { friends: ['pets.seen.4', 'food.seen.4'] });
    expect(friendsOff(x.ctx, x.n)).toBe(1);
    expect(worthOf(x, FULL).points).toBe(25 + 3 * 4);
    expect(worthOf(x, FULL, ['none']).points).toBe(25);
  });

  it('Repost Police: a kind you already made tonight scores a quarter', () => {
    const x = night('repost');
    expect(worthOf(x, FULL, ['triple']).total).toBe(plain(FULL));
    expect(worthOf(x, FULL, ['full']).mult).toBe(5 * BASE.bosses.repost);
  });

  it('Flop Era: the levels of your hands don\'t count', () => {
    const o = { handLevels: { full: 3 } };
    expect(worthOf(night('flopera', o), FULL).total).toBe(plain(FULL));
    expect(worthOf(night('repost', o), FULL).total).toBeGreaterThan(plain(FULL));
  });

  it('Early Night: one hand fewer', () => {
    expect(night('earlynight').n.handsLeft).toBe(night('repost').n.handsLeft - BASE.bosses.fewerHands);
  });

  it('Bad Signal: no saves, no next posts', () => {
    const { ctx, n } = night('badsignal');
    expect([savesLeft(ctx, n), upcomingPosts(ctx, n).length]).toEqual([0, 0]);
  });

  it('Cold Start: only the first hand scores half', () => {
    const x = night('coldstart');
    expect(worthOf(x, FULL)).toMatchObject({ mult: 5 * BASE.bosses.firstHand, boss: { op: 'x', by: { kind: 'boss' } } });
    expect(worthOf(x, FULL, ['none']).total).toBe(plain(FULL));
  });

  it('Ad Break: 4 more bad posts, gone after the night', () => {
    const { save, ctx, n } = night('adbreak');
    const bad = (d?: SaveData['deck']) => (d ?? []).filter((c) => c.type === 'ads').length;
    expect(bad(n.deck)).toBe(bad(save.deck) + BASE.bosses.moreBad);
    expect(new Set(n.deck!.map((c) => c.id)).size).toBe(n.deck!.length);
    expect(bad(finishNight(ctx, { ...n, ended: 'hands' }).deck)).toBe(bad(save.deck));
  });

  it('Sore Thumb: half the skips', () => {
    const { ctx, n } = night('sorethumb');
    expect(skipsLeft(ctx, n)).toBe(Math.ceil(BASE.sleep.skips * BASE.bosses.skips));
  });

  it('Low Effort: hands below a Full score half', () => {
    const x = night('loweffort');
    expect(worthOf(x, PAIRS).mult).toBe(2 * BASE.bosses.lowEffort);
    expect(worthOf(x, FULL).total).toBe(plain(FULL));
  });
});
