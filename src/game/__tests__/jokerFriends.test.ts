/** The Balatro-joker friends (friendsJoker.ts) and the engine pieces they use. */
import { makeNight, makeSave, postOf } from '../../../test/fixtures';
import { applyLike, applySeen, AppState } from '../apps';
import { getBalance } from '../balance';
import { activeBoss, applyResult, ctxFromSave, finishNight, likeCurrent, projectedTotal, startNight } from '../engine';
import { dispatch } from '../events';
import { FRIEND_MAP, friendHooks, friendText } from '../friends';
import { allItemKeys, itemInfo } from '../items';
import { skipNight } from '../run';
import { countersOf, nightCategory, runInfo } from '../runInfo';
import { addFriend, closePack, ensureShop, packCost, PACK_MAP, reroll, unfriend } from '../shop';
import { NightState, SaveData } from '../types';

const B = getBalance('normal');
const R = B.friendRules;
const V = B.friendFx;
const st = (save: SaveData, night: Partial<NightState> = {}, o: Partial<AppState> = {}): AppState => ({
  seenCount: 0,
  likedCount: 0,
  activeCombos: [],
  firstOfType: false,
  night: { ...makeNight(save), ...night },
  run: runInfo(save),
  ...o,
});
const hooksOf = (save: SaveData) => friendHooks(save.friends, runInfo(save));
const BOSS_DAY = 7; // Sunday of week 1

describe('joker friends: values', () => {
  it('every new friend has a text, a role in balance and no category', () => {
    for (const id of ['gambler', 'icecream', 'simp', 'mathnerd', 'regular', 'stargazer', 'glowguru', 'doomer', 'tarot', 'psychic', 'loner', 'stuntkid', 'hater', 'screenshotter', 'grandma', 'minimalist', 'likesaver', 'reportsaver', 'sharesaver', 'sponsor', 'planner', 'trendsetter', 'earlybird', 'hacker', 'stan', 'witch', 'picky', 'shopaholic', 'nostalgic', 'dreamer', 'coach', 'littlebro', 'situationship', 'ramen', 'partyanimal', 'bookworm', 'rideordie', 'wrestler', 'ghost']) {
      const f = FRIEND_MAP[id];
      expect(f).toBeDefined();
      expect(f.description.length).toBeGreaterThan(5);
      expect(f.type).toBeNull();
      expect(B.friendFx[f.role as keyof typeof B.friendFx]).toBeDefined();
    }
  });

  it('The Ice Cream Kid: +N on the first post, 1 less each post', () => {
    const s = makeSave({ friends: ['icecream'] });
    const h = hooksOf(s);
    const p = postOf({ type: 'pets' });
    expect(applySeen(h, 5, p, st(s, {}, { seenCount: 0 }))).toBe(5 + V.icecream);
    expect(applySeen(h, 5, p, st(s, {}, { seenCount: 2 }))).toBe(5 + V.icecream - 2);
    expect(applySeen(h, 5, p, st(s, {}, { seenCount: 30 }))).toBe(5);
  });

  it('The Math Nerd likes Fibonacci posts; The Regular doubles every 6th like', () => {
    const s = makeSave({ friends: ['mathnerd', 'regular'] });
    const h = hooksOf(s);
    expect(applyLike(h, 10, postOf({ type: 'pets', index: 4 }), st(s))).toBe(10 + V.mathnerd); // post 5
    expect(applyLike(h, 10, postOf({ type: 'pets', index: 3 }), st(s))).toBe(10); // post 4
    expect(applyLike(h, 10, postOf({ type: 'pets', index: 3 }), st(s, {}, { likedCount: 5 }))).toBe(10 * V.regular); // 6th like
  });

  it('The Doomer counts bad posts seen tonight; The Minimalist counts likes left', () => {
    const s = makeSave({ friends: ['doomer', 'minimalist'] });
    const h = hooksOf(s);
    expect(applySeen(h, 5, postOf({ type: 'pets' }), st(s, { typeSeen: { news: 2, ads: 1, pets: 4 } }))).toBe(5 + V.doomer * 3);
    expect(applyLike(h, 5, postOf({ type: 'pets' }), st(s, { likesLeft: 4 }))).toBe(5 + V.minimalist * 4);
  });

  it('The Loner: ×(1 + 0.25 per empty slot); The Clout Chaser: +3 per friend', () => {
    const s = makeSave({ friends: ['loner'] });
    expect(applySeen(hooksOf(s), 100, postOf({ type: 'pets' }), st(s))).toBe(Math.round(100 * (1 + V.loner * 4))); // 4 empty slots
    const c = makeSave({ friends: ['cloutchaser', 'pets-see', 'food-see'] });
    expect(applyLike(hooksOf(c), 10, postOf({ type: 'memes' }), st(c))).toBe(10 + 3 * V.perFriend);
    expect(friendText(FRIEND_MAP.cloutchaser, runInfo(c))).toContain('now 3 friends');
  });

  it('The Planner / Trendsetter love the category of the night (shown in their text)', () => {
    const s = makeSave({ friends: ['planner', 'trendsetter'] });
    const cat = nightCategory(s.seed, s.day);
    const other = cat === 'pets' ? 'food' : 'pets';
    const h = hooksOf(s);
    expect(applyLike(h, 10, postOf({ type: cat }), st(s))).toBe(Math.round((10 + V.planner) * V.trendsetter));
    expect(applyLike(h, 10, postOf({ type: other }), st(s))).toBe(10);
    expect(friendText(FRIEND_MAP.planner, runInfo(s))).toContain(`[type:${cat}]`);
  });

  it('The Stan, The Witch, The Picky One, The Shopaholic read run counters', () => {
    const s = makeSave({ friends: ['stan', 'witch', 'picky', 'shopaholic'], runCounts: { seen: {}, liked: { pets: 5 }, shared: {} }, runCounters: { itemsUsed: 2, refreshes: 3, packsSkipped: 1, postsSeen: 0 } });
    expect(applyLike(hooksOf(s), 0, postOf({ type: 'pets' }), st(s, { typeLiked: { pets: 1 }, itemsUsed: 1 }))).toBe(V.stan * 6 + V.witch * 3 + V.picky * 1 + V.shopaholic * 3);
  });
});

