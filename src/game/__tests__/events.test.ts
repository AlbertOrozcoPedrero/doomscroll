import { getBalance } from '../balance';
import { newSave } from '../economy';
import { applyResult, ctxFromSave, finishNight, likeCurrent, likeSaved, nextPost, startNight, toggleSave, typeWeight, useItem } from '../engine';
import { Action, applyAction, dispatch, EventHandlers } from '../events';
import { allItemKeys, itemActions, itemInfo, itemPost, itemWeight } from '../items';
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
    const muted = useItem(ctx, { ...n, items: ['mute:food'] }, 0);
    expect(typeWeight(ctx, muted, 'food')).toBeCloseTo(w0 * ctx.b.items.muteMult);
    const lit = useItem(ctx, { ...n, items: ['spotlight:food'] }, 0);
    expect(typeWeight(ctx, lit, 'food')).toBeCloseTo(w0 * ctx.b.items.spotlightMult);
  });
});

describe('items', () => {
  it('every item has actions, a name and a positive weight', () => {
    const b = getBalance('normal');
    for (const k of allItemKeys()) {
      // post makers have no actions: the engine makes the post
      expect(itemActions(k, b).length > 0 || !!itemPost(k)).toBe(true);
      expect(itemInfo(k).name).not.toBe(k);
      // Level Up items are off with category upgrades (family weight 0)
      if (itemInfo(k).family !== 'upgrade') expect(itemWeight(k, b)).toBeGreaterThan(0);
    }
  });

  it('families share their weight', () => {
    const b = getBalance('normal');
    const fam = (f: string) => allItemKeys().filter((k) => itemInfo(k).family === f).reduce((a, k) => a + itemWeight(k, b), 0);
    for (const [f, w] of Object.entries(b.items.familyWeights)) expect(fam(f)).toBeCloseTo(w);
  });

  it('using each item changes the night and logs it', () => {
    const ctx = ctxFromSave(save);
    const base: NightState = { ...startNight(save), battery: 50, sleepiness: 50 };
    for (const k of allItemKeys()) {
      const n = useItem(ctx, { ...base, items: [k] }, 0);
      expect(n.items).toEqual([]);
      expect(n.eventLog.at(-1)?.source).toContain(itemInfo(k).name);
    }
  });

  it('a level-up item is permanent (banked at the end of the night)', () => {
    const ctx = ctxFromSave(save);
    const n = useItem(ctx, { ...startNight(save), items: ['levelup:travel'] }, 0);
    const after = applyResult(save, finishNight(ctx, { ...n, ended: 'asleep' }));
    expect(after.catSeen.travel).toBe(save.catSeen.travel + ctx.b.items.levelUpLevels);
  });
});

describe('saved posts', () => {
  it('liking a saved post that is still on screen can’t be repeated (no unsave refund / double like)', () => {
    const ctx = ctxFromSave(save);
    let n = startNight(save);
    for (let i = 0; i < 30 && n.posts[n.index].type === 'ads'; i++) n = nextPost(ctx, n);
    n = { ...n, savesLeft: 2, likesLeft: 5 };
    const saved = toggleSave(n, ctx);
    const id = saved.posts[saved.index].id;
    const liked = likeSaved(saved, id, ctx);
    expect(liked.posts[liked.index].liked).toBe(true);
    expect(liked.posts[liked.index].saved).toBe(false);
    // tapping the bookmark again now does nothing (it's liked): no refund, no second save
    expect(toggleSave(liked, ctx)).toBe(liked);
  });
});
