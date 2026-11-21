/**
 * Generates docs/SYSTEMS.md from the actual game data, so the list is never out of date.
 * Run: npm run systems
 */
import { writeFileSync } from 'node:fs';
import { appMaxLevel, APPS } from '../src/game/apps';
import { BASE, DIFFICULTIES, roundPrice, UNLIMITED_SLOTS } from '../src/game/balance';
import { NIGHTS_PER_WEEK } from '../src/game/run';
import { TAGS, tagScope, TYPES, UNIVERSAL_TAGS } from '../src/game/content';
import { UPGRADES } from '../src/game/economy';
import { friendMaxLevel, FRIENDS, friendText } from '../src/game/friends';
import { PACKS } from '../src/game/shop';
import { allItemKeys, itemInfo, itemsByFamily } from '../src/game/items';
import { ACTION_KINDS, EVENT_TYPES } from '../src/game/events';
import { BOSSES } from '../src/game/bosses';

const TYPE_LABEL = Object.fromEntries(TYPES.map((t) => [t.id, `${t.icon} ${t.label}`]));
const TAG_LABEL = Object.fromEntries(TAGS.map((t) => [t.id, t.label]));
const KIND: Record<string, string> = { photo: '📸 Photo', video: '🎞️ Video', text: '💬 Text' };

/** Turns description tokens into readable markdown. */
const plain = (s: string) =>
  s.replace(/\[([^\]]+)\]/g, (_, tok: string) => {
    const [k, v] = tok.split(':');
    if (k === 'type') return `[${TYPE_LABEL[v]}]`;
    if (k === 'tag') return `[${TAG_LABEL[v]}]`;
    if (k === 'kind') return `[${KIND[v]}]`;
    if (k === 'mult') return v.startsWith('+') ? `**Mult ${v}**` : `**Mult ×${v}**`;
    if (k === 'icon') return ({ heart: '❤️', flag: '🚩', bookmark: '🔖' } as Record<string, string>)[v] ?? v;
    if (k === 'see') return '[👀 Seen]';
    if (k === 'both') return '[👀 Seen / ❤️ Like]';
    if (k === 'like') return '[❤️ Like]';
    if (/^[+−-]\d/.test(k)) return `**${k} 🧠**`;
    return tok;
  });

const b = BASE;
const L: string[] = [];
const p = (...x: string[]) => L.push(...x);
const range = (r: [number, number]) => (r[0] === r[1] ? `${r[0]}` : `${r[0]} … ${r[1]}`);

p('# Doom Scroll · Systems reference', '', '_Generated from the game data by `npm run systems`. Do not edit by hand._', '');

p('## 1. Posts', '');
p('Every post has **one category (type)**, **0–3 tags**, a **channel**, and a **rarity**. Posts show only their icon; category + tags sit together at the bottom.');
p('- **Seen value:** 🧠 you get (or lose) the moment the post appears.');
p('- **Like value:** 🧠 you get when you like it (costs 1 like).');
p(`- **Rarity:** Rare ×${b.rarity.rareMult} (${b.rarity.rare * 100}%), Viral ×${b.rarity.viralMult} (${b.rarity.viral * 100}%). Only good categories can be rare.`);
p(b.tolerance.decay === 1 ? '- **Tolerance:** off by default (repeat categories are not penalised). The Variety Seeker friend rewards new categories instead.' : `- **Tolerance:** ×${b.tolerance.decay} per repeat (floor ×${b.tolerance.floor}).`);
p('- **Breakdown:** each post shows *base → actual* and, on tap, every step that changed it (rarity, buffs, category upgrades, combo, apps, friends, bosses).', '');
p('| Category | Seen | Like | Sleepiness | Good? | Exclusive tag | Shared tags |', '|---|---|---|---|---|---|---|');
for (const t of TYPES) p(`| ${t.icon} ${t.label} | ${range(t.view)} | ${range(t.like)} | ${t.sleep >= 0 ? '+' : ''}${t.sleep} | ${t.positive ? 'yes' : 'no'} | ${TAG_LABEL[t.ownTag]} | ${t.sharedTags.map((x) => TAG_LABEL[x]).join(' ')} |`);
p('', '### Tags (flavour only)', '', '**Tags have no gameplay effect for now:** nothing (apps, friends, items, combos, upgrades) reads them.', '');
p(`A post carries ${b.tags.min}–${b.tags.max} tags, only from its category's pool: its **exclusive** tag (only ever on that category), its **2 shared** tags (each shared by a few categories), and the **universal** tags (any post). Pick weights: exclusive ${b.tags.weights.own}, shared ${b.tags.weights.shared}, universal ${b.tags.weights.universal} (+${b.tags.signatureBonus} for the channel's signature tags). So themes like Food + #yummy + #aesthetic are buildable, and #floof never shows on Food. **Ads never have tags.**`, '');
p(`Universal: ${UNIVERSAL_TAGS.map((t) => TAG_LABEL[t]).join(' · ')}`, '');
p('| Shared tag | Shows on |', '|---|---|');
for (const t of TAGS) { const sc = tagScope(t.id); if (sc.kind === 'shared') p(`| ${t.label} | ${sc.types.map((x) => TYPE_LABEL[x]).join(', ')} |`); }
p('');

