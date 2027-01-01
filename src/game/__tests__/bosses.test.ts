/** Bosses: when they come, and what each one does to the hands. */
import { BASE } from '../balance';
import { bossEffect, BOSSES, BOSS_MAP } from '../bosses';
import { newSave } from '../economy';
import { applyObjectWhy, applyResult, canLike, ctxFromSave, finishNight, friendsOff, likeCurrent, mustStay, nextPost, nightTarget, paySeals, potNow, saveWhy, savesLeft, skipsLeft, startNight, targetFor, undecided, upcomingPosts } from '../engine';
import { runBalance } from '../runBalance';
import { ChainPost, scorePot } from '../hands';
import { bossFor, bossTier, totalNights } from '../run';
import { BossId, NightState, SaveData, TypeId } from '../types';

describe('when they come', () => {
  const save = newSave(3);
  const BOSS_DAYS = [3, 6, 9, 12, 15, 18, 21, 24];
  it('every third night: a minor one, then a major one, the last one final', () => {
    expect(totalNights(save)).toBe(24);
    expect(Array.from({ length: 24 }, (_, i) => i + 1).filter((d) => bossFor(save, d))).toEqual(BOSS_DAYS);
    expect(BOSS_DAYS.map((d) => bossTier(d))).toEqual(['minor', 'major', 'minor', 'major', 'minor', 'major', 'minor', 'final']);
    for (const d of BOSS_DAYS) expect(BOSS_MAP[bossFor(save, d)!].tier).toBe(bossTier(d));
  });

  it('no repeats in a run, a run from before (3 major ones drawn) included', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = newSave(seed);
      expect(new Set(BOSS_DAYS.map((d) => bossFor(s, d))).size).toBe(8);
      const old = { ...s, bossOrder: s.bossOrder.slice(0, 3) };
      expect(new Set(BOSS_DAYS.map((d) => bossFor(old, d))).size).toBe(8);
    }
  });

  it('a run from before the bosses were redone gets new ones', () => {
    expect(BOSS_MAP[bossFor({ ...save, bossOrder: ['burnout', 'fatigue', 'overexposed'] as never }, 6)!].tier).toBe('major');
  });
});

