/**
 * The Collection: every friend, app, item, upgrade and boss in the game, as one flat list of entries
 * the Collection screen can group, filter and sort.
 *
 * Every entry gets, worked out from its own data (so new content files itself):
 *   group   what kind of effect it is (🧠 boosts, sleepiness, battery, charges, items & shares…)
 *   types   the categories it mentions ([type:x] in its text, and a friend's share category)
 *   values  which value it touches: Seen, Like and/or Share
 */
import { APPS, APPS_ENABLED, AppHooks } from './apps';
import { BASE, Balance } from './balance';
import { BOSSES, bossInGame } from './bosses';
import { TYPE_MAP, TYPES } from './content';
import { offeredUpgrades, levelLabel, upgradeMaxLevel } from './economy';
import { FRIENDS } from './friends';
import { GOOD_TYPES, ITEM_FAMILIES, itemInfo, offeredItemKeys } from './items';
import { TypeId } from './types';

export type CollectionTab = 'friends' | 'apps' | 'items' | 'upgrades' | 'bosses';
export type ValueTag = 'see' | 'like' | 'share';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'legend';

export interface CollectionEntry {
  /** unique within the tab */
  id: string;
  tab: CollectionTab;
  name: string;
  /** token text (RichText) */
  description: string;
  rarity?: Rarity;
  group: string;
  types: TypeId[];
  values: ValueTag[];
  /** what to draw: a friend avatar, an app icon, the item icon, an upgrade / boss emoji (drawn as icons) */
  look: { kind: 'friend' | 'app' | 'item' | 'emoji' | 'type' | 'upgrade'; id: string };
}

export interface GroupDef {
  id: string;
  label: string;
}

/** Groups per tab, in display order */
export const GROUPS: Record<CollectionTab, GroupDef[]> = {
  friends: EFFECT_GROUPS(),
  apps: EFFECT_GROUPS(),
  items: ITEM_FAMILIES.map((f) => ({ id: f.id, label: f.label })),
  upgrades: [
    { id: 'account', label: 'Account' },
    { id: 'category', label: 'Category upgrades' },
  ],
  bosses: [
    { id: 'minor', label: 'Saturday bosses' },
    { id: 'major', label: 'Sunday bosses' },
  ],
};

function EFFECT_GROUPS(): GroupDef[] {
  return [
    { id: 'dopamine', label: 'Dopamine boosts' },
    { id: 'gifts', label: 'Items & shares' },
    { id: 'combos', label: 'Combos' },
    { id: 'charges', label: 'Charges & shop' },
    { id: 'sleep', label: 'Sleepiness' },
    { id: 'battery', label: 'Battery' },
    { id: 'feed', label: 'Feed' },
    { id: 'reveal', label: 'Reveal' },
    { id: 'special', label: 'Special' },
  ];
}

const typesIn = (text: string): TypeId[] => [...new Set([...text.matchAll(/\[type:(\w+)\]/g)].map((m) => m[1] as TypeId))].filter((t) => t in TYPE_MAP);

/** Which value(s) a text talks about: [see] [like] [both] (and shares, from what it reacts to) */
function valuesIn(text: string, hooks?: AppHooks): ValueTag[] {
  const out = new Set<ValueTag>();
  if (/\[see\]|\[both\]/.test(text)) out.add('see');
  if (/\[like\]|\[both\]/.test(text)) out.add('like');
  if (/share/i.test(text) || hooks?.on?.share) out.add('share');
  // a hook that changes Seen / Like values but whose text doesn't say which (e.g. "Mult combos +1")
  if (hooks?.seen && !out.has('see')) out.add('see');
  if (hooks?.like && !out.has('like')) out.add('like');
  return [...out];
}

/** What kind of effect a friend / app has, from its hooks */
function effectGroup(h: AppHooks, text: string, special?: boolean): string {
  if (special) return 'special';
  if (h.on?.item || h.likeBonusChance || /item/i.test(text)) return 'gifts';
  if (h.comboBonus || h.seenComboChance) return 'combos';
  if (h.sleepMult || h.sleepFlat) return 'sleep';
  if (h.batteryMult) return 'battery';
  if (h.extraLikes || h.extraShares || h.extraReports || h.freeRefreshes) return 'charges';
  if (h.typeWeight) return 'feed';
  if (h.foresee) return 'reveal';
  return 'dopamine';
}