p('## 2. Night actions (charges per night)', '');
p('| Action | Start | What it does |', '|---|---|---|');
p(`| ❤️ Like (or double-tap) | ${b.start.likes} | Collect the like value; activates the post's 🔗 combo |`);
p(`| 🚩 Report | ${b.start.reports} | That category ×${b.report.factor} as frequent **for tonight only** |`);
p(`| ➕ Follow | ${b.start.follows} slot(s) | Saves the account (channel + category + tags) for the run; each post of that category has a ${b.follow.chance * 100}% chance to be from a followed account. Tap Following on one of its posts to unfollow and free the slot |`);
p(`| 🔖 Save for later | ${b.start.saves} per night (+${b.perLevel.saves} per upgrade) | Tap the bookmark to save a post (tap again to unsave). Long-press it to open your saved posts (they carry over to later nights) and show one right now: it's seen fresh and the current post is pushed down |`);
p(`| 📤 Share | — | Send the post to a friend **of the same category** (each friend takes one share per night). Every post has a share bonus, stronger than a like |`);
p('', 'Ads can never be liked, reported, saved, shared or followed.', '');
p('### Share bonuses (rolled per post)', '', '| Bonus | Weight | Effect |', '|---|---|---|');
p(`| 🧠 Dopamine | ${b.share.weights.dopamine} | +base like ×${b.share.dopamineMult} (min ${b.share.dopamineMin}) |`);
p(`| 😴 Wake up | ${b.share.weights.sleep} | −${b.share.sleep} sleepiness |`);
p(`| ⏭ Next post | ${b.share.weights.next} | a little 🧠 now (base like ×${b.share.nextBrainsMult}, min ${b.share.nextBrainsMin}) + "Next [X] post": **Mult ×${b.next.mults.join('/')}** or **+${b.next.adds.join('/')} 🧠** (${b.next.addChance * 100}% flat) on the next post of X tonight, however long it takes; X = the post's category ${b.next.sameTypeChance * 100}% of the time, else another good one |`);
p(`| 🎁 Item | ${b.share.weights.item} | a random item (shop odds) |`);
p(`| 📦 Pack | ${b.share.weights.pack} | a free pack, opened right away (kinds as in the shop; tiers ${Object.entries(b.giftPacks.tierWeights).map(([k, w]) => `${k} ${w}`).join(' / ')}) |`);
p('', `**Like extras:** ${b.likeBonus.chance * 100}% of good posts without a combo also give an extra when liked (weights: ${Object.entries(b.likeBonus.weights).map(([k, w]) => `${k} ${w}`).join(', ')}; sleep = −${b.likeBonus.sleep}). A like with a next / item / pack extra gives ×${b.combo.likeFactor} of its 🧠.`);
p('', `**Rare / viral posts** give better bonuses: next / item / pack weigh ×${b.rareBonus.goodMult.rare} (rare) / ×${b.rareBonus.goodMult.viral} (viral), their like has an extra ${b.rareBonus.likeChance.rare * 100}% / ${b.rareBonus.likeChance.viral * 100}% of the time, and ${b.rareBonus.double.rare * 100}% / ${b.rareBonus.double.viral * 100}% of their bonuses come with a second one. Free packs queue up and open one after another (never during a location event).`);
p('', 'No sharing on the Group Chat Muted (Sunday) or Friends Busy (Saturday) boss nights.', '');

