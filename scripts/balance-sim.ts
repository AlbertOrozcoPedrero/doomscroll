/**
 * Engine sanity checks + balance simulation.
 * Run: npm run simulate            (normal)
 *      npx tsx scripts/simulate.ts hard
 */
import { Difficulty, getBalance } from '../src/game/balance';
import { TYPES } from '../src/game/content';
import { FRIEND_MAP } from '../src/game/friends';
import { breakdownLines } from '../src/game/breakdown';
import { ctxFromSave as ctxFS, shareCurrent, shareTargets, sharesLeft, startNight as sN, nextPost as nP } from '../src/game/engine';
import { applySeen, resolveApps } from '../src/game/apps';
import { itemInfo } from '../src/game/items';
import { giftPack } from '../src/game/shop';
import { skipNight, totalNights } from '../src/game/run';
import { buyUpgrade, newSave, shiftTypeBias, upgradeCost } from '../src/game/economy';
import { addFriend, applyChoice, buyOffer, ensureShop, friendsFull, installApp, offerCost, openPack, PACK_MAP, packCost, reorderApps, reroll } from '../src/game/shop';
import {
  applyResult,
  canFollow,
  ctxFromSave,
  finishNight,
  followCurrent,
  goToSleep,
  unfollowCurrent,
  likeCurrent,
  showSaved,
  nextPost,
  projectedTotal,
  reportCurrent,
  revive,
  saveCurrent,
  useItem,
  startNight,
  tick,
} from '../src/game/engine';
import { NightState, SaveData } from '../src/game/types';

// the shop is free in the build for testing pack visuals; the checks and bots use real prices
for (const d of ['easy', 'normal', 'hard'] as const) getBalance(d).shop.free = false;

// ---------- Balance simulation ----------
type Policy = 'passive' | 'smart';

const gifts = { packs: 0, items: 0, nights: 0 };
function playNight(save: SaveData, policy: Policy): { r: ReturnType<typeof finishNight>; installs: string[]; save: SaveData } {
  const ctx = ctxFromSave(save);
  const installs: string[] = [];
  let n = startNight(save);
  let guard = 0;
  while (guard++ < 2000) {
    if (n.ended) {
      // smart bot watches the rewarded ad if it would otherwise fail
      if (policy === 'smart' && projectedTotal(ctx, n) < n.target && n.revivesLeft > 0) { n = revive(ctx, n); continue; }
      break;
    }
    const p = n.posts[n.index];
    // smart bot: tonight / run items right away; battery & sleep items when they'd help
    if (policy === 'smart') {
      const i = n.items.findIndex((k) => {
        const fam = itemInfo(k).family;
        if (fam === 'battery') return n.battery < n.batteryMax * 0.3;
        if (fam === 'sleep') return n.sleepiness > 70;
        return true;
      });
      if (i >= 0) n = useItem(ctx, n, i);
    }
    if (policy === 'smart' && p.appAd && save.apps.length + installs.length < getBalance(save.difficulty).apps.slots) installs.push(p.appAd);
    if (policy === 'smart') {
      // share whenever a friend can take it
      if (shareTargets(ctx, n).length) n = shareCurrent(ctx, n);
      // free packs (shares, likes, events): take the first card(s); items go to tonight's bag, the rest to the run
      while (n.pendingPacks?.length) {
        const [pk, ...rest] = n.pendingPacks;
        n = { ...n, pendingPacks: rest };
        const open = giftPack(save, pk.packId, pk.id);
        gifts.packs++;
        for (const c of open?.choices.slice(0, open.picksLeft) ?? []) {
          if (c.kind === 'items') n = { ...n, items: [...n.items, c.key] };
          else save = applyChoice(save, c);
        }
      }
      const comboValue = p.combo ? 6 : 0;
      if (p.likeReward + comboValue >= 9 && n.likesLeft > 0) n = likeCurrent(n, ctx);
      else if (!TYPES.find((t) => t.id === p.type)!.positive && n.reportsLeft > 0) n = reportCurrent(ctx, n);
      else if (p.combo && n.savesLeft > 0) n = saveCurrent(n, ctx);
      if (canFollow(n) && (p.type === 'friends' || p.type === 'travel')) n = followCurrent(ctx, n);
    }
    n = tick(ctx, n, 2);
    if (n.ended) continue;
    // battery carries over between nights: the smart bot goes to sleep once the target is safely met
    if (policy === 'smart' && n.earned >= n.target * 1.15) { n = goToSleep(n); continue; }
    n = nextPost(ctx, n);
  }
  gifts.nights++;
  return { r: finishNight(ctx, n), installs, save };
}

function shopBot(save: SaveData): SaveData {
  let s = ensureShop(save);
  // 1) Friend Requests if affordable and not full
  for (const pk of s.shop!.packs) {
    if (PACK_MAP[pk.packId].kind === 'friends' && !pk.sold && !friendsFull(s) && s.dopamine >= packCost(s, pk.packId)) {
      const o = openPack(s, pk.id);
      if (o) s = applyChoice(o.save, o.choices.sort((a, z) => (z.rarity === 'rare' ? 1 : 0) - (a.rarity === 'rare' ? 1 : 0))[0]);
    }
  }
  // 2) cheapest offers greedily
  for (;;) {
    const opts = s.shop!.offers.filter((o) => !o.sold).map((o) => ({ o, c: offerCost(s, o) })).filter((x) => x.c !== null && x.c <= s.dopamine).sort((a, z) => a.c! - z.c!);
    if (!opts.length) break;
    const next = buyOffer(s, opts[0].o.id);
    if (next === s) break;
    s = next;
  }
  // keep multipliers last
  const order = [...s.apps].sort((a, z) => (a === 'doubletap' ? 1 : 0) - (z === 'doubletap' ? 1 : 0));
  return reorderApps(s, order);
}

function campaign(policy: Policy, maxNights: number, difficulty: Difficulty) {
  let save: SaveData = { ...newSave(42), difficulty };
  const rows: string[] = [];
  let posts = 0, combos = 0, nights = 0;
  for (let d = 0; d < maxNights; d++) {
    const played = playNight(save, policy);
    const { r, installs } = played;
    save = played.save;
    nights++;
    for (const a of installs) save = installApp(save, a);
    save = applyResult(save, r);
    posts += r.postsSeen;
    combos += r.comboHits;
    if (d < 2 || r.boss || !r.passed)
      rows.push(`  night ${String(r.day).padStart(2)}${r.boss ? ' [' + r.boss + ']' : ''}: ${r.reason.padEnd(7)} posts ${String(r.postsSeen).padStart(3)}  +${String(r.total).padStart(4)} / target ${String(r.target).padStart(4)} ${r.passed ? '✓' : '✗ GAME OVER'}  apps ${save.apps.length} friends ${save.friends.length}`);
    if (!r.passed) break;
    save = shopBot(save);
  }
  console.log(`\n[${difficulty}/${policy}] ${save.runWon ? '🏆 WON' : ''} survived ${save.runOver ? nights - 1 : nights} nights · avg posts ${(posts / nights).toFixed(1)} · combos ${combos} · apps ${save.apps.join(',')} · friends ${save.friends.join(',')}`);
  rows.forEach((r) => console.log(r));
  if (gifts.nights) console.log(`  free packs opened: ${(gifts.packs / gifts.nights).toFixed(2)} per night`);
  gifts.packs = gifts.nights = 0;
}

const diff = (process.argv[2] as Difficulty) || 'normal';
const nights = totalNights({ difficulty: diff });
campaign('passive', nights, diff);
campaign('smart', nights, diff);