/** Everything in the game right now: what's off (feature flags) or retired with the deck redesign isn't listed */
export function collectionEntries(b: Balance = BASE): CollectionEntry[] {
  const out: CollectionEntry[] = [];
  for (const f of FRIENDS) {
    const { description, hooks } = f.at();
    out.push({
      id: f.id,
      tab: 'friends',
      name: f.title,
      description,
      rarity: f.rarity,
      group: f.starter || f.anyCategory ? 'special' : effectGroup(hooks, description),
      // the categories its effect names, plus who it takes shares from
      types: f.anyCategory ? typesIn(description) : [...new Set([...f.types, ...typesIn(description)])],
      values: valuesIn(description, hooks),
      look: { kind: 'friend', id: f.id },
    });
  }
  for (const a of APPS_ENABLED ? APPS : []) {
    out.push({
      id: a.id,
      tab: 'apps',
      name: a.name,
      description: a.description,
      rarity: a.rarity,
      group: effectGroup(a.hooks, a.description, a.mirror),
      types: typesIn(a.description),
      values: valuesIn(a.description, a.hooks),
      look: { kind: 'app', id: a.id },
    });
  }
  for (const key of offeredItemKeys(b)) {
    const it = itemInfo(key, b);
    out.push({
      id: key,
      tab: 'items',
      name: it.name,
      description: it.description,
      rarity: it.rarity,
      group: it.family,
      types: [...new Set([...(key.includes(':') ? [key.split(':')[1] as TypeId] : []), ...typesIn(it.description)])],
      values: valuesIn(it.description),
      look: { kind: 'item', id: key },
    });
  }
  for (const u of offeredUpgrades(b)) {
    const description = u.describe(1, b);
    out.push({ id: u.id, tab: 'upgrades', name: `${u.name} · ${levelLabel(1, upgradeMaxLevel(u.id, b))}`, description, group: 'account', types: [], values: valuesIn(description), look: { kind: 'upgrade', id: u.emoji } });
  }
  // category upgrades are off for now (no offers, skip rewards or Level Up items): not listed
  for (const t of b.shop.offerKindWeights.category > 0 ? TYPES.filter((x) => GOOD_TYPES.includes(x.id)) : []) {
    out.push({ id: `${t.id}:see`, tab: 'upgrades', name: `${t.label} Seen`, description: `[see] [type:${t.id}] [+${b.categoryPerk.seenPerLevel}] per level (max ${b.categoryPerk.maxLevel})`, group: 'category', types: [t.id], values: ['see'], look: { kind: 'type', id: t.id } });
    out.push({ id: `${t.id}:like`, tab: 'upgrades', name: `${t.label} Like`, description: `[like] [type:${t.id}] [+${b.categoryPerk.likePerLevel}] per level (max ${b.categoryPerk.maxLevel})`, group: 'category', types: [t.id], values: ['like'], look: { kind: 'type', id: t.id } });
  }
  for (const bo of BOSSES.filter((x) => bossInGame(x.id, b))) {
    out.push({ id: bo.id, tab: 'bosses', name: bo.name, description: bo.description, group: bo.tier, types: typesIn(bo.description), values: valuesIn(bo.description), look: { kind: 'emoji', id: bo.icon } });
  }
  return out;
}

export type SortBy = 'group' | 'rarity' | 'name';
export interface CollectionFilter {
  tab: CollectionTab;
  /** null = every group */
  group: string | null;
  /** entries that mention any of these categories (empty = all) */
  types: TypeId[];
  /** entries that touch any of these values (empty = all) */
  values: ValueTag[];
  sort: SortBy;
}

const RARITY_ORDER: Record<string, number> = { legend: 0, rare: 1, uncommon: 2, common: 3 };
export const RARITY_LABEL: Record<string, string> = { legend: 'Legend', rare: 'Rare', uncommon: 'Uncommon', common: 'Common' };

/** Filter, then split into titled sections (by group, by rarity, or one A–Z list). */
export function viewCollection(all: CollectionEntry[], f: CollectionFilter): { title: string | null; key: string; entries: CollectionEntry[] }[] {
  const list = all.filter(
    (e) =>
      e.tab === f.tab &&
      (f.group === null || e.group === f.group) &&
      (!f.types.length || e.types.some((t) => f.types.includes(t))) &&
      (!f.values.length || e.values.some((v) => f.values.includes(v))),
  );
  const byName = (a: CollectionEntry, b: CollectionEntry) => a.name.localeCompare(b.name);
  if (f.sort === 'name') return list.length ? [{ title: null, key: 'all', entries: list.sort(byName) }] : [];
  if (f.sort === 'rarity') {
    const ranks = [...new Set(list.map((e) => e.rarity ?? 'common'))].sort((a, b) => RARITY_ORDER[a] - RARITY_ORDER[b]);
    return ranks.map((r) => ({ title: RARITY_LABEL[r], key: r, entries: list.filter((e) => (e.rarity ?? 'common') === r).sort(byName) }));
  }
  return GROUPS[f.tab]
    .map((g) => ({ title: g.label, key: g.id, entries: list.filter((e) => e.group === g.id).sort((a, b) => (RARITY_ORDER[a.rarity ?? 'common'] - RARITY_ORDER[b.rarity ?? 'common']) || byName(a, b)) }))
    .filter((s) => s.entries.length);
}

/** How many entries each group has in a tab (for the filter chips) */
export const groupCounts = (all: CollectionEntry[], tab: CollectionTab) =>
  Object.fromEntries(GROUPS[tab].map((g) => [g.id, all.filter((e) => e.tab === tab && e.group === g.id).length])) as Record<string, number>;