p('## 3. Combos', '');
p(`Written "If the next post is [X] (×N)": (×N) = how many posts it still waits for, counting down ×3 → ×2 → (none). ${b.combo.chance * 100}% of good posts carry one: "If the next post is [X]: [👀 Seen] **+${b.combo.adds.join('/+')} 🧠**" (${b.combo.addChance * 100}%; flat combos only add to Seen) or "[👀 Seen / ❤️ Like] **Mult ×N**" with N = ${b.combo.mults.join('/')} (Mult combos multiply both values) (or within the next ${Math.max(...b.combo.windows)} posts). Like the post to activate it. X is the post's own category ${b.combo.sameTypeChance * 100}% of the time, else another good category. Combos stack and show in the pile at the top of the screen.`, '');

p('## 4. Night end, battery, sleep, target', '');
p(`- 🔋 Battery: −${b.battery.perSwipe}% per swipe (nothing else uses battery). Max ${b.start.battery}% (+${b.perLevel.battery}% per Bigger Battery level).`);
p(`- 😴 Sleepiness: +${b.sleep.basePerPost} per post + the category's value, +${b.sleep.lateExtra} after ${b.sleep.lateAfterPosts} posts, idle +${b.sleep.idlePerSec}/s. Drowsy effect at ${b.sleep.drowsyAt}% / ${b.sleep.veryDrowsyAt}%.`);
p(`- **Go to sleep** on purpose: +${b.night.goSleepBonus.map((t, i) => `${Math.round(t.pct * 100)}% (sleepiness ${i ? b.night.goSleepBonus[i - 1].below : 0}–${Math.min(100, t.below)})`).join(', ')} of tonight's 🧠, and the phone charges to ${b.night.sleepRecharge}%. Falling asleep: no bonus, +${b.night.recharge}% battery. Dead phone: no bonus, ${b.night.deadRecharge}% battery but −${b.night.deadSleepRecover} sleepiness only. ${b.night.forgotChargeChance * 100}% of nights you forgot to charge (${b.night.forgotChargeLevel * 100}%).`);
p(`- 🎯 Target: ${b.target.base} + ${b.target.perNight}·n + ${b.target.accel}·n² (n = night − 1). Missing it ends the run.`);
p(`- 📺 Stay awake (rewarded ad, ${b.monetization.revivesPerNight}× per night, only if below target): −${b.monetization.reviveSleep}% sleep or +${b.monetization.reviveBatteryPct}% battery.`, '');

p(`## 5. Run structure: ${b.run.weeks} weeks, weekend bosses, skipping`, '');
p(`- A run is **${b.run.weeks} weeks × ${NIGHTS_PER_WEEK} nights** (${b.run.weeks * NIGHTS_PER_WEEK}). Survive the last night to **win**. Miss a target and the run ends.`);
p('- Before every night (except the very first) the **week overview** shows the week (✓ played, ⏭ skipped), every night\'s target, how much 🧠 you have, tonight\'s target, and this weekend\'s bosses (**Saturday** minor boss in orange, **Sunday** boss in red). Go to bed is the last button.');
p(`- **Skip** any non-boss night: no night and no shop, but you get a reward: 🧠 (${b.skip.dopamineBase} + ${b.skip.dopaminePerNight}×night), a random item, a free [👀 Seen] category upgrade level (a category that isn't maxed), or a buff for the next night ([👀 Seen] +${b.skip.buffSeenAdd[0]}–${b.skip.buffSeenAdd[1]} 🧠 on a category, +${b.skip.buffLikes} likes, +${b.skip.buffReports} report, +${b.skip.buffBatteryPct}% battery). Odds (weights): ${Object.entries(b.skip.kindWeights).map(([k, w]) => `${k} ${w}`).join(', ')}.`);
p(`- **Boss nights** can't be skipped. Each week draws one Saturday (minor) and one Sunday boss, no repeats in a run:`, '');
p('  - Saturday (easier):');
for (const x of BOSSES.filter((x) => x.tier === 'minor')) p(`    - ${x.icon} **${x.name}**: ${plain(x.description)}`);
p('  - Sunday:');
for (const x of BOSSES.filter((x) => x.tier === 'major')) p(`    - ${x.icon} **${x.name}**: ${plain(x.description)}`);
p('');

