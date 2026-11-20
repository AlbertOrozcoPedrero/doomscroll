/**
 * Engine sanity checks + balance simulation.
 * Run: npm run simulate            (normal)
 *      npx tsx scripts/simulate.ts hard
 */
import assert from 'node:assert/strict';
import { Difficulty, getBalance } from '../balance';
import { tagScope, tagsForType, TYPES } from '../content';
import { FRIEND_MAP, FRIENDS } from '../friends';
import { breakdownLines } from '../breakdown';
import { ctxFromSave as ctxFS, shareBrains, shareCurrent, shareTargets, sharesLeft, startNight as sN, nextPost as nP } from '../engine';
import { applySeen, resolveApps } from '../apps';
import { skipNight } from '../run';
import { buyUpgrade, newSave, shiftTypeBias, upgradeCost } from '../economy';
import { addFriend, applyChoice, friendCandidates, unfriend, buyOffer, ensureShop, friendsFull, installApp, offerCost, openPack, PACK_MAP, packCost, reorderApps, reroll } from '../shop';
import {
  applyResult,
  canFollow,
  ctxFromSave,
  finishNight,
  followCurrent,
  goToSleep,
  unfollowCurrent,
  likeCurrent as likeC,
  showSaved,
  nextPost,
  projectedTotal,
  reportCurrent,
  revive,
  saveCurrent as saveC,
  startNight,
  tick,
  useItem,
} from '../engine';
import { NightState, SaveData } from '../types';

// a plain ctx (no apps / friends): these checks are about the rules, not about event listeners
const plainCtx = () => ctxFromSave(newSave(1));
const likeCurrent = (n: NightState) => likeC(n, plainCtx());
const saveCurrent = (n: NightState) => saveC(n, plainCtx());




