/**
 * Balance simulator + engine sanity checks.
 * Run: npx tsx scripts/simulate.ts
 */
import assert from 'node:assert/strict';
import { buyUpgrade, newSave, UPGRADES, upgradeCost } from '../src/game/economy';
import {
  applyResult,
  clockLabel,
  ensureBuffer,
  finishNight,
  likePost,
  reportPost,
  startNight,
  tick,
  viewPost,
} from '../src/game/engine';
import { SaveData } from '../src/game/types';

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Unit checks ----
assert.equal(clockLabel(0), '11:00 PM');
assert.equal(clockLabel(61), '12:01 AM');
assert.equal(clockLabel(185), '2:05 AM');

{
  const rng = mulberry32(1);
  const save = newSave();
  let n = startNight(save, rng);
  assert.equal(n.posts[0].seen, true, 'first post auto-viewed');
  assert.equal(n.seenCount, 1);
  const earnedBefore = n.earned;
  // Viewing the same post twice does nothing.
  const again = viewPost(n, 0, 0);
  assert.equal(again.earned, earnedBefore);
  // Liking an unseen post is blocked.
  n = ensureBuffer(n, 0, rng);
  assert.equal(likePost(n, 1), n);
  // Like works once.
  const liked = likePost(n, 0);
  if (n.posts[0].reported === false) {
    assert.equal(liked.likesLeft, n.likesLeft - 1);
    assert.equal(likePost(liked, 0), liked, 'cannot double-like');
    assert.equal(reportPost(liked, 0), liked, 'cannot report a liked post');
  }
  // Report halves weight.
  const cat = n.posts[1].category;
  const rep = reportPost(n, 1);
  assert.equal(rep.weights[cat], n.weights[cat] * 0.5);
  assert.equal(rep.reportsLeft, n.reportsLeft - 1);
  // Idle tick eventually puts you to sleep.
  let t = n;
  for (let i = 0; i < 1000 && !t.ended; i++) t = tick(t, 1, 0);
  assert.equal(t.ended, 'asleep');
  assert.equal(viewPost(t, 1, 0), t, 'no viewing after the night ends');
  // Upgrades cost and apply.
  let s: SaveData = { ...newSave(), dopamine: 1000 };
  s = buyUpgrade(s, 'battery');
  assert.equal(s.upgrades.battery, 1);
  assert.equal(s.dopamine, 1000 - upgradeCost(UPGRADES[0], 0));
  console.log('✔ unit checks passed');
}

// ---- Balance simulation ----
type Policy = 'passive' | 'smart';

function playNight(save: SaveData, rng: () => number, policy: Policy) {
  let n = startNight(save, rng);
  let guard = 0;
  while (!n.ended && guard++ < 1000) {
    const i = n.index;
    const p = n.posts[i];
    if (policy === 'smart') {
      if (p.likeReward >= 9 && n.likesLeft > 0) n = likePost(n, i);
      else if ((p.category === 'ex' || p.category === 'ads' || p.category === 'news') && n.reportsLeft > 0)
        n = reportPost(n, i);
    }
    n = tick(n, 2, save.upgrades.coffee); // ~2 s per post
    if (n.ended) break;
    n = ensureBuffer(n, save.upgrades.algorithm, rng);
    n = viewPost(n, i + 1, save.upgrades.coffee);
  }
  return finishNight(n);
}

function campaign(policy: Policy, nights: number, seed: number) {
  const rng = mulberry32(seed);
  let save = newSave();
  const rows: string[] = [];
  let asleep = 0;
  let posts = 0;
  for (let d = 0; d < nights; d++) {
    const r = playNight(save, rng, policy);
    save = applyResult(save, r);
    asleep += r.reason === 'asleep' ? 1 : 0;
    posts += r.postsSeen;
    // Buy the cheapest affordable upgrade(s).
    for (;;) {
      const options = UPGRADES.filter((u) => save.upgrades[u.id] < 10)
        .map((u) => ({ u, c: upgradeCost(u, save.upgrades[u.id]) }))
        .sort((a, b) => a.c - b.c);
      if (!options.length || options[0].c > save.dopamine) break;
      save = buyUpgrade(save, options[0].u.id);
    }
    if (d < 3 || d === nights - 1 || d % 10 === 9)
      rows.push(
        `  night ${String(r.day).padStart(2)}: ${r.reason.padEnd(7)} at ${clockLabel(r.endMinutes).padEnd(8)} posts ${String(r.postsSeen).padStart(3)}  +${r.total} 🧠  upgrades ${JSON.stringify(save.upgrades)}`,
      );
  }
  console.log(`\n[${policy}] ${nights} nights · fell asleep ${asleep}/${nights} · avg posts ${(posts / nights).toFixed(1)}`);
  rows.forEach((r) => console.log(r));
}

campaign('passive', 30, 42);
campaign('smart', 30, 42);
