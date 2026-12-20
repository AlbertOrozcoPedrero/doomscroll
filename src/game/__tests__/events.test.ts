import { getBalance } from '../balance';
import { newSave } from '../economy';
import { applyResult, ctxFromSave, finishNight, likeCurrent, nextPost, startNight } from '../engine';
import { Action, applyAction, dispatch, EventHandlers } from '../events';
import { TYPE_MAP } from '../content';

const save = newSave(21);
const fresh = () => {
  const ctx = ctxFromSave(save);
  return { ctx, n: startNight(save) };
};
const listener = (on: EventHandlers, label = '🧪 Test') => ({ label, on });

describe('event dispatch', () => {
  it('applies actions from listeners in order and logs them', () => {
    const { ctx, n } = fresh();
    const out = dispatch(ctx, [listener({ like: () => [{ kind: 'dopamine', amount: 5 }, { kind: 'charges', charge: 'likes', amount: 2 }] })], n, { type: 'like', post: n.posts[0], firstOfType: true });
    expect(out.earned).toBe(n.earned + 5);
    expect(out.likesLeft).toBe(n.likesLeft + 2);
    expect(out.eventLog.map((e) => e.source)).toEqual(['🧪 Test', '🧪 Test']);
    expect(out.eventActions).toBe(2);
    expect(out.eventSeq).toBe(n.eventSeq + 1);
  });

  it('caps actions per event and per night', () => {
    const { ctx, n } = fresh();
    const spam = listener({ seen: () => Array.from({ length: 50 }, () => ({ kind: 'dopamine', amount: 1 }) as Action) });
    const out = dispatch(ctx, [spam, spam], n, { type: 'seen', post: n.posts[0], firstOfType: false });
    expect(out.eventActions).toBe(ctx.b.events.maxActionsPerEvent);
    const full = dispatch(ctx, [spam], { ...n, eventActions: ctx.b.events.maxActionsPerNight }, { type: 'seen', post: n.posts[0], firstOfType: false });
    expect(full.earned).toBe(n.earned);
  });

  it('ignores malformed actions and handlers that throw', () => {
    const { ctx, n } = fresh();
    const bad = listener({
      seen: () => [{ kind: 'dopamine', amount: NaN }, { kind: 'buff', type: 'nope' as never, seenAdd: 3 }, null as unknown as Action, { kind: 'teleport' } as unknown as Action],
    });
    const boom = listener({ seen: () => { throw new Error('x'); } });
    const out = dispatch(ctx, [bad, boom], n, { type: 'seen', post: n.posts[0], firstOfType: false });
    expect(out.earned).toBe(n.earned);
    expect(out.eventActions).toBe(0);
  });

  it('is deterministic: the same event gets the same dice', () => {
    const { ctx, n } = fresh();
    const dice = listener({ like: (_e, s) => [{ kind: 'dopamine', amount: Math.floor(s.rng() * 1000) }] });
    const a = dispatch(ctx, [dice], n, { type: 'like', post: n.posts[0], firstOfType: true });
    const b = dispatch(ctx, [dice], n, { type: 'like', post: n.posts[0], firstOfType: true });
    expect(a.earned).toBe(b.earned);
    // the next event rolls new dice
    const c = dispatch(ctx, [dice], a, { type: 'like', post: n.posts[0], firstOfType: true });
    expect(c.earned - a.earned).not.toBe(a.earned - n.earned);
  });

  it('clamps sleepiness and charges', () => {
    const { ctx, n } = fresh();
    let m = applyAction(ctx, n, { kind: 'sleep', amount: -500 }, 't');
    expect(m.sleepiness).toBe(0);
  });

  it('engine fires events from player actions (like → handler) without chaining', () => {
    const ctx = ctxFromSave(save);
    let likes = 0;
    ctx.hooks = [...ctx.hooks, listener({ like: () => (likes++, [{ kind: 'dopamine', amount: 7 }]) })];
    let n = startNight(save);
    for (let i = 0; i < 30 && n.posts[n.index].type === 'ads'; i++) n = nextPost(ctx, n);
    const before = n.earned;
    const liked = likeCurrent(n, ctx);
    expect(likes).toBe(1);
    // (the like cashes the pot out, then its listener's 7)
    expect(liked.earned).toBe(before + liked.hands![0].total + 7);
  });
});

describe('run changes (runDelta)', () => {
  it('a category level earned tonight applies right away and is banked', () => {
    const ctx = ctxFromSave(save);
    let n = startNight(save);
    n = applyAction(ctx, n, { kind: 'categoryLevel', type: 'pets', action: 'see', amount: 2 }, 't');
    expect(n.runDelta.catSeen?.pets).toBe(2);
    // the post on screen was already seen: the next pets post is the first to get it
    n = nextPost(ctx, { ...n, sleepiness: 0 });
    for (let i = 0; i < 120 && n.posts[n.index].type !== 'pets'; i++) n = nextPost(ctx, { ...n, sleepiness: 0 });
    expect(n.posts[n.index].viewSteps.some((s) => s.source.includes('Pets upgrade') && s.delta === 2 * ctx.b.categoryPerk.seenPerLevel)).toBe(true);
    const after = applyResult(save, finishNight(ctx, { ...n, ended: 'asleep' }));
    expect(after.catSeen.pets).toBe(2);
  });

  it('run levels never go past the max (or below 0)', () => {
    const ctx = ctxFromSave(save);
    let n = startNight(save);
    n = applyAction(ctx, n, { kind: 'categoryLevel', type: 'food', action: 'like', amount: 99 }, 't');
    n = applyAction(ctx, n, { kind: 'categoryLevel', type: 'fitness', action: 'see', amount: -5 }, 't');
    const after = applyResult(save, finishNight(ctx, { ...n, ended: 'asleep' }));
    expect(after.catLike.food).toBe(ctx.b.categoryPerk.maxLevel);
    expect(after.catSeen.fitness).toBe(0);
  });
});