// These are the original simulate.ts checks (engine regression), now run by Jest.
describe('engine regression checks', () => {
  it('core feed, actions, combos, saved posts, between nights', () => {
  const save = newSave(1234);
  const ctx = ctxFromSave(save);
  const a = startNight(save);
  const b = startNight(save);
  assert.deepEqual(a.posts.map((p) => p.caption), b.posts.map((p) => p.caption), 'seeded: same seed → same feed');
  let x = a, y = b;
  for (let i = 0; i < 20; i++) { x = nextPost(ctx, x); y = nextPost(ctx, y); }
  assert.deepEqual(x.posts.map((p) => p.id + p.caption), y.posts.map((p) => p.id + p.caption), 'deterministic over 20 swipes');

  const c = startNight({ ...save, seed: 999 });
  assert.notEqual(JSON.stringify(c.posts[0]), JSON.stringify(a.posts[0]), 'different seed → different feed');

  {
    // combos: Mult ×N boosts Seen AND Like, flat +N only Seen — and "tap to see why" shows a line for each
    let mults = 0, adds = 0;
    for (let sd = 1; sd < 80 && (mults < 5 || adds < 5); sd++) {
      const sv = { ...newSave(sd), upgrades: { ...newSave(sd).upgrades, likes: 30 } };
      const cx = ctxFromSave(sv);
      let n = startNight(sv);
      for (let i = 0; i < 80 && !n.ended; i++) {
        if (n.posts[n.index].combo && n.likesLeft > 0) n = likeCurrent(n);
        n = nextPost(cx, { ...n, battery: 100, sleepiness: 0 });
        const q = n.posts[n.index];
        if (!q.hitCombos?.length) continue;
        const seenLines = breakdownLines(q.viewSteps, q.hitCombos).filter((l) => l.source.includes('If the next post is'));
        const likeLines = breakdownLines(q.likeSteps, q.hitCombos).filter((l) => l.source.includes('If the next post is'));
        for (const c of q.hitCombos) {
          if (c.add) {
            adds++;
            assert.ok(seenLines.some((l) => l.rule.add === c.add), 'flat combo shown under Seen');
            assert.ok(!likeLines.some((l) => l.rule.add !== undefined), 'flat combo never under Like');
          } else if (q.viewReward > 0 && q.likeReward > 0) {
            mults++;
            assert.ok(seenLines.some((l) => l.rule.mult === c.mult), 'mult combo shown under Seen');
            assert.ok(likeLines.some((l) => l.rule.mult === c.mult), 'mult combo shown under Like');
          }
        }
        // the lines' changes add up to what the post actually gives
        const sumOf = (lines: ReturnType<typeof breakdownLines>) => lines.reduce((a2, l) => a2 + (l.delta ?? 0), 0);
        assert.equal(q.baseView + sumOf(breakdownLines(q.viewSteps, q.hitCombos)), q.viewReward, 'Seen lines add up');
        assert.equal(q.baseLike + sumOf(breakdownLines(q.likeSteps, q.hitCombos)), q.likeReward, 'Like lines add up');
      }
    }
    assert.ok(mults >= 5 && adds >= 5, `found combo hits (${mults} mult, ${adds} flat)`);
  }
  // the first post of a night is never an ad
  for (let sd = 1; sd <= 300; sd++) {
    const f = startNight({ ...save, seed: sd }).posts[0];
    assert.ok(f.type !== 'ads' && !f.appAd, `first post is not an ad (seed ${sd})`);
  }
    // starting resources
  { const st = getBalance('normal').start;
    assert.equal(a.likesLeft, st.likes); assert.equal(a.reportsLeft, st.reports); assert.equal(a.followsLeft, st.follows); assert.equal(a.savesLeft, st.saves); }

  // tags within 0..3
  for (const p of x.posts) assert.ok(p.tags.length >= 0 && p.tags.length <= 3, 'tag count in range');

  // one step at a time
  const n1 = nextPost(ctx, a);
  assert.equal(n1.index, 1); assert.equal(n1.posts.length, 3);

  // like / double like
  const liked = likeCurrent(n1);
  assert.equal(liked.likesLeft, 4);
  assert.equal(likeCurrent(liked), liked);

  { const z = { ...n1, savesLeft: 0 }; assert.equal(saveCurrent(z), z, 'no save charges → blocked'); }
  const withSave = { ...n1, savesLeft: 1 };
  const saved = saveCurrent(withSave);
  assert.equal(saved.saved.length, 1);
  {
    // show a saved post later: it takes the screen, the current one is pushed down and comes next
    assert.equal(showSaved(ctx, saved, saved.saved[0].id), saved, 'showing the post already on screen does nothing');
    let w = nextPost(ctx, nextPost(ctx, saved));
    const cur = w.posts[w.index];
    const seenBefore = w.seenCount;
    const shown = showSaved(ctx, w, saved.saved[0].id);
    assert.equal(shown.saved.length, 0);
    assert.equal(shown.index, w.index);
    assert.ok(shown.posts[shown.index].id.startsWith(saved.saved[0].id), 'saved post on screen');
    assert.equal(shown.posts[shown.index + 1].id, cur.id, 'current post pushed down');
    assert.equal(shown.seenCount, seenBefore + 1, 'shown post counts as seen');
    assert.equal(shown.battery, w.battery, 'showing costs no battery');
    shown.posts.forEach((p, k) => assert.equal(p.index, k, 'indexes stay in order'));
    {
      // a linked effect keeps counting down when you scroll onto the pushed-down post
      const withCombo = { ...shown, activeCombos: [{ match: { kind: 'type' as const, id: 'pets' as const }, mult: 2, window: 3, remaining: 3, sourceEmoji: '🐾', key: 'test' }] };
      const b2 = nextPost(ctx, withCombo);
      assert.equal(b2.activeCombos.find((c) => c.key === 'test')?.remaining, 2, 'combo counts the re-shown post');
    }
    const back = nextPost(ctx, shown);
    assert.equal(back.posts[back.index].id, cur.id); assert.equal(back.earned, shown.earned, 'no rewards twice');
    const after = nextPost(ctx, back);
    assert.ok(!after.posts[after.index].id.startsWith(cur.id) && after.index === back.index + 1, 'feed continues');
  }
  {
    // between nights: phone died → 100% battery, keeps half the sleepiness; Go sleep → +20%, rested; fell asleep → +10%, rested
    const base = { ...newSave(3), batteryPct: 100 };
    const mk = (reason: 'battery' | 'asleep', went: boolean, batt: number, sleep: number) =>
      applyResult(base, { ...finishNight(ctx, startNight(base)), reason, wentToSleep: went, batteryLeft: batt, sleepiness: sleep, passed: true });
    const dead = mk('battery', false, 0, 60);
    assert.equal(dead.batteryPct, 100); assert.equal(dead.sleepPct, 10, 'dead phone: recover 50 sleepiness');
    assert.ok(startNight(dead).sleepiness >= 10, "next night starts partly rested");
    // saves refill every night (1 + upgrade levels); saved posts carry over
    const usedUp = applyResult(base, { ...finishNight(ctx, { ...startNight(base), savesLeft: 0, ended: 'asleep' }), passed: true });
    const st0 = getBalance('normal').start.saves, perLvl = getBalance('normal').perLevel.saves;
    assert.equal(startNight(usedUp).savesLeft, st0, 'saves refill each night');
    const bought = buyUpgrade({ ...usedUp, dopamine: 9999 }, 'saves');
    assert.equal(startNight(bought).savesLeft, st0 + perLvl, 'upgrade: +1 save per night');
    const went = mk('asleep', true, 40, 30);
    assert.equal(went.batteryPct, 100, 'go sleep: phone charges to 100%'); assert.equal(went.sleepPct, 0);
    const fell = mk('asleep', false, 40, 100);
    assert.equal(fell.batteryPct, 50); assert.equal(fell.sleepPct, 0);
  }

  // follow
  assert.equal(canFollow({ ...n1, followsLeft: 0 }), false, 'no follow without charges');
  let f: NightState = { ...n1, followsLeft: 1 };
  while (!canFollow(f)) f = { ...nextPost(ctx, f), followsLeft: 1 };
  const followed = followCurrent(ctx, f);
  assert.equal(followed.followed.length, 1); assert.equal(followed.followsLeft, 0);
  {
    // the followed account comes back with the same handle, category and tags
    const acct = followed.followed[0];
    let g = followed, seen = 0;
    for (let i = 0; i < 600 && seen < 2; i++) {
      g = nextPost(ctx, { ...g, battery: 100, sleepiness: 0 });
      const p = g.posts[g.index];
      if (p.fromFollowed === acct.id) {
        assert.equal(p.user, acct.user); assert.equal(p.type, acct.type); assert.deepEqual(p.tags, acct.tags);
        seen++;
        if (seen === 2) {
          // unfollow from its own post: slot comes back
          const u = unfollowCurrent(ctx, g);
          assert.equal(u.followed.length, 0); assert.equal(u.followsLeft, 1); assert.equal(u.posts[u.index].fromFollowed, null);
        }
      }
    }
    assert.equal(seen, 2, 'followed account shows up again');
    assert.equal(unfollowCurrent(ctx, f), f, 'can only unfollow from a followed post');
  }

  // report halves weight and re-rolls upcoming post deterministically
  const r1 = reportCurrent(ctx, n1), r2 = reportCurrent(ctx, n1);
  assert.equal(r1.reportWeights[n1.posts[1].type], 0.5);
  assert.equal(r1.posts[2].caption, r2.posts[2].caption);

  // combos: force one
  let cn = startNight(save);
  for (let i = 0; i < 200 && !cn.posts[cn.index].combo; i++) cn = nextPost(ctx, { ...cn, sleepiness: 0, battery: 100 });
  assert.ok(cn.posts[cn.index].combo, 'found a combo post');
  const active = likeCurrent(cn);
  assert.equal(active.activeCombos.length, 1);
  {
    // ×N lasts N posts: a hit doesn't consume it, it just counts down like a miss
    const c0 = { ...active.activeCombos[0], window: 3, remaining: 3 };
    let w = { ...active, activeCombos: [c0], sleepiness: 0, battery: 100 };
    for (let i = 0; i < 3; i++) {
      w = nextPost(ctx, w);
      const left = w.activeCombos.find((c) => c.key === c0.key);
      if (i < 2) assert.equal(left?.remaining, 2 - i, 'combo keeps counting down after hit or miss');
      else assert.ok(!left, 'combo gone after N posts');
    }
  }

  // normal: idling doesn't make you sleepy (only posts do)
  assert.equal(tick(ctx, n1, 60).sleepiness, n1.sleepiness, 'no idle sleep on normal');
  const t = { ...n1, sleepiness: 100, ended: 'asleep' as const };
  assert.equal(nextPost(ctx, t), t);

  // shop
  let s: SaveData = { ...newSave(), dopamine: 10000 };
  s = buyUpgrade(s, 'likes');
  assert.equal(s.upgrades.likes, 1);
  assert.equal(s.dopamine, 10000 - upgradeCost('likes', 0, getBalance('normal')));
  s = shiftTypeBias(s, 'fitness', 1);
  assert.equal(s.typeBias.fitness, 1);
  const before = s.dopamine;
  s = shiftTypeBias(s, 'fitness', -1);
  assert.equal(s.dopamine, before, 'moving bias back to 0 is free');
  // ads: no interactions, always bad; battery only drains on swipe
  let ad = startNight(save);
  for (let i = 0; i < 300 && ad.posts[ad.index].type !== 'ads'; i++) ad = nextPost(ctx, { ...ad, sleepiness: 0, battery: 100 });
  const adPost = ad.posts[ad.index];
  assert.equal(adPost.type, 'ads');
  assert.ok(adPost.viewReward < 0, 'ads take dopamine');
  const adWithCharges = { ...ad, savesLeft: 1 };
  assert.equal(likeCurrent(adWithCharges), adWithCharges, 'cannot like ads');
  assert.equal(reportCurrent(ctx, adWithCharges), adWithCharges, 'cannot report ads');
  assert.equal(saveCurrent(adWithCharges), adWithCharges, 'cannot save ads');
  assert.equal(canFollow(adWithCharges), false, 'cannot follow ads');
  assert.equal(a.battery, a.batteryMax, 'first post costs no battery');
  assert.equal(n1.battery, a.battery - getBalance('normal').battery.perSwipe, 'one swipe = one battery tick');
  assert.equal(followCurrent(ctx, n1).battery, n1.battery, 'actions do not drain battery');
  // ad blocker reduces ad frequency
  const countAds = (s: SaveData) => { let n = startNight(s), c = 0; const cx = ctxFromSave(s); for (let i = 0; i < 400; i++) { n = nextPost(cx, { ...n, sleepiness: 0, battery: 100 }); if (n.posts[n.index].type === 'ads') c++; } return c; };
  const adsNormal = countAds(save), adsBlocked = countAds({ ...save, upgrades: { ...save.upgrades, adblock: 5 } });
  assert.ok(adsBlocked < adsNormal * 0.5, `ad blocker works (${adsNormal} → ${adsBlocked})`);
  });

  it('apps, shop, packs, revive', () => {
  let s: SaveData = { ...newSave(7), dopamine: 5000 };
  s = ensureShop(s);
  assert.equal(s.shop!.offers.length, 3, '3 mixed offers');
  assert.equal(s.shop!.packs.length, 3);
  const before = JSON.stringify(s.shop!.offers.map((o) => o.key));
  const rr = reroll(s);
  assert.notEqual(JSON.stringify(rr.shop!.offers.map((o) => o.key)), before, 'reroll changes offers');
  assert.equal(rr.dopamine, s.dopamine - getBalance('normal').shop.rerollBase);
  const rr2 = reroll(rr);
  assert.equal(rr2.dopamine, rr.dopamine - getBalance('normal').shop.rerollBase - getBalance('normal').shop.rerollStep, 'refreshes are unlimited, each +5 more');
  const withNil = ensureShop({ ...s, friends: ['nil'] });
  assert.equal(reroll(withNil).dopamine, withNil.dopamine, "Nil: the morning's first refresh is free");
  const opened = openPack(s, s.shop!.packs[0].id)!;
  assert.ok(opened.choices.length >= 3);
  let w = applyChoice(opened.save, opened.choices[0]);
  assert.equal(w.friends.length, 2, 'friend added (next to your mum)');
  for (const id of ['marta', 'laia', 'nuria', 'ona', 'carla']) w = addFriend(w, id);
  assert.equal(w.friends.length, 7, 'no max friends by default');
  // your mum: never offered, can't be removed or replaced, doesn't level
  assert.ok(!friendCandidates(w).some((f) => f.id === 'mum'));
  assert.equal(unfriend(w, 'mum'), w);
  assert.equal(addFriend(w, 'mum'), w);
  // friend perks apply: Marta +3 on likes
  const fctx = ctxFromSave({ ...newSave(1), friends: ['marta'] });
  let fn = startNight({ ...newSave(1), friends: ['marta'] });
  const plain = startNight(newSave(1));
  assert.equal(fn.posts[0].likeReward, plain.posts[0].likeReward + (plain.posts[0].likeReward >= 0 ? 3 : 3), 'friend like bonus');
  void fctx; void fn;
  // app ads appear in some nights
  let adNights = 0;
  for (let d = 1; d <= 40; d++) if (startNight({ ...newSave(9), day: d }).appAdSlots.length) adNights++;
  assert.ok(adNights > 10, `app ads show up (${adNights}/40 nights)`);
  // no max apps by default: a 6th just installs; replacing a slot still works
  for (const id of ['snappy', 'loopz', 'threadly', 'memedex', 'pawprint']) w = installApp(w, id);
  assert.equal(w.apps.length, 5);
  assert.equal(installApp(w, 'doubletap').apps.length, 6, 'no max apps');
  assert.equal(installApp(w, 'doubletap', 0).apps.at(-1), 'doubletap', 'not full: it just installs');
  // order matters: +2 then x1.25 vs x1.25 then +2
  const post = { ...startNight(newSave(1)).posts[0], viewReward: 8, type: 'travel' as const };
  const st = { seenCount: 0, likedCount: 0, activeCombos: [], firstOfType: false };
  const a1 = applySeen(resolveApps(['snappy', 'doubletap']), 8, post, st);
  const a2 = applySeen(resolveApps(['doubletap', 'snappy']), 8, post, st);
  assert.ok(a1 > a2, `order matters (${a1} vs ${a2})`);
  assert.equal(applySeen(resolveApps(['mirror', 'snappy']), 8, post, st), 14, 'mirror copies right neighbour');
  // revive
  const ctx = ctxFromSave(newSave(3));
  let n = startNight(newSave(3));
  while (!n.ended) n = nextPost(ctx, { ...n, battery: 100 });
  assert.equal(n.revivesLeft, 0, 'no stay-awake ad by default (monetization.revivesPerNight = 0)');
  const rv = revive(ctx, { ...n, revivesLeft: 1 });
  assert.equal(rv.ended, null); assert.equal(rv.revivesLeft, 0); assert.ok(rv.sleepiness <= 90);
  assert.equal(revive(ctx, { ...rv, ended: 'asleep' }).ended, 'asleep', 'only one revive');
  // hard: time ramp
  const hard = { ...newSave(3), difficulty: 'hard' as const };
  const hctx = ctxFromSave(hard);
  const h0 = startNight(hard);
  const early = tick(hctx, h0, 1).sleepiness - h0.sleepiness;
  const late = tick(hctx, { ...h0, elapsed: 300 }, 1).sleepiness - h0.sleepiness;
  assert.ok(late > early * 2, `hard ramps sleep over time (${early.toFixed(2)} → ${late.toFixed(2)}/s)`);
  // category upgrades: +likePerLevel per level on liking a post of that category
  {
    const base = newSave(77);
    let n0 = startNight(base);
    const c0 = ctxFromSave(base);
    for (let i = 0; i < 100 && n0.posts[n0.index].type === 'ads'; i++) n0 = nextPost(c0, { ...n0, sleepiness: 0, battery: 100 });
    const type = n0.posts[n0.index].type;
    const withPerk = { ...base, catLike: { ...base.catLike, [type]: 2 } };
    let n1 = startNight(withPerk);
    const c1 = ctxFromSave(withPerk);
    for (let i = 0; i < n0.index; i++) n1 = nextPost(c1, { ...n1, sleepiness: 0, battery: 100 });
    const diff = n1.posts[n1.index].likeReward - n0.posts[n0.index].likeReward;
    assert.ok(diff >= 2 * getBalance('normal').categoryPerk.likePerLevel, `category upgrade adds to like reward (+${diff})`);
  }
  // reports only last the night
  {
    const sv = newSave(5);
    const cx = ctxFromSave(sv);
    let n = startNight(sv);
    n = reportCurrent(cx, n);
    const reportedType = n.posts[n.index].type;
    assert.equal(n.reportWeights[reportedType], 0.5);
    const after = applyResult(sv, finishNight(cx, { ...n, ended: 'asleep' }));
    assert.equal(startNight(after).reportWeights[reportedType], 1, 'reports reset next night');
  }
  // breakdown adds up: base + steps = final
  {
    const sv = { ...newSave(8), apps: ['snappy', 'raredar', 'doubletap'], friends: ['marta'], catSeen: { ...newSave(8).catSeen, pets: 2 } };
    const cx = ctxFromSave(sv);
    let n = startNight(sv);
    for (let i = 0; i < 60; i++) {
      const p = n.posts[n.index];
      if (!p.appAd) {
        assert.equal(p.baseView + p.viewSteps.reduce((a, st) => a + st.delta, 0), p.viewReward, `view breakdown adds up (${p.id})`);
        assert.equal(p.baseLike + p.likeSteps.reduce((a, st) => a + st.delta, 0), p.likeReward, `like breakdown adds up (${p.id})`);
      }
      n = nextPost(cx, { ...n, sleepiness: 0, battery: 100 });
    }
  }
  // items: power bank, hype buff
  {
    const sv = { ...newSave(4), items: ['powerbank', 'hype:pets', 'espresso'] };
    const cx = ctxFromSave(sv);
    let n = startNight(sv);
    n = { ...n, battery: 50, sleepiness: 40 };
    n = useItem(cx, n, 0);
    assert.equal(n.battery, 60, 'power bank +10%');
    n = useItem(cx, n, 0); // items shift after each use: hype is now first
    assert.equal(n.buffs.length, 1, 'hype buff active');
    for (let i = 0; i < 80 && n.posts[n.index].type !== 'pets'; i++) n = nextPost(cx, { ...n, sleepiness: 0, battery: 100 });
    assert.ok(n.posts[n.index].viewSteps.some((st) => st.source.includes('Hype') && st.delta === 10), 'hype adds +10 on pets');
  }
  // bosses
  {
    const sun = { ...newSave(6), day: 7, friends: ['marta'], bossOrder: ['muted', 'lowpower', 'burnout'] as const };
    const cx = ctxFromSave({ ...sun, bossOrder: [...sun.bossOrder] });
    assert.equal(cx.boss, 'muted');
    assert.equal(cx.apps.length, 0, 'muted boss: friends have no effect');
    const lp = { ...newSave(6), day: 14, bossOrder: ['muted', 'lowpower', 'burnout'] as ('muted' | 'lowpower' | 'burnout')[] };
    let n = startNight(lp);
    const b0 = n.battery;
    n = nextPost(ctxFromSave(lp), n);
    assert.ok(Math.abs(b0 - n.battery - getBalance('normal').battery.perSwipe * 2) < 0.01, 'low power: double drain');
    const bo = { ...newSave(6), day: 21, bossOrder: ['muted', 'lowpower', 'burnout'] as ('muted' | 'lowpower' | 'burnout')[] };
    const bn = startNight(bo);
    if (bn.posts[0].viewReward > 0) assert.ok(bn.posts[0].viewSteps.some((st) => st.source.includes('Burnout')), 'burnout halves');
  }
  // week-memory bosses
  {
    const base = { ...newSave(6), day: 7, bossOrder: ['fatigue', 'lowpower', 'burnout'] as ('fatigue' | 'lowpower' | 'burnout')[] };
    const n0 = startNight({ ...base, bossOrder: ['lowpower', 'fatigue', 'burnout'] }); // not a memory boss on day 7
    const heavy = startNight({ ...base, weekSeen: { [n0.posts[0].type]: 10 } });
    if (heavy.posts[0].baseView > 0) assert.ok(heavy.posts[0].viewSteps.some((st) => st.source.includes('Fatigue')), 'fatigue applies');
    const ov = startNight({ ...base, bossOrder: ['overexposed', 'lowpower', 'burnout'], weekLiked: { [n0.posts[0].type]: 3 } });
    if (ov.posts[0].baseView > 0) assert.ok(ov.posts[0].viewSteps.some((st) => st.source.includes('Overexposed')), 'overexposed applies');
    // memory resets on Monday
    const sv = { ...newSave(3), day: 7, weekSeen: { pets: 4 } };
    const after = applyResult(sv, finishNight(ctxFromSave(sv), { ...startNight(sv), ended: 'asleep', earned: 9999 }));
    assert.deepEqual(after.weekSeen, {}, 'week memory resets after Sunday');
  }
  // skipping
  {
    const sv = { ...newSave(10), day: 3, firstNightDone: true };
    const sk = skipNight(sv);
    assert.equal(sk.day, 4); assert.equal(sk.history[sk.history.length - 1], 'skipped');
    assert.equal(skipNight({ ...sv, day: 7 }).day, 7, 'cannot skip boss night');
  }
  });

  it('tags and sharing', () => {
  // every post only carries tags its category allows; exclusive tags never leak
  const sv = newSave(3);
  const cx = ctxFS(sv);
  let n = sN(sv);
  for (let i = 0; i < 400 && !n.ended; i++) {
    const p = n.posts[n.index];
    if (p.type === 'ads') assert.equal(p.tags.length, 0, 'ads have no tags');
    for (const t of p.tags) {
      assert.ok(tagsForType(p.type).includes(t), `${t} not allowed on ${p.type}`);
      const sc = tagScope(t);
      if (sc.kind === 'own') assert.equal(sc.type, p.type);
    }
    n = nP(cx, { ...n, battery: 100, sleepiness: 0 });
  }
  // sharing: needs a friend of the post's category, one share per friend per night
  const withLaia = { ...newSave(5), friends: ['laia'] }; // food friend
  const c2 = ctxFS(withLaia);
  {
    // share charges: 1 per night by default, and a share still needs a friend of the post's category
    let q = sN(newSave(5));
    assert.equal(sharesLeft(ctxFS(newSave(5)), q), 1);
    while (!q.posts[q.index].share) q = nP(ctxFS(newSave(5)), { ...q, battery: 100, sleepiness: 0 });
    assert.deepEqual(shareTargets(ctxFS({ ...newSave(5), friends: [] }), q), [], 'no friends → no share');
    // every run starts with your mum: she takes any category, but only passes on the share's 🧠
    assert.deepEqual(newSave(5).friends, ['mum']);
    const cm = ctxFS(newSave(5));
    let seenCombo = false, seenNoBrains = false;
    let z = sN(newSave(5));
    for (let i = 0; i < 400 && !(seenCombo && seenNoBrains); i++) {
      const p = z.posts[z.index];
      if (p.share && !p.shared) {
        const brains = shareBrains(p);
        if (brains <= 0) {
          assert.deepEqual(shareTargets(cm, z), [], 'mum only takes shares that give 🧠');
          seenNoBrains = true;
        } else if (p.share.kind === 'next' && !p.share.also && !seenCombo) {
          assert.deepEqual(shareTargets(cm, z), ['mum'], 'mum takes any category');
          const after = shareCurrent(cm, z);
          assert.ok(after.posts[after.index].shared && after.sharedTo.includes('mum'));
          assert.equal(after.earned, z.earned + brains, 'just the 🧠');
          assert.equal(after.activeCombos.length, z.activeCombos.length, 'no next-post effect from a share with mum');
          assert.equal((after.eventLog ?? []).length, (z.eventLog ?? []).length, 'a share is not listed as "Triggered"');
          seenCombo = true;
        }
      }
      z = nP(cm, { ...z, battery: 100, sleepiness: 0 });
    }
    assert.ok(seenCombo && seenNoBrains);
    assert.ok(FRIENDS.every((f) => f.type !== 'ads'), 'no friend is an Ads friend (ads can\'t be liked or shared)');
    // a same-category friend comes before mum
    while (!shareBrains(q.posts[q.index])) q = nP(ctxFS(newSave(5)), { ...q, battery: 100, sleepiness: 0 });
    const both = ctxFS({ ...newSave(5), friends: ['mum', FRIENDS.find((f) => !f.starter && f.type === q.posts[q.index].type)?.id ?? 'mum'] });
    assert.equal(shareTargets(both, q).slice(-1)[0], 'mum');
  }
  let m = { ...sN(withLaia), shareCharges: 5 };
  let shared = 0, blocked = 0;
  for (let i = 0; i < 300 && !m.ended; i++) {
    const p = m.posts[m.index];
    const t = shareTargets(c2, m);
    if (p.type === 'food' && p.share && !m.sharedTo.includes('laia')) {
      assert.deepEqual(t, ['laia']);
      const before = m.earned;
      m = shareCurrent(c2, m);
      assert.ok(m.posts[m.index].shared && m.sharedTo.includes('laia'));
      if (p.share.brains) assert.equal(m.earned, before + p.share.brains);
      shared++;
    } else {
      if (p.type !== 'food' || m.sharedTo.includes('laia')) { assert.equal(t.length, 0); assert.equal(shareCurrent(c2, m), m); blocked++; }
    }
    m = nP(c2, { ...m, battery: 100, sleepiness: 0 });
  }
  assert.equal(shared, 1, 'one share per friend per night');
  assert.ok(blocked > 0 && FRIEND_MAP.laia.type === 'food');
  // like with a combo gives less than the same post without one
  {
    const sv2 = newSave(9); const c3 = ctxFS(sv2); let q = sN(sv2);
    for (let i = 0; i < 300 && !q.ended; i++) {
      const p = q.posts[q.index];
      if (p.combo && p.baseLike > 0) {
        const plain = Math.round(p.baseLike / getBalance('normal').combo.likeFactor);
        assert.ok(p.baseLike < plain || p.baseLike === 1, 'combo like is reduced');
      }
      q = nP(c3, { ...q, battery: 100, sleepiness: 0 });
    }
  }
  // seen-combos: none by default; a friend with seenComboChance makes them appear and start on sight
  {
    const sv3 = newSave(4); const base = ctxFS(sv3); let q = sN(sv3);
    for (let i = 0; i < 200 && !q.ended; i++) { assert.ok(!q.posts[q.index].seenCombo, 'no seen combos by default'); q = nP(base, { ...q, battery: 100, sleepiness: 0 }); }
    const boosted = { ...base, apps: [...base.apps, { seenComboChance: 1 }] };
    let z = { ...sN(sv3), activeCombos: [] as typeof q.activeCombos };
    let found = false;
    for (let i = 0; i < 60 && !z.ended; i++) {
      z = nP(boosted, { ...z, battery: 100, sleepiness: 0 });
      const p = z.posts[z.index];
      if (p.seenCombo) { assert.ok(z.activeCombos.some((c) => c.key === `${p.id}-seen`), 'seen combo starts on sight'); found = true; break; }
    }
    assert.ok(found, 'seen combos appear with the friend');
  }
  });
});

describe('go to sleep bonus', () => {
  it('is bigger the sleepier you are, and only when you go on purpose', () => {
    const save = newSave(12);
    const ctx = ctxFromSave(save);
    const n = { ...startNight(save), earned: 100 };
    const at = (sleepiness: number, on: boolean) => projectedTotal(ctx, on ? goToSleep({ ...n, sleepiness }) : { ...n, sleepiness: 100, ended: 'asleep' as const });
    expect(at(10, true)).toBe(105);
    expect(at(30, true)).toBe(110);
    expect(at(60, true)).toBe(115);
    expect(at(90, true)).toBe(120);
    expect(at(100, false)).toBe(100); // fell asleep: no bonus
  });
});
