/**
 * Engine sanity checks + balance simulation.
 * Run: npm run simulate            (normal)
 *      npx tsx scripts/simulate.ts hard
 */
import assert from 'node:assert/strict';
import { Difficulty, getBalance } from '../src/game/balance';
import { TYPES } from '../src/game/content';
import { buyUpgrade, newSave, shiftTypeBias, UPGRADES, upgradeCost, upgradeMaxLevel } from '../src/game/economy';
import {
  applyResult,
  canFollow,
  ctxFromSave,
  finishNight,
  followCurrent,
  likeCurrent,
  likeSaved,
  nextPost,
  reportCurrent,
  saveCurrent,
  startNight,
  tick,
} from '../src/game/engine';
import { NightState, SaveData } from '../src/game/types';

// ---------- Unit checks ----------
{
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

  // starting resources
  assert.equal(a.likesLeft, 5); assert.equal(a.reportsLeft, 1); assert.equal(a.followsLeft, 0); assert.equal(a.savesLeft, 0);

  // tags within 0..3
  for (const p of x.posts) assert.ok(p.tags.length >= 0 && p.tags.length <= 3, 'tag count in range');

  // one step at a time
  const n1 = nextPost(ctx, a);
  assert.equal(n1.index, 1); assert.equal(n1.posts.length, 3);

  // like / double like
  const liked = likeCurrent(n1);
  assert.equal(liked.likesLeft, 4);
  assert.equal(likeCurrent(liked), liked);

  // saves start at 0 → blocked
  assert.equal(saveCurrent(n1), n1);
  const withSave = { ...n1, savesLeft: 1 };
  const saved = saveCurrent(withSave);
  assert.equal(saved.saved.length, 1);
  const fromTray = likeSaved(saved, saved.saved[0].id);
  assert.equal(fromTray.saved.length, 0); assert.equal(fromTray.likesLeft, saved.likesLeft - 1);

  // follow
  assert.equal(canFollow(n1), false, 'no follows at start');
  let f: NightState = { ...n1, followsLeft: 1 };
  while (!canFollow(f)) f = { ...nextPost(ctx, f), followsLeft: 1 };
  const followed = followCurrent(ctx, f);
  assert.equal(followed.followed.length, 1); assert.equal(followed.followsLeft, 0);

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

  // idle → asleep
  let t = n1;
  for (let i = 0; i < 2000 && !t.ended; i++) t = tick(ctx, t, 1);
  assert.equal(t.ended, 'asleep');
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
  console.log(`  ads per 400 posts: ${adsNormal} → ${adsBlocked} with Ad Blocker 5`);
  console.log('✔ unit checks passed');
}

// ---------- Balance simulation ----------
type Policy = 'passive' | 'smart';

function playNight(save: SaveData, policy: Policy) {
  const ctx = ctxFromSave(save);
  let n = startNight(save);
  let guard = 0;
  while (!n.ended && guard++ < 2000) {
    const p = n.posts[n.index];
    if (policy === 'smart') {
      const comboValue = p.combo ? 6 : 0;
      if (p.likeReward + comboValue >= 9 && n.likesLeft > 0) n = likeCurrent(n);
      else if (!TYPES.find((t) => t.id === p.type)!.positive && n.reportsLeft > 0) n = reportCurrent(ctx, n);
      else if (p.combo && n.savesLeft > 0) n = saveCurrent(n);
      if (canFollow(n) && (p.type === 'friends' || p.type === 'travel')) n = followCurrent(ctx, n);
    }
    n = tick(ctx, n, 2);
    if (n.ended) break;
    n = nextPost(ctx, n);
  }
  return finishNight(ctx, n);
}

function campaign(policy: Policy, nights: number, difficulty: Difficulty) {
  let save: SaveData = { ...newSave(42), difficulty };
  const b = getBalance(difficulty);
  let asleep = 0, posts = 0, combos = 0;
  const rows: string[] = [];
  for (let d = 0; d < nights; d++) {
    const r = playNight(save, policy);
    save = applyResult(save, r);
    asleep += r.reason === 'asleep' ? 1 : 0;
    posts += r.postsSeen;
    combos += r.comboHits;
    for (;;) {
      const options = UPGRADES.filter((u) => save.upgrades[u.id] < upgradeMaxLevel(u.id, b))
        .map((u) => ({ u, c: upgradeCost(u.id, save.upgrades[u.id], b) }))
        .sort((a, z) => a.c - z.c);
      if (!options.length || options[0].c > save.dopamine) break;
      save = buyUpgrade(save, options[0].u.id);
    }
    if (d < 2 || d === nights - 1 || d % 10 === 9)
      rows.push(`  night ${String(r.day).padStart(2)}: ${r.reason.padEnd(7)} posts ${String(r.postsSeen).padStart(3)}  combos ${r.comboHits}  +${r.total} 🧠`);
  }
  console.log(`\n[${difficulty}/${policy}] ${nights} nights · asleep ${asleep}/${nights} · avg posts ${(posts / nights).toFixed(1)} · combos ${combos} · lifetime ${save.lifetimeDopamine}`);
  rows.forEach((r) => console.log(r));
}

const diff = (process.argv[2] as Difficulty) || 'normal';
campaign('passive', 30, diff);
campaign('smart', 30, diff);
