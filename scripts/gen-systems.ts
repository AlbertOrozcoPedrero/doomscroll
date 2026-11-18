/**
 * Generates docs/SYSTEMS.md from the actual game data, so the list is never out of date.
 * Run: npm run systems
 */
import { writeFileSync } from 'node:fs';
import { APPS } from '../src/game/apps';
import { BASE, DIFFICULTIES } from '../src/game/balance';
import { TAGS, TYPES } from '../src/game/content';
import { UPGRADES } from '../src/game/economy';
import { FRIENDS } from '../src/game/friends';
import { PACKS } from '../src/game/shop';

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
    if (k === 'see') return '[👀 See]';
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
p('Every post has **one category (type)**, **0–3 tags**, a **format** (📸 photo / 🎞️ video / 💬 text), a **channel**, and a **rarity**.');
p('- **Seen value:** 🧠 you get (or lose) the moment the post appears.');
p('- **Like value:** 🧠 you get when you like it (costs 1 like).');
p(`- **Rarity:** Rare ×${b.rarity.rareMult} (${b.rarity.rare * 100}%), Viral ×${b.rarity.viralMult} (${b.rarity.viral * 100}%). Only good categories can be rare.`);
p(`- **Tolerance:** good values of a category shrink ×${b.tolerance.decay} each time you've already seen that category tonight (floor ×${b.tolerance.floor}).`);
p('- **Breakdown:** each post shows *base → actual* and, on tap, every step that changed it (rarity, tolerance, perks, combo, apps, friends).', '');
p('| Category | Seen | Like | Sleepiness | Good? | Favourite tags |', '|---|---|---|---|---|---|');
for (const t of TYPES) p(`| ${t.icon} ${t.label} | ${range(t.view)} | ${range(t.like)} | ${t.sleep >= 0 ? '+' : ''}${t.sleep} | ${t.positive ? 'yes' : 'no'} | ${t.tagAffinity.map((x) => TAG_LABEL[x]).join(' ')} |`);
p('', `Tags: ${TAGS.map((t) => t.label).join(' · ')}`, '');

p('## 2. Night actions (charges per night)', '');
p('| Action | Start | What it does |', '|---|---|---|');
p(`| ❤️ Like (or double-tap) | ${b.start.likes} | Collect the like value; activates the post's 🔗 combo |`);
p(`| 🚩 Report | ${b.start.reports} | That category ×${b.report.factor} as frequent **for tonight only** |`);
p(`| ➕ Follow | ${b.start.follows} | Channel followed for the run; each followed channel = ${b.follow.sharePerChannel * 100}% of the feed (max ${b.follow.maxShare * 100}%) |`);
p(`| 🔖 Save for later | ${b.start.saves} | Keep a post; like it from the tray later to fire its combo when you want |`);
p('', 'Ads can never be liked, reported, saved or followed.', '');

p('## 3. Combos', '');
p(`${b.combo.chance * 100}% of good posts carry one: "If the next post is [X]: **Mult ×${b.combo.mults.join('/×')}**" (or within the next ${Math.max(...b.combo.windows)} posts). Like the post to activate it. X is the post's own category ${b.combo.sameTypeChance * 100}% of the time, else one of its tags or another category. Combos stack and show in the pile at the top of the screen.`, '');

p('## 4. Night end, battery, sleep, target', '');
p(`- 🔋 Battery: −${b.battery.perSwipe}% per swipe (nothing else uses battery). Max ${b.start.battery}% (+${b.perLevel.battery}% per Bigger Battery level).`);
p(`- 😴 Sleepiness: +${b.sleep.basePerPost} per post + the category's value, +${b.sleep.lateExtra} after ${b.sleep.lateAfterPosts} posts, idle +${b.sleep.idlePerSec}/s. Drowsy effect at ${b.sleep.drowsyAt}% / ${b.sleep.veryDrowsyAt}%.`);
p(`- Falling asleep: +${b.night.asleepBonus * 100}% bonus. Dead phone: no bonus. ${b.night.forgotChargeChance * 100}% of nights you forgot to charge (${b.night.forgotChargeLevel * 100}%).`);
p(`- 🎯 Target: ${b.target.base} + ${b.target.perNight}·n + ${b.target.accel}·n² (n = night − 1). Missing it ends the run.`);
p(`- 📺 Stay awake (rewarded ad, ${b.monetization.revivesPerNight}× per night, only if below target): −${b.monetization.reviveSleep}% sleep or +${b.monetization.reviveBatteryPct}% battery.`, '');