p('## 6. Items (consumables, ' + (b.items.slots >= UNLIMITED_SLOTS ? 'no limit' : 'max ' + b.items.slots) + ')', '');
p('From item offers, Item packs, skip rewards, shares, likes and location events (same pool and odds); use them during a night from 🎒 (one use each). Every item runs as event actions. Odds: each family gets its weight, split evenly over its items.', '');
for (const fam of itemsByFamily()) {
  p(`- **${fam.label}** (weight ${b.items.familyWeights[fam.id]}):`);
  const shown = new Set<string>();
  for (const k of allItemKeys()) {
    const it = itemInfo(k, b);
    const [id, t] = k.split(':');
    if (it.family !== fam.id || shown.has(id)) continue;
    shown.add(id);
    const lbl = t ? TYPE_LABEL[t as keyof typeof TYPE_LABEL] : '';
    p(`  - ${it.icon} **${t ? it.name.replace(TYPES.find((x) => x.id === t)!.label, '[Category]') : it.name}** (${it.rarity}): ${t ? plain(it.description).replace(`[${lbl}]`, 'that category') : plain(it.description)}`);
  }
}
p('', 'Level Up is never offered for a category that is already maxed.', '');

p('## 7. Shop', '');
p(`Every morning (after a played night): **${b.shop.offers} random offers** (any mix of account, feed, category, friend or item — weighted ${Object.entries(b.shop.offerKindWeights).map(([k, w]) => `${k} ${w}`).join(', ')}) and **${b.shop.packOffers} random packs** (repeats allowed). Each offer can be bought once. **Refresh** (button at the top of the shop; re-rolls offers *and* packs): unlimited, costs ${b.shop.rerollBase} (+${b.shop.rerollStep} each; the Bargain Hunter makes the first ones each morning free).`, '');
p('### Account upgrades', '', '| Upgrade | Lv 0 → Lv 1 | Base cost |', '|---|---|---|');
for (const u of UPGRADES) p(`| ${u.emoji} ${u.name} | ${plain(u.describe(0, b))} → ${plain(u.describe(1, b))} | ${b.costs[u.id]} |`);
p('', `Costs grow ×${b.costs.growth} per level (max ${b.maxUpgradeLevel}; Ad Blocker max ${b.ads.maxBlockLevel}).`, '');
p('### Feed tweaks', '', `**+ / − [category]**: frequency ±${b.typeBias.stepPct * 100}% per level (−${b.typeBias.maxLevel} … +${b.typeBias.maxLevel}). Cost ${b.costs.typeBias} × ${b.costs.typeBiasGrowth}^|level|; moving back toward 0 is free. (Ads aren't tunable: use Ad Blocker.)`, '');
p('### Category upgrades (good categories only)', '', `- **[👀 Seen] [category]**: +${b.categoryPerk.seenPerLevel} 🧠 per level on posts of that category.`, `- **[❤️ Like] [category]**: +${b.categoryPerk.likePerLevel} 🧠 per level when you like one.`, `- Max ${b.categoryPerk.maxLevel} levels each. Cost ${b.costs.categoryPerk} × ${b.costs.growth}^level. Levels also come from Level Up items, skip rewards and (later) event triggers.`, '');
p('### Packs (pick from cards; tier is random)', '', 'Tiers: basic, **Trending** (more cards), **Viral** (keep 2).', '', '| Pack | Cards | Keep | Base price | Weight |', '|---|---|---|---|---|');
for (const pk of PACKS) p(`| ${pk.icon} ${pk.name} | ${pk.size} | ${pk.picks} | ${roundPrice(pk.baseCost, b)} | ${pk.weight || 'hidden'} |`);
p('', `Pack prices +${b.shop.packPriceGrowthPerNight * 100}% per night.`, '');

