import { getBalance } from '../balance';
import { newSave } from '../economy';
import { applyResult, ctxFromSave, finishNight, likeCurrent, nextPost, startNight, toggleSave, typeWeight, useItem } from '../engine';
import { Action, applyAction, dispatch, EventHandlers } from '../events';
import { allItemKeys, itemActions, itemGrant, itemInfo, itemWeight } from '../items';
import { TYPE_MAP } from '../content';
import { rngFor } from '../rng';
import { applyGrant } from '../shop';
import { NightState } from '../types';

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

  it('clamps battery, sleepiness and charges', () => {
    const { ctx, n } = fresh();
    let m = applyAction(ctx, n, { kind: 'battery', pct: 500 }, 't');
    expect(m.battery).toBe(m.batteryMax);
    m = applyAction(ctx, m, { kind: 'sleep', amount: -500 }, 't');
    expect(m.sleepiness).toBe(0);
    m = applyAction(ctx, m, { kind: 'charges', charge: 'reports', amount: -99 }, 't');
    expect(m.reportsLeft).toBe(0);
  });

  it('engine fires events from player actions (like → handler) without chaining', () => {
    const ctx = ctxFromSave(save);
    let likes = 0;
    ctx.apps = [...ctx.apps, listener({ like: () => (likes++, [{ kind: 'dopamine', amount: 7 }]) })];
    let n = startNight(save);
    for (let i = 0; i < 30 && n.posts[n.index].type === 'ads'; i++) n = nextPost(ctx, n);
    const before = n.earned;
    const liked = likeCurrent(n, ctx);
    expect(likes).toBe(1);
    expect(liked.earned).toBe(before + n.posts[n.index].likeReward + 7);
  });
});

describe('run changes (runDelta)', () => {
  it('a category level earned tonight applies right away and is banked', () => {
    const ctx = ctxFromSave(save);
    let n = startNight(save);
    n = applyAction(ctx, n, { kind: 'categoryLevel', type: 'pets', action: 'see', amount: 2 }, 't');
    expect(n.runDelta.catSeen?.pets).toBe(2);
    for (let i = 0; i < 120 && n.posts[n.index].type !== 'pets'; i++) n = nextPost(ctx, { ...n, sleepiness: 0, battery: 100 });
    expect(n.posts[n.index].viewSteps.some((s) => s.source.includes('Pets upgrade') && s.delta === 2 * ctx.b.categoryPerk.seenPerLevel)).toBe(true);
    const after = applyResult(save, finishNight(ctx, { ...n, ended: 'asleep' }));
    expect(after.catSeen.pets).toBe(2);
  });

  it('run levels never go past the max (or below 0)', () => {
    const ctx = ctxFromSave(save);
    let n = startNight(save);
    n = applyAction(ctx, n, { kind: 'categoryLevel', type: 'food', action: 'like', amount: 99 }, 't');
    n = applyAction(ctx, n, { kind: 'categoryLevel', type: 'memes', action: 'see', amount: -5 }, 't');
    n = applyAction(ctx, n, { kind: 'feedLevel', type: 'news', amount: -99 }, 't');
    const after = applyResult(save, finishNight(ctx, { ...n, ended: 'asleep' }));
    expect(after.catLike.food).toBe(ctx.b.categoryPerk.maxLevel);
    expect(after.catSeen.memes).toBe(0);
    expect(after.typeBias.news).toBe(-ctx.b.typeBias.maxLevel);
  });

  it('feed actions change the odds and re-roll the upcoming post', () => {
    const ctx = ctxFromSave(save);
    const n = startNight(save);
    const w0 = typeWeight(ctx, n, 'food');
    const muted = applyAction(ctx, n, { kind: 'feedTonight', type: 'food', mult: 0.5 }, 't');
    expect(typeWeight(ctx, muted, 'food')).toBeCloseTo(w0 * 0.5);
    const lit = applyAction(ctx, n, { kind: 'feedTonight', type: 'food', mult: 1.5 }, 't');
    expect(typeWeight(ctx, lit, 'food')).toBeCloseTo(w0 * 1.5);
  });
});