describe('joker friends: in a night', () => {
  it('The Simp turns reports into likes', () => {
    const s = makeSave({ friends: ['simp'] });
    const plain = startNight(makeSave({ friends: [] }));
    const n = startNight(s);
    expect(n.reportsLeft).toBe(0);
    expect(n.likesLeft).toBe(plain.likesLeft + plain.reportsLeft);
  });

  it('The Stunt Kid costs 2 likes; The Bookworm gives saves that run out', () => {
    expect(startNight(makeSave({ friends: ['stuntkid'] })).likesLeft).toBe(startNight(makeSave({ friends: [] })).likesLeft - R.stuntLikes);
    const s = makeSave({ friends: ['bookworm'], friendState: { bookworm: { nights: 2, since: 0 } } });
    expect(startNight(s).savesLeft).toBe(startNight(makeSave({ friends: [] })).savesLeft + V.bookworm - 2);
  });

  it('The Early Bird: the first post counts its Seen again', () => {
    const plain = startNight(makeSave({ friends: [] }));
    const bird = startNight(makeSave({ friends: ['earlybird'] }));
    const v = plain.posts[0].viewReward;
    expect(bird.posts[0].viewReward).toBe(v > 0 ? v * (1 + V.earlybird) : v);
  });

  it('night-end friends add to the total (and to what counts for the target)', () => {
    const s = makeSave({ friends: ['sponsor', 'likesaver'] });
    const ctx = ctxFromSave(s);
    const n = { ...makeNight(s), ended: 'asleep' as const, likesLeft: 2 };
    expect(projectedTotal(ctx, n)).toBe(n.earned + V.sponsor + 2 * V.likesaver);
    const r = finishNight(ctx, n);
    expect(r.total).toBe(n.earned + V.sponsor + 2 * V.likesaver);
    expect(r.endBonus?.map((e) => e.amount)).toEqual([V.sponsor, 2 * V.likesaver]);
  });

  it('The Ride-or-Die covers a near miss once, then leaves; you start the next night 50% sleepy', () => {
    const s = makeSave({ friends: ['rideordie', 'pets-see'] });
    const ctx = ctxFromSave(s);
    const n = { ...makeNight(s), ended: 'asleep' as const, earned: 80, target: 100 };
    const r = finishNight(ctx, n);
    expect(r.passed).toBe(true);
    expect(r.survivedBy).toBe('rideordie');
    const next = applyResult(s, r);
    expect(next.runOver).toBe(false);
    expect(next.friends).toEqual(['pets-see']);
    expect(next.sleepPct).toBe(50);
    // too far off: the run is over
    expect(finishNight(ctx, { ...n, earned: 60 }).passed).toBe(false);
  });

  it('The Situationship may leave after a like: they stop working at once and are gone in the morning', () => {
    const s = makeSave({ friends: ['situationship'] });
    const ctx = ctxFromSave(s);
    const n = dispatch(ctx, ctx.apps, makeNight(s), { type: 'like', post: postOf({ type: 'pets' }), firstOfType: true });
    const left = { ...n, left: ['situationship'] };
    expect(applyLike(ctx.apps, 10, postOf({ type: 'pets' }), { seenCount: 0, likedCount: 0, activeCombos: [], firstOfType: false, night: left })).toBe(10);
    expect(applyLike(ctx.apps, 10, postOf({ type: 'pets' }), { seenCount: 0, likedCount: 0, activeCombos: [], firstOfType: false, night: n.left ? n : { ...n, left: [] } })).toBe(n.left?.length ? 10 : 10 + V.situationship);
    expect(applyResult(s, { ...finishNight(ctx, { ...left, ended: 'asleep' }), passed: true }).friends).toEqual([]);
  });

  it('The Screenshotter saves the first post you like, for free', () => {
    const s = makeSave({ friends: ['screenshotter'] });
    const ctx = ctxFromSave(s);
    let n = startNight(s);
    let guard = 0;
    while ((!n.posts[n.index] || n.posts[n.index].type === 'ads' || n.posts[n.index].appAd || n.posts[n.index].playable) && guard++ < 30) n = { ...n, index: n.index + 1 };
    const liked = likeCurrent(n, ctx);
    if (liked.likedCount === 1) {
      expect(liked.saved.length).toBe(1);
      expect(liked.savesLeft).toBe(n.savesLeft);
    }
  });

  it('The Psychic: like and share post 6 → a legend item', () => {
    const s = makeSave({ friends: ['psychic'] });
    const ctx = ctxFromSave(s);
    const p6 = postOf({ type: 'pets', index: R.psychicSlot - 1, liked: true, shared: true });
    const n = dispatch(ctx, ctx.apps, makeNight(s, { items: [] }), { type: 'share', post: p6, friend: 'x' });
    expect(n.items.length).toBe(1);
    expect(itemInfo(n.items[0]).rarity).toBe('legend');
    const p5 = { ...p6, index: 4 };
    expect(dispatch(ctx, ctx.apps, makeNight(s, { items: [] }), { type: 'share', post: p5, friend: 'x' }).items.length).toBe(0);
  });
});