/** Tonight with this boss (a night whose run draws it) */
function night(id: BossId, o: Partial<SaveData> = {}) {
  const day = { minor: 3, major: 6, final: 24 }[BOSS_MAP[id].tier];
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
      expect(!!(e.balance || e.noLevels || e.hooks || e.target)).toBe(true);
    }
    expect(bossEffect(null, BASE, newSave(1))).toEqual({});
  });

  it('Shadowban: the category you liked most since the last boss scores nothing, a Black & White post still does', () => {
    const x = night('shadowban', { weekLiked: { food: 9, pets: 4 } });
    expect(x.n.banned).toBe('food');
    expect(worthOf(x, FULL)).toMatchObject({ id: 'full', points: 20 + 15, mult: 5 });
    expect(worthOf(x, [...FULL.slice(0, 4), P('5', 'food', { wild: true })]).points).toBe(25 + 20);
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
    expect(worthOf(x, FULL).points).toBe(45 + 3 * 4);
    expect(worthOf(x, FULL, ['none']).points).toBe(45);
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

  it('Bedtime: one hand fewer', () => {
    expect(night('earlynight').n.likesLeft).toBe(night('repost').n.likesLeft - BASE.bosses.fewerHands * BASE.hand.size);
  });

  it('Bad Signal: no saves, no next posts', () => {
    const { ctx, n } = night('badsignal');
    expect([savesLeft(ctx, n), upcomingPosts(ctx, n).length]).toEqual([0, 0]);
  });

  it('Buffering: the next posts still show, without their layers', () => {
    const { ctx, n } = night('buffering');
    expect(BASE.foresee.layers).toBe(true);
    expect(ctx.b.foresee.layers).toBe(false);
    expect(upcomingPosts(ctx, n).length).toBe(BASE.start.foresee);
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

  /** Likes every good post it can until `hits` hands more have scored */
  const make = (x: ReturnType<typeof night>, n: NightState, hits = 1) => {
    const until = (n.hands?.length ?? 0) + hits;
    for (let g = 0; g < 200 && (n.hands?.length ?? 0) < until; g++) n = canLike(n) ? likeCurrent(n, x.ctx) : nextPost(x.ctx, n);
    expect(n.hands!.length).toBeGreaterThanOrEqual(until);
    return n;
  };
  /** (a target it can't reach, so it goes on) */
  const long = (x: ReturnType<typeof night>) => ({ ...x.n, target: 1e9 });

  it('Paywall: each hit costs clout, never more than you have', () => {
    const cost = BASE.bosses.hitCost;
    const x = night('paywall', { clout: cost + 1, friends: [] });
    const one = make(x, long(x));
    const paid = paySeals(x.save, one);
    expect(paid.clout - (one.sealBank ?? 0)).toBe(1);
    // (the same night again takes nothing more)
    expect(paySeals(paid, one)).toBe(paid);
    const poor = night('paywall', { clout: 1, friends: [] });
    const n = make(poor, long(poor), 2);
    expect(paySeals(poor.save, n).clout).toBeGreaterThanOrEqual(0);
    expect(n.lost).toBeLessThanOrEqual(1 + (n.sealBank ?? 0));
    // it's out of your clout for good once the target is beaten
    const r = finishNight(x.ctx, { ...one, target: 0 });
    const after = applyResult(x.save, r);
    expect(after.clout).toBe(paid.clout + after.lastPayout!.total);
  });

  it('Demonetized: the hit it picked takes all your clout, and it picks another after each', () => {
    const x = night('demonetized', { clout: 40, friends: [] });
    expect(x.n.taxed).toBeDefined();
    expect(x.n.taxed).not.toBe('none');
    const after = make(x, { ...long(x), taxed: undefined });
    const id = after.hands![0].id;
    const hit = make(x, { ...long(x), taxed: id });
    expect(paySeals(x.save, hit).clout).toBe(0);
    expect(make(x, { ...long(x), taxed: id === 'five' ? 'four' : 'five' }).lost).toBeUndefined();
    let n = long(x) as NightState;
    for (let k = 0; k < 3; k++) {
      const was = n.taxed;
      n = make(x, n);
      expect(n.taxed).not.toBe(was);
      expect(n.taxed).not.toBe('none');
    }
  });

  it("Old News: what you liked on the last target can't be liked or saved, and never holds you up", () => {
    const base = night('oldnews');
    const deck = base.save.deck!.map((c) => (c.type === 'ads' ? c : { ...c, likedOn: base.save.day - 1 }));
    const x = { ...base, n: startNight({ ...base.save, deck }, undefined, base.ctx) };
    let n: NightState = x.n;
    while (!undecided(n.posts[n.index])) n = nextPost(x.ctx, n);
    expect(n.posts[n.index].old).toBe(true);
    expect([canLike(n), saveWhy(x.ctx, n) !== null, mustStay({ ...n, sleepiness: 100 })]).toEqual([false, true, false]);
    expect(nextPost(x.ctx, { ...n, sleepiness: 100 }).index).toBe(n.index + 1);
    const earlier = startNight({ ...base.save, deck: deck.map((c) => ({ ...c, likedOn: base.save.day - 1 - BASE.bosses.noRelike })) }, undefined, base.ctx);
    expect(earlier.posts.some((p) => p.old)).toBe(false);
    // a like is remembered on its post
    const y = night('repost');
    const liked = make(y, long(y));
    expect(liked.deck!.filter((c) => c.likedOn === y.save.day).length).toBe(liked.likedCount);
  });

  it('Echo Chamber: a hit of another kind than the first one scores half', () => {
    const x = night('echochamber');
    expect(worthOf(x, FULL).total).toBe(plain(FULL));
    expect(worthOf(x, FULL, ['full', 'triple']).total).toBe(plain(FULL));
    expect(worthOf(x, FULL, ['triple', 'full']).mult).toBe(5 * BASE.bosses.notFirst);
  });

  it('Autoplay: the next good posts are skipped after a hit, with your skips', () => {
    const x = night('autoplay', { friends: [] });
    let n: NightState = long(x);
    while (!((n.pot?.posts.length ?? 0) === BASE.hand.size - 1 && canLike(n))) n = canLike(n) ? likeCurrent(n, x.ctx) : nextPost(x.ctx, n);
    const coming = upcomingPosts(x.ctx, n, 12).filter((p) => undecided(p)).map((p) => p.id);
    const after = likeCurrent(n, x.ctx);
    const k = BASE.bosses.autoSkip;
    expect([after.skipped, skipsLeft(x.ctx, n) - skipsLeft(x.ctx, after)]).toEqual([(n.skipped ?? 0) + k, k]);
    // (what comes next is what came after them; nothing is dealt twice)
    expect(upcomingPosts(x.ctx, after, 12).filter((p) => undecided(p)).map((p) => p.id).slice(0, 5)).toEqual(coming.slice(k, k + 5));
    expect(after.posts.every((p, i) => p.index === i)).toBe(true);
    expect(after.posts[after.index + 1]).toBeDefined();
    // no skips left: it leaves you the posts
    expect(likeCurrent({ ...n, sleepiness: 100 }, x.ctx).skipped ?? 0).toBe(n.skipped ?? 0);
  });

  it('Airplane Mode: no objects, and your friends are off for the first hits', () => {
    const x = night('airplane', { friends: ['pets.seen.4'] });
    expect(worthOf(x, FULL).points).toBe(45);
    expect(worthOf(x, FULL, Array(BASE.bosses.offline - 1).fill('none')).points).toBe(45);
    expect(worthOf(x, FULL, Array(BASE.bosses.offline).fill('none')).points).toBe(45 + 3 * 4);
    expect(applyObjectWhy(x.ctx, x.n, 'make.delete')).toMatch(/boss/);
  });

  it('Unrealistic Standards: a higher target, only on its own', () => {
    const { save, n } = night('standards');
    const b = runBalance(save);
    expect(n.target).toBe(targetFor(b, 24) * BASE.bosses.target);
    expect(nightTarget(save, 23)).toBe(targetFor(b, 23));
    // (a friend that keeps bosses away)
    expect(nightTarget({ ...save, friends: ['rule.noboss'] }, 24)).toBe(targetFor(b, 24));
  });

  it('Butterfingers: the next good post after a hit is liked for you', () => {
    const x = night('butterfingers');
    let n = make(x, long(x));
    const liked = n.likedCount;
    expect(n.grabs).toBe(BASE.bosses.autoLike);
    do n = nextPost(x.ctx, n);
    while (n.posts[n.index].type === 'ads');
    expect([n.likedCount, n.posts[n.index].liked, n.grabs]).toEqual([liked + 1, true, BASE.bosses.autoLike - 1]);
  });
});