describe('category counts', () => {
  it('tonight\'s seen / liked by category add up into the run', () => {
    const { addRunCounts } = require('../engine');
    const c = addRunCounts({ seen: { pets: 2 }, liked: {} }, { typeSeen: { pets: 3, food: 1 }, typeLiked: { pets: 1 } });
    expect(c).toEqual({ seen: { pets: 5, food: 1 }, liked: { pets: 1 } });
    const s = newSave(5);
    const ctx = ctxFromSave(s);
    let n = startNight(s);
    for (let i = 0; i < 5; i++) n = nextPost(ctx, n);
    const after = applyResult(s, finishNight(ctx, n));
    const seen = Object.values(after.runCounts!.seen).reduce((a: number, x) => a + (x ?? 0), 0);
    expect(seen).toBe(Object.values(n.typeSeen).reduce((a: number, x) => a + (x ?? 0), 0));
  });
});

describe('upcoming posts', () => {
  it('the preview is exactly what comes next', () => {
    const { upcomingPosts } = require('../engine');
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = { ...newSave(seed), day: 2 };
      const ctx = ctxFromSave(s);
      let n = { ...startNight(s), sleepiness: 0 };
      const preview = upcomingPosts(ctx, n, 18);
      expect(preview).toHaveLength(18);
      const seen: string[] = [];
      for (let i = 0; i < 18 && !n.ended; i++) {
        n = nextPost(ctx, { ...n, sleepiness: 0 });
        seen.push(`${n.posts[n.index].type}:${n.posts[n.index].id}`);
      }
      expect(seen).toEqual(preview.slice(0, seen.length).map((p: { type: string; id: string }) => `${p.type}:${p.id}`));
    }
  });
});

describe('effects box values', () => {
  it('a post shows what it gives itself (base × rarity + its post upgrades)', () => {
    const s = { ...newSave(4), catSeen: { ...newSave(4).catSeen } };
    const ctx = ctxFromSave(s);
    let n = startNight(s);
    for (let i = 0; i < 30 && !(TYPE_MAP[n.posts[n.index].type].positive && n.posts[n.index].viewReward > 0); i++) n = nextPost(ctx, n);
    const p = n.posts[n.index];
    expect(p.ownView).toBeDefined();
    const lvl = { ...s, catSeen: { ...s.catSeen, [p.type]: 1 }, catLike: { ...s.catLike, [p.type]: 1 } };
    let m = startNight(lvl);
    const c2 = ctxFromSave(lvl);
    for (let i = 0; i < n.index; i++) m = nextPost(c2, m);
    expect(m.posts[m.index].ownView).toBe(p.ownView! + getBalance().categoryPerk.seenPerLevel);
  });
});

describe('post upgrades (Boost pack)', () => {
  it('a card levels its category (Seen + Like + Share); Going Viral levels every good category; shares pay the upgrade', () => {
    const { applyChoice, describeChoice, GOING_VIRAL, postLevel } = require('../shop');
    const { SUITS } = require('../deck');
    const s = newSave(8);
    const a = applyChoice(s, describeChoice('category', 'pets', s));
    expect(postLevel(a, 'pets')).toBe(1);
    expect(a.catSeen.pets).toBe(1);
    expect(a.catLike.pets).toBe(1);
    const v = applyChoice(a, describeChoice('category', GOING_VIRAL, a));
    for (const t of SUITS) expect(postLevel(v, t)).toBe(t === 'pets' ? 2 : 1);
  });
});

describe('account upgrades as weekly vouchers', () => {
  it('no account offers or packs, 2 vouchers a week kept until bought', () => {
    const { ensureShop, buyVoucher, PACK_MAP } = require('../shop');
    const base = { ...newSave(12), clout: 100000, day: 2 };
    for (let d = 2; d <= 6; d++) {
      const v = ensureShop({ ...base, day: d, upgradeMode: 'vouchers', shop: null });
      expect(v.shop.offers.some((o: { kind: string }) => o.kind === 'phone')).toBe(false);
      expect(v.shop.packs.some((x: { packId: string }) => PACK_MAP[x.packId].kind === 'phone')).toBe(false);
      expect(v.vouchers.offers).toHaveLength(2);
    }
    let v = ensureShop({ ...base, upgradeMode: 'vouchers' });
    const first = v.vouchers.offers[0];
    v = buyVoucher(v, first.id);
    expect(v.upgrades[first.key]).toBe(1);
    expect(v.vouchers.offers[0].sold).toBe(true);
    // the next day of the same week: the same vouchers (still sold); a new week: new ones
    const next = ensureShop({ ...v, day: 3, shop: null });
    expect(next.vouchers.offers[0].sold).toBe(true);
    const week2 = ensureShop({ ...v, day: 8, shop: null });
    expect(week2.vouchers.week).toBe(2);
    expect(week2.vouchers.offers.every((o: { sold: boolean }) => !o.sold)).toBe(true);
  });
});

describe('refresh', () => {
  it("re-rolls only the offers: packs and the week's vouchers stay (Balatro)", () => {
    const { ensureShop, reroll } = require('../shop');
    const s = ensureShop({ ...newSave(21), clout: 100000, day: 2, upgradeMode: 'vouchers' });
    const r = reroll(s);
    expect(r.shop.packs).toEqual(s.shop.packs);
    expect(r.vouchers).toEqual(s.vouchers);
    expect(r.shop.offers.map((o: { id: string }) => o.id)).not.toEqual(s.shop.offers.map((o: { id: string }) => o.id));
  });
});