describe('joker friends: the run', () => {
  it('Your grandma turns boss nights off; The Wrestler does it for the night he is unfriended', () => {
    const boss = makeSave({ day: BOSS_DAY, friends: [] });
    expect(activeBoss(boss)).not.toBeNull();
    expect(activeBoss({ ...boss, friends: ['grandma'] })).toBeNull();
    expect(ctxFromSave({ ...boss, friends: ['grandma'] }).boss).toBeNull();
    const w = unfriend({ ...boss, friends: ['wrestler'] }, 'wrestler');
    expect(w.bossOffDay).toBe(BOSS_DAY);
    expect(activeBoss(w)).toBeNull();
    expect(unfriend(makeSave({ day: 2, friends: ['wrestler'] }), 'wrestler').bossOffDay).toBeUndefined();
  });

  it('The Ghost: unfriended after 2 nights, a random rare friend you don\'t have takes his place', () => {
    const s = makeSave({ friends: ['ghost', 'pets-see'], friendState: { ghost: { nights: 2, since: 0 }, 'pets-see': { nights: 0, since: 0 } } });
    const after = unfriend(s, 'ghost');
    expect(after.friends).toHaveLength(2);
    expect(after.friends[0]).toBe('pets-see');
    expect(FRIEND_MAP[after.friends[1]].rarity).toBe('rare');
    expect(after.friends).not.toContain('ghost');
    expect(unfriend({ ...s, friendState: { ghost: { nights: 1, since: 0 } } }, 'ghost').friends).toEqual(['pets-see']);
  });

  it('friends count nights with you (played or skipped); The Bookworm leaves at 0', () => {
    let s = addFriend(makeSave({ day: 2, friends: [] }), 'bookworm');
    expect(s.friendState?.bookworm.nights).toBe(0);
    for (let i = 0; i < 4; i++) s = skipNight({ ...s, day: 2 });
    expect(s.friendState?.bookworm.nights).toBe(4);
    expect(s.friends).toContain('bookworm');
    s = skipNight({ ...s, day: 2 });
    expect(s.friends).not.toContain('bookworm');
  });

  it('The Ramen Guy fades with posts seen and leaves at ×1; The Party Animal lasts N posts', () => {
    const s = makeSave({ friends: ['ramen', 'partyanimal'], friendState: { ramen: { nights: 0, since: 0 }, partyanimal: { nights: 0, since: 0 } }, runCounters: { itemsUsed: 0, refreshes: 0, packsSkipped: 0, postsSeen: 20 } });
    const h = hooksOf(s);
    expect(applySeen(h, 100, postOf({ type: 'pets' }), st(s, { seenCount: 0 }))).toBe(Math.round(100 * (V.ramen - R.ramenDecay * 20)));
    const ctx = ctxFromSave(s);
    const n = { ...makeNight(s), ended: 'asleep' as const, seenCount: 60 };
    const next = applyResult(s, { ...finishNight(ctx, n), passed: true });
    expect(next.friends).toEqual([]); // ramen at ×1 after 80 posts, party animal done
    expect(countersOf(next).postsSeen).toBe(80);
  });

  it('counters: refreshes, packs closed without a card, items used', () => {
    const s = ensureShop(makeSave({ day: 2, dopamine: 1000, friends: [] }));
    expect(countersOf(reroll(s)).refreshes).toBe(1);
    const open = { ...s, openPack: { id: 'p', pack: PACK_MAP.items, choices: [], picksLeft: 1, taken: [] } };
    expect(countersOf(closePack(open)).packsSkipped).toBe(1);
    expect(countersOf(closePack({ ...open, openPack: { ...open.openPack, taken: ['x'] } })).packsSkipped).toBe(0);
    const ctx = ctxFromSave(s);
    expect(countersOf(applyResult(s, { ...finishNight(ctx, { ...makeNight(s), ended: 'asleep', itemsUsed: 2 }), passed: true })).itemsUsed).toBe(2);
  });

  it('The Coach makes Boost packs free; Your little brother copies an item every morning', () => {
    const boost = Object.values(PACK_MAP).find((p) => p.kind === 'category')!;
    expect(packCost(makeSave({ day: 3, friends: ['coach'] }), boost.id)).toBe(0);
    expect(packCost(makeSave({ day: 3, friends: [] }), boost.id)).toBeGreaterThan(0);
    const key = allItemKeys()[0];
    const s = makeSave({ friends: ['littlebro'], items: [key] });
    const ctx = ctxFromSave(s);
    const next = applyResult(s, { ...finishNight(ctx, { ...makeNight(s), ended: 'asleep' }), passed: true });
    expect(next.items).toEqual([key, key]);
  });
});