p('## 5. Shop', '');
p(`Every morning: **3 Phone + 3 Feed + 3 Perk tweaks** and **one pack of each kind**. Each item can be bought once. **Refresh** (re-rolls tweaks *and* packs): ${b.shop.maxRefreshes} per morning (more from friends/apps), costs ${b.shop.rerollBase} (+${b.shop.rerollStep} each).`, '');
p('### Phone upgrades', '', '| Upgrade | Lv 0 → Lv 1 | Base cost |', '|---|---|---|');
for (const u of UPGRADES) p(`| ${u.emoji} ${u.name} | ${u.describe(0, b)} → ${u.describe(1, b)} | ${b.costs[u.id]} |`);
p('', `Costs grow ×${b.costs.growth} per level (max ${b.maxUpgradeLevel}; Ad Blocker max ${b.ads.maxBlockLevel}).`, '');
p('### Feed tweaks', '', `**+ / − [category]**: frequency ±${b.typeBias.stepPct * 100}% per level (−${b.typeBias.maxLevel} … +${b.typeBias.maxLevel}). Cost ${b.costs.typeBias} × ${b.costs.typeBiasGrowth}^|level|; moving back toward 0 is free. (Ads aren't tunable: use Ad Blocker.)`, '');
p('### Perks (per tag)', '', `- **[👀 See] [#tag]**: +${b.tagPerk.flatPerLevel} 🧠 per level each time you see a post with that tag.`, `- **[❤️ Like] [#tag]**: +${b.tagPerk.likeFlatPerLevel} 🧠 per level each time you like one.`, `- Max ${b.tagPerk.maxLevel} levels each. Cost ${b.costs.tagPerk} × ${b.costs.growth}^level.`, '');
p('### Packs (pick from cards; tier is random)', '', '| Pack | Cards | Keep | Base price |', '|---|---|---|---|');
for (const pk of PACKS) p(`| ${pk.icon} ${pk.name} | ${pk.size} | ${pk.picks} | ${pk.baseCost} |`);
p('', `Pack prices +${b.shop.packPriceGrowthPerNight * 100}% per night.`, '');

p('## 6. Friends (max 5, from Friend Request packs)', '', 'Perks are always on. Applied after apps.', '', '| Friend | Rarity | Effect |', '|---|---|---|');
for (const f of FRIENDS) p(`| ${f.avatar} ${f.name} · ${f.title} | ${f.rarity} | ${plain(f.description)} |`);
p('');

p('## 7. Apps (max 5, from promoted posts in the feed → real rewarded ad)', '', `Applied **in list order, top → bottom**, before friends. 0–2 promoted apps per night (${b.appAds.chances.map((c) => c * 100 + '%').join(' / ')}).`, '', '| App | Rarity | Effect |', '|---|---|---|');
for (const a of APPS) p(`| ${a.icon} ${a.name} | ${a.rarity} | ${plain(a.description)} |`);
p('');

p('## 8. How effects can work (hook types)', '');
p('Every friend/app is built from these building blocks (see `AppHooks` in `src/game/apps.ts`):', '');
p('| Hook | Meaning | Example |', '|---|---|---|');
p('| `seen` | change a post\'s Seen value (+N or Mult) | Snappy, Jordi |');
p('| `like` | change a post\'s Like value | Hype House, Marta |');
p('| `sleepMult` / `sleepFlat` | change sleepiness gained per post | Night Mode, Lofi Radio |');
p('| `batteryMult` | change battery per swipe | Battery Saver, Àlex |');
p('| `typeWeight` | change how often a category appears (0 = never) | Ex-Blocker, Marc |');
p('| `comboBonus` | add to every combo multiplier | Combo Coach, Iker |');
p('| `extraLikes` / `extraReports` | more charges per night | Like Farm, Lucía, Snitch |');
p('| `extraRefreshes` | more shop refreshes per morning | Nil |');
p('| `mirror` (apps only) | copy the app below | Mirror |', '');

p('## 9. Difficulty presets', '');
for (const [id, d] of Object.entries(DIFFICULTIES)) p(`- **${d.label}** (\`${id}\`): ${d.description}`);
p('');

writeFileSync('docs/SYSTEMS.md', L.join('\n'));
console.log(`docs/SYSTEMS.md written (${L.length} lines)`);