p(`## 8. Friends (${b.friends.slots >= UNLIMITED_SLOTS ? 'no limit' : `max ${b.friends.slots}`}, from Friend Request packs)`, '', `Anonymous for now (no names; random generation planned). Effects are always on. Applied after apps. Silenced by the Group Chat Muted boss. **Levels:** getting a friend you already have (shop offer or Friend Requests pack) levels it up, up to Lv ${b.friends.maxLevel}; each level makes its effect stronger, and removing it gives back the rarity value × its level (${Object.entries(b.friends.unfriendValue).map(([r, v]) => `${r} ${v}`).join(', ')} 🧠 per level).`, '', `| Friend | Category (shares) | Rarity | Lv 1 | Lv ${b.friends.maxLevel} |`, '|---|---|---|---|---|');
for (const f of FRIENDS) p(`| ${f.avatar} ${f.title} | ${TYPE_LABEL[f.type]} | ${f.rarity} | ${plain(friendText(f, 1))} | ${friendMaxLevel(f.id) > 1 ? plain(friendText(f, b.friends.maxLevel)) : "doesn't level"} |`);
p('');

p(`## 9. Apps (${b.apps.slots >= UNLIMITED_SLOTS ? 'no limit' : `max ${b.apps.slots}`}, from promoted posts in the feed → real rewarded ad)`, '', `Applied **in list order, top → bottom**, before friends. 0–${b.appAds.chances.length} promoted apps per night (${b.appAds.chances.map((c) => c * 100 + '%').join(' / ')}). **Levels:** a promoted post for an app you already have levels it up (up to Lv ${b.apps.maxLevel}), like friends; uninstalling gives back the rarity value × its level (${Object.entries(b.apps.sellValue).map(([r, v]) => `${r} ${v}`).join(', ')} 🧠 per level). Rarity shows as the same C / U / R badge as friends.`, '', `| App | Rarity | Lv 1 | Lv ${b.apps.maxLevel} |`, '|---|---|---|---|');
for (const a of APPS) p(`| ${a.icon} ${a.name} | ${a.rarity} | ${plain(a.at(1).description)} | ${appMaxLevel(a.id) > 1 ? plain(a.at(b.apps.maxLevel).description) : "doesn't level"} |`);
p('');

p('## 10. How effects can work (hook types)', '');
p('Every friend/app is built from these building blocks (see `AppHooks` in `src/game/apps.ts`):', '');
p('| Hook | Meaning | Example |', '|---|---|---|');
p('| `seen` | change a post\'s Seen value (+N or Mult) | Snappy, The Pet Lurker |');
p('| `like` | change a post\'s Like value | Hype House, The Hype Friend |');
p('| `sleepMult` / `sleepFlat` | change sleepiness gained per post | Night Mode, Lofi Radio |');
p('| `batteryMult` | change battery per swipe | Battery Saver, The Tech Guy |');
p('| `typeWeight` | change how often a category appears (0 = never) | Ex-Blocker, The Zen One |');
p('| `comboBonus` | add to every combo multiplier | Combo Coach, The Combo Kid |');
p('| `extraLikes` / `extraReports` | more charges per night | Like Farm, The Plug, Snitch |');
p('| `freeRefreshes` | free shop refreshes every morning | The Bargain Hunter |');
p('| `seen` + `firstOfType` | bonus the first time a category appears tonight | The Variety Seeker |');
p('| `mirror` (apps only) | copy the app below | Mirror |', '');

p('## Event triggers (engine ready, no content uses them yet)', '');
p('Apps and friends can also react to events through `on` handlers (`src/game/events.ts`). Items already run through the same actions.', '');
p(`- **Events:** ${EVENT_TYPES.join(', ')}.`);
p(`- **Actions (closed list):** ${ACTION_KINDS.join(', ')}. Tonight-only except feedLevel / categoryLevel (kept for the run, banked when the night ends; clamped when written).`);
p(`- **Safety:** apps (dock order) then friends; each listener has its own seeded dice; actions never fire new events (no chaining); max ${b.events.maxActionsPerEvent} actions per event and ${b.events.maxActionsPerNight} per night; malformed actions are ignored; handlers get a read-only night.`);
p('- **Timing:** post values are computed when a post is SEEN, so value / feed actions affect the following posts, never the one on screen. Feed changes re-roll the pre-generated next post.', '');
p('## 11. Difficulty presets', '');
for (const [id, d] of Object.entries(DIFFICULTIES)) p(`- **${d.label}** (\`${id}\`): ${d.description}`);
p('');

writeFileSync('docs/SYSTEMS.md', L.join('\n'));
console.log(`docs/SYSTEMS.md written (${L.length} lines)`);