describe('items', () => {
  it('every item does something, has a name and a weight from its rarity', () => {
    const b = getBalance('normal');
    for (const k of allItemKeys()) {
      expect(itemActions(k, b).length > 0 || !!itemGrant(k, b)).toBe(true);
      expect(itemInfo(k).name).not.toBe(k);
      expect(itemWeight(k, b)).toBe(b.items.rarityWeights[itemInfo(k).rarity] * (itemInfo(k).family === 'feed' ? b.items.tuneInWeight : 1));
    }
    const count = (r: string) => allItemKeys().filter((k) => itemInfo(k).rarity === r).length;
    expect([count('common'), count('uncommon'), count('rare'), count('legend')]).toEqual([6, 9 + 8, 9, 5]); // + 8 Tune In (one per good category)
  });

  it('using each item changes the night and logs it', () => {
    const ctx = ctxFromSave(save);
    let base: NightState = { ...startNight(save), battery: 50, sleepiness: 50, earned: 20 };
    // a good, ordinary post on screen (for Glow Up / Go Viral)
    for (let i = 0; i < 40 && (!TYPE_MAP[base.posts[base.index].type].positive || base.posts[base.index].rarity !== 'common' || base.posts[base.index].appAd || base.posts[base.index].playable); i++) base = nextPost(ctx, base);
    for (const k of allItemKeys()) {
      const got = itemGrant(k, ctx.b) ? ['🤖 someone · Lvl 2/5'] : [];
      const n = useItem(ctx, { ...base, items: [k] }, 0, got);
      expect(n.items).toEqual([]);
      expect(n.eventLog.at(-1)?.source).toContain(itemInfo(k).name);
    }
  });

  it('Dopamine Hit gives a share of tonight\'s target; All In has no max', () => {
    const ctx = ctxFromSave(save);
    const n = { ...startNight(save), earned: 500 };
    expect(useItem(ctx, { ...n, items: ['dopaminehit'] }, 0).earned).toBe(500 + Math.round(n.target * ctx.b.items.dopamineHitPct));
    expect(useItem(ctx, { ...n, items: ['doubledown'] }, 0).earned).toBe(500 + ctx.b.items.doubleDownMax);
    expect(useItem(ctx, { ...n, items: ['allin'] }, 0).earned).toBe(1000);
  });

  it('Glow Up / Go Viral make the post on screen rarer (Seen difference now, Like when you like it)', () => {
    const ctx = ctxFromSave(save);
    let n = startNight(save);
    for (let i = 0; i < 40 && (!TYPE_MAP[n.posts[n.index].type].positive || n.posts[n.index].rarity !== 'common' || n.posts[n.index].appAd || n.posts[n.index].playable); i++) n = nextPost(ctx, n);
    const p = n.posts[n.index];
    const r = useItem(ctx, { ...n, items: ['glowup'] }, 0);
    expect(r.posts[r.index].rarity).toBe('rare');
    expect(r.posts[r.index].likeReward).toBe(Math.round(p.likeReward * ctx.b.rarity.rareMult));
    expect(r.earned - n.earned).toBe(Math.round(p.viewReward * (ctx.b.rarity.rareMult - 1)));
    const v = useItem(ctx, { ...r, items: ['goviral'] }, 0);
    expect(v.posts[v.index].rarity).toBe('viral');
    // already viral: nothing happens
    const again = useItem(ctx, { ...v, items: ['goviral'] }, 0);
    expect(again.posts[again.index].likeReward).toBe(v.posts[v.index].likeReward);
  });

  it('the pack items open a random pack of their size', () => {
    const ctx = ctxFromSave(save);
    const n = startNight(save);
    const ids = ['mysterypack', 'trendingpack', 'viralpack'].map((k) => useItem(ctx, { ...n, items: [k] }, 0).pendingPacks?.[0]?.packId ?? '');
    expect(ids[0]).not.toMatch(/-/);
    expect(ids[1]).toMatch(/-trending$/);
    expect(ids[2]).toMatch(/-viral$/);
  });

  it('friend / upgrade grants add to the save (friends you don\'t have; upgrades repeat only when the item says so)', () => {
    const rng = rngFor(1, 'grant');
    const f = applyGrant(save, { kind: 'friends', count: 2, repeats: false }, rng);
    expect(f.got).toHaveLength(2);
    expect(new Set(f.got).size).toBe(2);
    expect(f.save.friends.length).toBe(save.friends.length + 2);
    expect(new Set(f.save.friends).size).toBe(f.save.friends.length);
    const u = applyGrant(save, { kind: 'upgrades', count: 3, repeats: true }, rng);
    const levels = (s: typeof save) => Object.values(s.upgrades).reduce((a, x) => a + x, 0);
    expect(levels(u.save)).toBe(levels(save) + 3);
    expect(u.save.dopamine).toBe(save.dopamine);
  });
});

