/**
 * The numbers (main menu): every rule and number that drives a run, read live from the run's balance
 * (difficulty + location), so it's always what the game really does. What each category gives and how
 * often it shows up, what a post can carry and the odds, items, friends, apps, upgrades, the shop, packs,
 * targets, playable ads and location events. For thinking about the balance, not for playing.
 */
import { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RichText, TypeChip } from '../components/Chips';
import { Icon } from '../components/Icons';
import type { Balance } from '../game/balance';
import { TYPES_DISPLAY } from '../game/content';
import { UPGRADES, upgradeMaxLevel } from '../game/economy';
import { targetFor } from '../game/engine';
import { PAIRS } from '../game/friends';
import { itemInfo, ItemRarity, offeredItemKeys } from '../game/items';
import { LOCATION_EVENTS } from '../game/locationEvents';
import { LOCATION_MAP } from '../game/locations';
import { MINIGAMES } from '../game/minigames';
import { colors } from '../theme';

const pct = (v: number, digits = 0) => `${(v * 100).toFixed(digits)}%`;
const range = ([a, b]: number[]) => (a === b ? `${a}` : `${a} to ${b}`);
const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`);
/** weights → shares */
const shares = <K extends string>(w: Record<K, number>) => {
  const total = Object.values<number>(w).reduce((a, x) => a + x, 0) || 1;
  return Object.fromEntries(Object.entries<number>(w).map(([k, v]) => [k, v / total])) as Record<K, number>;
};
const counts = (xs: number[]) => {
  const out = new Map<number, number>();
  for (const x of xs) out.set(x, (out.get(x) ?? 0) + 1);
  return [...out.entries()].map(([v, n]) => ({ v, share: n / xs.length }));
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.box}>{children}</View>
    </View>
  );
}
/** One "label · value" line (value can carry chips) */
function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line}>
      <Text style={styles.label}>{label}</Text>
      <View style={{ flex: 1.3 }}>
        <RichText text={value} size={13} />
      </View>
    </View>
  );
}
function Note({ text }: { text: string }) {
  return <RichText text={text} size={12} color={colors.textDim} />;
}
/** A small table: header row + rows of cells (cells can carry chips) */
function Table({ head, rows, flex }: { head: string[]; rows: (string | ReactNode)[][]; flex?: number[] }) {
  const f = (i: number) => ({ flex: flex?.[i] ?? 1 });
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.tr}>
        {head.map((h, i) => (
          <Text key={i} style={[styles.th, f(i)]}>
            {h}
          </Text>
        ))}
      </View>
      {rows.map((r, j) => (
        <View key={j} style={[styles.tr, styles.trBody]}>
          {r.map((c, i) => (
            <View key={i} style={f(i)}>
              {typeof c === 'string' ? <RichText text={c} size={12} /> : c}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export function NumbersScreen({ b, label, onBack }: { b: Balance; /** "Normal · Bed": whose numbers these are */ label: string; onBack: () => void }) {
  const insets = useSafeAreaInsets();

  // ---- feed ----
  const totalWeight = TYPES_DISPLAY.reduce((a, t) => a + b.categories[t.id].weight, 0);
  const feedRows = TYPES_DISPLAY.map((t) => {
    const c = b.categories[t.id];
    return [<TypeChip key={t.id} type={t.id} small iconOnly={false} />, pct(c.weight / totalWeight, 1), range(c.view), t.id === 'ads' ? '—' : range(c.like), `${signed(Math.round((b.sleep.basePerPost + c.sleep) * 10) / 10)}%`];
  });

  // ---- what a post can carry ----
  const share = shares(b.share.weights);
  const like = shares(b.likeBonus.weights);
  const tier = shares(b.giftPacks.tierWeights);
  const mults = counts(b.combo.mults);
  const windows = counts(b.combo.windows);
  const nextMults = counts(b.next.mults);

  // ---- items ----
  const rarities: ItemRarity[] = ['common', 'uncommon', 'rare', 'legend'];
  const keys = offeredItemKeys(b);
  const totalItemW = keys.reduce((a, k) => a + b.items.rarityWeights[itemInfo(k, b).rarity], 0);

  // ---- shop ----
  const offerShare = shares(b.shop.offerKindWeights);
  const packKinds = Object.entries(b.packs.kinds).filter(([, v]) => v.weight > 0) as [string, { price: number; weight: number }][];
  const packKindShare = shares(Object.fromEntries(packKinds.map(([k, v]) => [k, v.weight])) as Record<string, number>);
  const tierShare = shares(Object.fromEntries(Object.entries(b.packs.tiers).map(([k, v]) => [k, v.weightMult])) as Record<string, number>);
  const KIND_NAME: Record<string, string> = { friends: 'Friend Requests', phone: 'Account Pack', feed: 'Feed Pack', items: 'Item Pack', category: 'Boost Pack' };
  const OFFER_NAME: Record<string, string> = { phone: 'Account upgrade', feed: 'Feed tweak', category: 'Post upgrade', friends: 'Friend', items: 'Item' };

  const pe = b.playables;
  const firstPlayable = pe.chances[0] ?? 0;
  const secondPlayable = firstPlayable * (pe.chances[1] ?? 0);

  return (
    <View style={[StyleSheet.absoluteFill, styles.root]} testID="numbers-screen">
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.backBtn} testID="numbers-back">
          <Icon name="back" size={22} color="#fff" shadow={false} />
        </Pressable>
        <View>
          <Text style={styles.title}>The numbers</Text>
          <Text style={styles.sub}>{label} · live from balance.ts</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, gap: 14 }}>
        <Section title="Categories">
          <Table head={['Category', 'Shows up', 'Seen', 'Like', 'Sleepiness']} flex={[1.5, 1, 1, 1, 1]} rows={feedRows} />
          <Note text={`"Shows up": share of the feed before upgrades, reports and feed tweaks. Sleepiness per post = ${b.sleep.basePerPost} base + the category's own. A feed tweak moves a category ±${pct(b.typeBias.stepPct)} per level (max ±${b.typeBias.maxLevel}); a report makes it ×${b.report.factor} tonight (never below ×${b.report.min}).`} />
          <Line label="Pairs" value={PAIRS.map((p) => `${p.name}: [type:${p.types[0]}] [type:${p.types[1]}]`).join(' · ')} />
          <Note text="Linked effects (a post's combo, Next [X] post) only point at the post's own category or its pair partner." />
        </Section>
        <Section title="Post upgrades (Boost pack)">
          <Line label="Per level" value={`every post of the category: [see] +${b.categoryPerk.seenPerLevel} [like] +${b.categoryPerk.likePerLevel} [share] +${b.categoryPerk.sharePerLevel} 🧠 (up to Lvl ${b.categoryPerk.maxLevel})`} />
          <Line label="Going Viral" value={`every good category +1 level (${pct(b.categoryPerk.goingViralWeight / (b.categoryPerk.goingViralWeight + 8))} of Boost cards)`} />
        </Section>

        <Section title="Rare and viral posts">
          <Line label="Rare" value={`+${b.editions.rarePoints} Points on [both] (Foil)`} />
          <Line label="Trending" value={`+${b.editions.trendingMult} Mult on [both] (Holographic)`} />
          <Line label="Viral" value={`[both] [mult:${b.editions.viralXMult}] after everything else (Polychrome)`} />
          <Line label="Where from" value="Only from items that change posts of your feed (Glow Up, Hype It, Go Viral)" />
          <Line label="Better extras" value={`next / item / pack bonuses weigh ×${b.rareBonus.goodMult.rare} (rare) / ×${b.rareBonus.goodMult.viral} (viral); a like extra ${pct(b.rareBonus.likeChance.rare)} / ${pct(b.rareBonus.likeChance.viral)} of the time; a second bonus ${pct(b.rareBonus.double.rare)} / ${pct(b.rareBonus.double.viral)}`} />
        </Section>

        <Section title="Combos (linked effects on a like)">
          <Line label="How often" value={`${pct(b.combo.chance)} of good posts carry one; it starts when you like the post (that like gives ×${b.combo.likeFactor} 🧠)`} />
          <Line label="Points at" value={`its own category ${pct(b.combo.sameTypeChance)} · its pair partner ${pct(1 - b.combo.sameTypeChance)}`} />
          <Line label="Kind" value={`[see] +N 🧠 ${pct(b.combo.addChance)} (N = ${b.combo.adds.join(' / ')}) · [both] Mult ${pct(1 - b.combo.addChance)} (${mults.map((m) => `×${m.v} ${pct(m.share)}`).join(', ')})`} />
          <Line label="For the next" value={windows.map((w) => `${w.v} post${w.v === 1 ? '' : 's'} ${pct(w.share)}`).join(' · ')} />
        </Section>

        <Section title="Share bonus (every good post)">
          <Line label="Dopamine" value={`${pct(share.dopamine)}: base like ×${b.share.dopamineMult} (min ${b.share.dopamineMin})`} />
          <Line label="Sleepiness" value={`${pct(share.sleep)}: −${b.share.sleep}%`} />
          <Line label="Next [X] post" value={`${pct(share.next)}: own category ${pct(b.next.sameTypeChance)} / pair partner ${pct(1 - b.next.sameTypeChance)}; +N 🧠 ${pct(b.next.addChance)} (${b.next.adds.join(' / ')}) or Mult ${nextMults.map((m) => `×${m.v} ${pct(m.share)}`).join(', ')}; plus a little 🧠 now (like ×${b.share.nextBrainsMult}, min ${b.share.nextBrainsMin})`} />
          <Line label="An item" value={`${pct(share.item)}: item odds below`} />
          <Line label="A free pack" value={`${pct(share.pack)}: basic ${pct(tier.basic)} · Trending ${pct(tier.trending)} · Viral ${pct(tier.viral)}`} />
          <Note text="A share needs a friend of the post's category (your mum takes any, but only the 🧠). One share per friend per night." />
        </Section>

        <Section title="Like extras">
          <Line label="How often" value={`${pct(b.likeBonus.chance)} of good posts without a combo (rare / viral: see above)`} />
          <Line label="What" value={`−${b.likeBonus.sleep}% sleepiness ${pct(like.sleep)} · Next [X] post ${pct(like.next)} · an item ${pct(like.item)} · a free pack ${pct(like.pack)}`} />
          <Note text={`A like with a next / item / pack extra gives ×${b.combo.likeFactor} of its 🧠.`} />
        </Section>

        <Section title="Items">
          <Table
            head={['Rarity', 'Items', 'Each', 'Any of them', 'Price']}
            flex={[1.1, 0.7, 1, 1.1, 0.8]}
            rows={rarities.map((r) => {
              const n = keys.filter((k) => itemInfo(k, b).rarity === r).length;
              const w = b.items.rarityWeights[r];
              return [r, `${n}`, pct(w / totalItemW, 1), pct((w * n) / totalItemW, 1), `${b.shop.itemPrice[r]}`];
            })}
          />
          {rarities.map((r) => (
            <Line key={r} label={r} value={keys.filter((k) => itemInfo(k, b).rarity === r).map((k) => itemInfo(k, b).name).join(', ')} />
          ))}
          <Note text="Every source (item offers, Item packs, skip rewards, shares, likes, events) uses these odds. No bag limit." />
        </Section>

        <Section title="Friends and apps">
          <Line label="Odds by rarity" value={`common ${pct(b.friends.rarityWeights.common)} · uncommon ${pct(b.friends.rarityWeights.uncommon)} · rare ${pct(b.friends.rarityWeights.rare)} · legend ${pct(b.friends.rarityWeights.legend)} of friend offers; every friend of a rarity has the same chance`} />
          <Line label="Friend price" value={`${b.shop.friendPrice.common} / ${b.shop.friendPrice.uncommon} / ${b.shop.friendPrice.rare}; removing gives ${b.friends.unfriendValue.common} / ${b.friends.unfriendValue.uncommon} / ${b.friends.unfriendValue.rare} (legends like rares)`} />
          <Line label="Each friend once" value="friends don't level up: a friend you have is never offered again" />
          <Line label="Apps" value={`promoted in the feed: ${pct(b.appAds.chances[0])} of nights one, ${pct(b.appAds.chances[0] * (b.appAds.chances[1] ?? 0))} two (posts ${b.appAds.slotMin}–${b.appAds.slotMax}); rarity odds ${pct(b.apps.rarityWeights.common)} / ${pct(b.apps.rarityWeights.uncommon)} / ${pct(b.apps.rarityWeights.rare)}; up to Lvl ${b.apps.maxLevel}; uninstall ${b.apps.sellValue.common} / ${b.apps.sellValue.uncommon} / ${b.apps.sellValue.rare} × level`} />
        </Section>

        <Section title="Account upgrades">
          <Table
            head={['Upgrade', 'Lvl 1', 'Max', 'Cost']}
            flex={[1.3, 1.6, 0.5, 0.6]}
            rows={UPGRADES.map((u) => [u.name, u.describe(1, b), `${upgradeMaxLevel(u.id, b)}`, `${b.costs[u.id]}`])}
          />
          <Note text={`Costs grow ×${b.costs.growth} per level.`} />
        </Section>

        <Section title="Shop">
          <Line label="Offers" value={`${b.shop.offers} a morning: ${Object.entries(offerShare).filter(([, v]) => v > 0).map(([k, v]) => `${OFFER_NAME[k] ?? k} ${pct(v)}`).join(' · ')}`} />
          <Line label="Packs" value={`${b.shop.packOffers} a morning: ${packKinds.map(([k, v]) => `${KIND_NAME[k] ?? k} ${pct(packKindShare[k])} (${v.price})`).join(' · ')}; +${pct(b.shop.packPriceGrowthPerNight)} per night`} />
          <Line label="Pack sizes" value={Object.entries(b.packs.tiers).map(([k, t]) => `${k === 'basic' ? 'basic' : k[0].toUpperCase() + k.slice(1)} ${pct(tierShare[k])}: ${t.picks} of ${t.size}, ×${t.priceMult} price`).join(' · ')} />
          <Line label="Refresh" value={`${b.shop.rerollBase} 🧠, +${b.shop.rerollStep} each time (unlimited)`} />
        </Section>

        <Section title="The night">
          <Line label="You start with" value={`${b.start.likes} [icon:heart] · ${b.start.reports} [icon:flag] · ${b.start.shares} [icon:share] · ${b.start.saves} [icon:bookmark] · ${b.start.follows} follows · ${b.start.battery}% battery`} />
          <Line label="Each swipe" value={`−${b.battery.perSwipe}% battery`} />
          <Line label="Go to sleep" value={b.night.goSleepBonus.map((g, i) => `${i === 0 ? 0 : b.night.goSleepBonus[i - 1].below}–${Math.min(100, g.below)}%: +${pct(g.pct)}`).join(' · ') + ' of tonight’s 🧠'} />
          <Line label="Between nights" value={`fell asleep +${b.night.recharge}% battery · went to sleep ${b.night.sleepRecharge}% · phone died ${b.night.deadRecharge}% (−${b.night.deadSleepRecover} sleepiness)`} />
          <Line label="Followed accounts" value={`${pct(b.follow.chance)} of that category's posts come from one of them`} />
          <Table
            head={['Night', ...[1, 2, 3, 5, 7, 10, 14, 21].map(String)]}
            rows={[['Target', ...[1, 2, 3, 5, 7, 10, 14, 21].map((d) => `${targetFor(b, d)}`)]]}
          />
        </Section>

        <Section title="Playable ads">
          <Line label="How often" value={`one on ${pct(firstPlayable)} of nights, a second on ${pct(secondPlayable)} (posts ${pe.slotMin}–${pe.slotMax})`} />
          <Line label="Games" value={MINIGAMES.map((g) => g.name).join(', ')} />
          <Line label="Win" value={`pick ${pe.winPicks} of ${pe.winOffers} free offers`} />
        </Section>

        <Section title="Location events">
          <Line label="How often" value={`${pct(b.locationEvents.chance)} of nights, in places with events (not the bed), starting on post ${b.locationEvents.slotMin}–${b.locationEvents.slotMax}${b.locationEvents.bossNightsOnly ? ', boss nights only' : ''}`} />
          {LOCATION_EVENTS.map((e) => {
            const t = b.locationEvents.events[e.id];
            return t ? <Line key={e.id} label={`${LOCATION_MAP[e.location]?.name ?? e.location} · ${e.name}`} value={`${t.seconds} s${t.taps > 1 ? `, ${t.taps} taps` : ''}`} /> : null;
          })}
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 10 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontSize: 26, fontWeight: '900' },
  sub: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  section: { gap: 6 },
  sectionTitle: { color: colors.textDim, fontSize: 12, fontWeight: '900', letterSpacing: 1.5, textTransform: 'uppercase' },
  box: { backgroundColor: colors.surface2 ?? 'rgba(255,255,255,0.06)', borderRadius: 16, padding: 12, gap: 8 },
  line: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  label: { flex: 0.8, color: '#fff', fontSize: 13, fontWeight: '800' },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trBody: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)', paddingTop: 4 },
  th: { color: colors.textDim, fontSize: 11, fontWeight: '900' },
});