describe('saved posts', () => {
  it('a saved post always comes back the next night, fresh (seen again), on its own slot', () => {
    const ctx = ctxFromSave(save);
    let n = startNight(save);
    for (let i = 0; i < 30 && n.posts[n.index].type === 'ads'; i++) n = nextPost(ctx, n);
    n = toggleSave({ ...n, savesLeft: 1 }, ctx);
    const kept = n.posts[n.index];
    expect(n.saved.map((p) => p.id)).toEqual([kept.id]);
    const { b } = ctx;
    let back = 0;
    const tries = 200;
    for (let k = 0; k < tries; k++) {
      const next = startNight({ ...save, seed: 100 + k, day: 2, saved: [{ ...kept, saved: true, seen: true }] });
      expect(next.saved).toEqual([]); // tonight's saves start empty
      const slots = Object.keys(next.comebacks ?? {}).map(Number);
      expect(slots).toHaveLength(1);
      back++;
      expect(slots[0]).toBeGreaterThanOrEqual(b.comebacks.slotMin);
      expect(slots[0]).toBeLessThanOrEqual(b.comebacks.slotMax);
      if (k === 0 || back === 1) {
        // scroll to it: it shows up as a fresh, unsaved post marked as a comeback
        let w = next;
        const c = ctxFromSave({ ...save, day: 2 });
        for (let i = 0; i < slots[0] && !w.ended; i++) w = nextPost(c, { ...w, battery: 100, sleepiness: 0 });
        const p = w.posts[slots[0]];
        expect(p.id.startsWith(kept.id)).toBe(true);
        expect(p.comeback).toBe(true);
        expect(p.saved).toBe(false);
        expect(p.liked).toBe(false);
        expect(p.seen).toBe(true);
      }
    }
    expect(back).toBe(tries);
  });
});

describe('pairs', () => {
  it('linked effects only point at the post\'s own category or its pair partner', () => {
    const { pairPartner } = require('../friends');
    const s = newSave(3);
    const ctx = ctxFromSave(s);
    let n = startNight(s);
    let checked = 0;
    for (let i = 0; i < 400; i++) {
      const p = n.posts[n.index];
      const targets = [p.combo?.match.id, p.share?.next?.type, p.likeBonus?.next?.type].filter(Boolean);
      for (const t of targets) {
        if (!TYPE_MAP[p.type].positive) continue;
        expect([p.type, pairPartner(p.type)]).toContain(t);
        checked++;
      }
      n = nextPost(ctx, { ...n, battery: 100, sleepiness: 0 });
    }
    expect(checked).toBeGreaterThan(10);
  });
});

describe('category counts', () => {
  it('tonight\'s seen / liked / shared by category add up into the run', () => {
    const { addRunCounts } = require('../engine');
    const c = addRunCounts({ seen: { pets: 2 }, liked: {}, shared: { food: 1 } }, { typeSeen: { pets: 3, memes: 1 }, typeLiked: { pets: 1 }, typeShared: { food: 2 } });
    expect(c).toEqual({ seen: { pets: 5, memes: 1 }, liked: { pets: 1 }, shared: { food: 3 } });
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
  it('the preview is exactly what comes next (saved posts included), and changes when the rules do', () => {
    const { upcomingPosts, reportCurrent } = require('../engine');
    for (const seed of [1, 2, 3, 4, 5]) {
      const kept = { ...startNight(newSave(seed)).posts[0], saved: true, seen: true };
      const s = { ...newSave(seed), day: 2, saved: [kept] };
      const ctx = ctxFromSave(s);
      let n = { ...startNight(s), battery: 1000, sleepiness: 0 };
      const preview = upcomingPosts(ctx, n, 18);
      expect(preview).toHaveLength(18);
      expect(preview.filter((p: { comeback?: boolean }) => p.comeback)).toHaveLength(1);
      const seen: string[] = [];
      for (let i = 0; i < 18 && !n.ended; i++) {
        n = nextPost(ctx, { ...n, battery: 1000, sleepiness: 0 });
        seen.push(`${n.posts[n.index].type}:${n.posts[n.index].id}`);
      }
      expect(seen).toEqual(preview.slice(0, seen.length).map((p: { type: string; id: string }) => `${p.type}:${p.id}`));
    }
    // a report changes the rules: the preview is worked out again
    const s = newSave(9);
    const ctx = ctxFromSave(s);
    let n = startNight(s);
    for (let i = 0; i < 30 && !['news', 'drama', 'ex', 'crypto'].includes(n.posts[n.index].type); i++) n = nextPost(ctx, n);
    const before = upcomingPosts(ctx, n, 18).map((p: { type: string }) => p.type);
    const after = upcomingPosts(ctx, reportCurrent(ctx, { ...n, reportsLeft: 1 }), 18).map((p: { type: string }) => p.type);
    expect(after.filter((t: string) => t === n.posts[n.index].type).length).toBeLessThanOrEqual(before.filter((t: string) => t === n.posts[n.index].type).length);
  });
});

describe('effects box values', () => {
  it('a post shows what it gives itself (base × rarity + its post upgrades), not your friends\' multipliers', () => {
    const s = { ...newSave(4), friends: ['mum', 'dad'], catSeen: { ...newSave(4).catSeen } };
    const ctx = ctxFromSave(s);
    let n = startNight(s);
    for (let i = 0; i < 30 && !(TYPE_MAP[n.posts[n.index].type].positive && n.posts[n.index].viewReward > 0); i++) n = nextPost(ctx, n);
    const p = n.posts[n.index];
    expect(p.ownView).toBeDefined();
    // your dad (×3 on every Seen) is in what you get, not in what the post shows
    expect(p.viewReward).toBeGreaterThan(p.ownView!);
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
    const { GOOD_TYPES } = require('../items');
    const s = newSave(8);
    const a = applyChoice(s, describeChoice('category', 'pets', s));
    expect(postLevel(a, 'pets')).toBe(1);
    expect(a.catSeen.pets).toBe(1);
    expect(a.catLike.pets).toBe(1);
    const v = applyChoice(a, describeChoice('category', GOING_VIRAL, a));
    for (const t of GOOD_TYPES) expect(postLevel(v, t)).toBe(t === 'pets' ? 2 : 1);
    // a share of a levelled category pays its upgrade on top
    const ctx = ctxFromSave(v);
    let n = startNight(v);
    for (let i = 0; i < 40 && !(n.posts[n.index].share && GOOD_TYPES.includes(n.posts[n.index].type)); i++) n = nextPost(ctx, n);
    const p = n.posts[n.index];
    expect(p.shareUp).toBe(postLevel(v, p.type) * getBalance().categoryPerk.sharePerLevel);
  });
});

describe('account upgrades as weekly vouchers', () => {
  it('no account offers or packs, 2 vouchers a week kept until bought', () => {
    const { ensureShop, buyVoucher, PACK_MAP } = require('../shop');
    const base = { ...newSave(12), dopamine: 100000, day: 2 };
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

describe('Trends', () => {
  it('a [Category] Trend offer is used right away: that category +10% for the rest of the run, stacking', () => {
    const { ensureShop, buyOffer, describeChoice } = require('../shop');
    const base = ensureShop({ ...newSave(13), dopamine: 100000, day: 2 });
    const offer = { id: 'tr', kind: 'feed', key: 'pets:1', sold: false };
    const s = { ...base, shop: { ...base.shop, offers: [offer] } };
    expect(describeChoice('feed', 'pets:1', s).title).toBe('Pets Trend');
    const ctx0 = ctxFromSave(s);
    const before = typeWeight(ctx0, startNight(s), 'pets');
    let t = buyOffer(s, 'tr');
    expect(t.typeBias.pets).toBe(1);
    expect(t.items).toEqual(s.items); // not an item: used right away
    t = buyOffer({ ...t, shop: { ...t.shop, offers: [{ ...offer, id: 'tr2' }] } }, 'tr2');
    expect(t.typeBias.pets).toBe(2);
    expect(typeWeight(ctxFromSave(t), startNight(t), 'pets')).toBeGreaterThan(before);
  });
});

describe('refresh', () => {
  it("re-rolls only the offers: packs and the week's vouchers stay (Balatro)", () => {
    const { ensureShop, reroll } = require('../shop');
    const s = ensureShop({ ...newSave(21), dopamine: 100000, day: 2, upgradeMode: 'vouchers' });
    const r = reroll(s);
    expect(r.shop.packs).toEqual(s.shop.packs);
    expect(r.vouchers).toEqual(s.vouchers);
    expect(r.shop.offers.map((o: { id: string }) => o.id)).not.toEqual(s.shop.offers.map((o: { id: string }) => o.id));
  });
});

describe('what rules out what on a post', () => {
  it('report rules out like / save / share; a save rules out nothing; a post back from last night can\'t be saved', () => {
    const { reportCurrent, saveCurrent, shareTargets } = require('../engine');
    const s = { ...newSave(31), friends: ['mum', 'pets-see', 'memes-see', 'food-see', 'travel-see'] };
    const ctx = ctxFromSave(s);
    let n = startNight(s);
    const { GOOD_TYPES: GOOD } = require('../items');
    for (let i = 0; i < 40 && !(n.posts[n.index].share && GOOD.includes(n.posts[n.index].type)); i++) n = nextPost(ctx, n);
    n = { ...n, likesLeft: 5, reportsLeft: 5, savesLeft: 5, shareCharges: 5 };
    // reported: nothing else
    const r = reportCurrent(ctx, n);
    expect(r.posts[r.index].reported).toBe(true);
    expect(likeCurrent(r, ctx)).toBe(r);
    expect(saveCurrent(r, ctx)).toBe(r);
    expect(shareTargets(ctx, r)).toEqual([]);
    // saved: like, report and share all still work
    const sv = saveCurrent(n, ctx);
    expect(sv.posts[sv.index].saved).toBe(true);
    expect(likeCurrent(sv, ctx).posts[sv.index].liked).toBe(true);
    expect(reportCurrent(ctx, sv).posts[sv.index].reported).toBe(true);
    expect(shareTargets(ctx, sv).length).toBeGreaterThan(0);
    // a post that came back from last night can't be saved again
    const back = { ...n, posts: n.posts.map((p: { index: number }, i: number) => (i === n.index ? { ...p, comeback: true } : p)) };
    expect(saveCurrent(back, ctx)).toBe(back);
    // liked: still savable (to see it again tomorrow), not reportable
    const lk = likeCurrent(n, ctx);
    expect(reportCurrent(ctx, lk)).toBe(lk);
    expect(saveCurrent(lk, ctx).posts[lk.index].saved).toBe(true);
  });
});
