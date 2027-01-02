/**
 * The Collection: every friend, object, offer (pack), voucher, kind of hand, pair's ability, boss, post layer (rarity, filter,
 * hashtag) and bad post in the game, as one flat list of entries the Collection screen can group, filter and sort.
 *
 * Every entry gets, worked out from its own data (so new content files itself):
 *   group   what kind it is (account / category upgrade, minor / major boss)
 *   types   the categories it mentions ([type:x] in its text)
 *   values  which value it touches: Seen and/or Like
 */
import { abilityOf } from './abilities';
import { ACHIEVEMENTS, hasAchievement } from './achievements';
import { BASE, Balance } from './balance';
import { BOSSES } from './bosses';
import { CHARACTER_MAP, PLAYABLE } from './characters';
import { FRIENDS, friendHandle, friendText } from './friends';
import { TYPE_MAP, TYPES } from './content';
import { BAD_KINDS, BAD_POSTS, FILTER_IDS, FILTERS, SEAL_IDS, SEALS, SUITS } from './deck';
import { stepName, STEPS, UPGRADES } from './economy';
import { HAND_IDS, HAND_NAMES, HAND_TEXTS } from './hands';
import { OBJECT_PACK_KINDS, objectTexts, PACK_SIZES, packSize, packText } from './objectPack';
import { objectLabel, OBJECTS } from './objects';
import { ObjectPackKind, TypeId } from './types';
import { capital, tr } from '../i18n';

export type CollectionTab = 'friends' | 'objects' | 'packs' | 'upgrades' | 'hands' | 'abilities' | 'achievements' | 'bosses' | 'layers';
export type ValueTag = 'see' | 'like';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'legend';

export interface CollectionEntry {
  /** unique within the tab */
  id: string;
  tab: CollectionTab;
  name: string;
  /** token text (RichText) */
  description: string;
  /** the description in parts, each with where it applies (an object: in the feed, in the shop) */
  lines?: { label?: string; text: string }[];
  rarity?: Rarity;
  group: string;
  types: TypeId[];
  values: ValueTag[];
  /** an achievement: is it yours? */
  got?: boolean;
  /** what to draw: an upgrade's or a boss's picture (its id), a category, a friend's / an object's picture (its alias), a kind of pack or hand, or a character (`pair`: and the other one of their pair) */
  look: { kind: 'type' | 'upgrade' | 'boss' | 'friend' | 'object' | 'layer' | 'pack' | 'hand' | 'character' | 'pair'; id: string };
}

export interface GroupDef {
  id: string;
  label: string;
}

/** Groups per tab, in display order */
export const GROUPS: Record<CollectionTab, GroupDef[]> = {
  friends: [
    { id: 'type', label: tr('Category friends') },
    { id: 'filter', label: tr('Filter friends') },
    { id: 'rarity', label: tr('Rarity friends') },
    { id: 'seal', label: tr('Hashtag friends') },
    { id: 'hand', label: tr('Hit friends') },
    { id: 'night', label: tr('Count friends') },
    { id: 'post', label: tr('Post friends') },
    { id: 'rule', label: tr('Rule friends') },
    { id: 'favour', label: tr('Favor friends') },
  ],
  objects: [
    { id: 'rarity', label: tr('Rarities') },
    { id: 'seal', label: tr('Hashtags') },
    { id: 'filter', label: tr('Filters') },
    { id: 'type', label: tr('Categories') },
    { id: 'feed', label: tr('Your feed') },
    { id: 'hands', label: tr('Algorithm') },
    { id: 'dark', label: tr('Dark web') },
  ],
  packs: [{ id: 'pack', label: tr('Offers') }],
  hands: [{ id: 'hand', label: tr('Hits') }],
  abilities: SUITS.map((t) => ({ id: t, label: TYPE_MAP[t].label })),
  achievements: SUITS.map((t) => ({ id: t, label: TYPE_MAP[t].label })),
  upgrades: [
    { id: 'account', label: tr('Subscriptions') },
    { id: 'category', label: tr('Category upgrades') },
  ],
  bosses: [
    { id: 'minor', label: tr('Minor bosses') },
    { id: 'major', label: tr('Major bosses') },
    { id: 'final', label: tr('Final bosses') },
  ],
  layers: [
    { id: 'rarity', label: tr('Rarities') },
    { id: 'filter', label: tr('Filters') },
    { id: 'seal', label: tr('Hashtags') },
    { id: 'bad', label: tr('Bad posts') },
  ],
};

/** What each offer (a pack: the player never reads that word here) is called, as the shop's drawing of it says */
const OFFER_NAMES: Record<ObjectPackKind, string> = { objects: tr('Objects'), hands: tr('Algorithm'), dark: tr('Dark web'), friends: tr('Friends'), posts: tr('Posts') };

const typesIn = (text: string): TypeId[] => [...new Set([...text.matchAll(/\[type:(\w+)\]/g)].map((m) => m[1] as TypeId))].filter((t) => t in TYPE_MAP);

/** Which value(s) a text talks about: [see] [like] [both] */
function valuesIn(text: string): ValueTag[] {
  const out = new Set<ValueTag>();
  if (/\[see\]|\[both\]/.test(text)) out.add('see');
  if (/\[like\]|\[both\]/.test(text)) out.add('like');
  return [...out];
}

/** Everything in the game right now: what's off (feature flags) or retired with the deck redesign isn't listed */
export function collectionEntries(b: Balance = BASE, wins: Record<string, number> = {}): CollectionEntry[] {
  const out: CollectionEntry[] = [];
  for (const f of FRIENDS) {
    const description = friendText(f);
    out.push({ id: f.id, tab: 'friends', name: friendHandle(f), description, rarity: f.rarity, group: f.target.kind, types: f.target.kind === 'type' ? [f.target.id] : [], values: valuesIn(description), look: { kind: 'friend', id: f.id } });
  }
  for (const o of OBJECTS) {
    const lines = objectTexts(o, b, tr('In the shop'));
    const description = lines.map((l) => (l.label ? `${l.label}: ${l.text}` : l.text)).join('. ');
    const k = o.gives.kind;
    const group = o.only ?? (k === 'rarity' || k === 'seal' || k === 'filter' || k === 'type' ? k : 'feed');
    out.push({ id: o.id, tab: 'objects', name: objectLabel(o), description, lines, rarity: o.tier, group, types: o.gives.kind === 'type' ? [o.gives.id] : [], values: valuesIn(description), look: { kind: 'object', id: o.id } });
  }
  const sizes = PACK_SIZES.map((s) => tr`${packSize(s, b).picks} of ${packSize(s, b).objects}`);
  for (const k of OBJECT_PACK_KINDS.filter((x) => b.objects.packs.kinds[x] > 0)) {
    out.push({ id: `pack:${k}`, tab: 'packs', name: OFFER_NAMES[k], description: packText(k, tr`${sizes.slice(0, -1).join(', ')} or ${sizes[sizes.length - 1]}`), group: 'pack', types: [], values: [], look: { kind: 'pack', id: k } });
  }
  for (const id of HAND_IDS) {
    const l = b.hand.perLevel[id];
    const description = tr`${HAND_TEXTS[id]}. Starts at ${b.hand.dopamine[id]} Dopamine × ${b.hand.rush[id]} Rush, each level adds +${l.dopamine} Dopamine and +${l.rush} Rush`;
    out.push({ id: `hand:${id}`, tab: 'hands', name: HAND_NAMES[id], description, group: 'hand', types: [], values: [], look: { kind: 'hand', id } });
  }
  // the girl and the boy of a pair share theirs
  for (const c of PLAYABLE.filter((x) => x.who === 'girl')) {
    const ability = abilityOf(c.id)!;
    out.push({ id: `ability:${c.id}`, tab: 'abilities', name: ability.name, description: `${tr`${c.name} & ${CHARACTER_MAP[c.pair].name}`}: ${ability.text}`, group: c.category, types: [], values: [], look: { kind: 'pair', id: c.id } });
  }
  for (const a of ACHIEVEMENTS) {
    out.push({ id: a.id, tab: 'achievements', name: a.name, description: tr`Win a run as ${a.character.name}`, group: a.character.category, types: [], values: [], got: hasAchievement(a, wins), look: { kind: 'character', id: a.character.id } });
  }
  for (const u of UPGRADES)
    for (let step = 1; step <= STEPS; step++) {
      const description = u.describe(b, step);
      out.push({ id: step > 1 ? `${u.id}.plus` : u.id, tab: 'upgrades', name: stepName(u.id, step), description, group: 'account', types: [], values: valuesIn(description), look: { kind: 'upgrade', id: u.id } });
    }
  // category upgrades are off for now (no offers): not listed
  for (const t of b.shop.offerKindWeights.category > 0 ? TYPES.filter((x) => SUITS.includes(x.id)) : []) {
    out.push({ id: `${t.id}:see`, tab: 'upgrades', name: tr`${t.label} Seen`, description: tr`[see] [type:${t.id}] [+${b.categoryPerk.seenPerLevel}] per level (max ${b.categoryPerk.maxLevel})`, group: 'category', types: [t.id], values: ['see'], look: { kind: 'type', id: t.id } });
    out.push({ id: `${t.id}:like`, tab: 'upgrades', name: tr`${t.label} Like`, description: tr`[like] [type:${t.id}] [+${b.categoryPerk.likePerLevel}] Mult per level (max ${b.categoryPerk.maxLevel})`, group: 'category', types: [t.id], values: ['like'], look: { kind: 'type', id: t.id } });
  }
  // the layers a post can have (its look: `<layer>:<id>`), in the game's order
  const e = b.editions;
  const rarities: [string, string, string][] = [
    ['rare', tr('Hyped'), tr`On a post: +${e.hypedChips} Dopamine in its hit. On a friend: +${b.friends.buzz.hyped} Dopamine every hit`],
    ['trending', tr('Trending'), tr`On a post: +${e.trendingMult} Rush in its hit. On a friend: +${b.friends.buzz.trending} Rush every hit`],
    ['viral', tr('Viral'), tr`On a post: ×${e.viralXMult} Rush in its hit. On a friend: ×${b.friends.buzz.viral} Rush every hit`],
  ];
  for (const [id, name, description] of rarities) out.push({ id: `rarity:${id}`, tab: 'layers', name, description, group: 'rarity', types: [], values: valuesIn(description), look: { kind: 'layer', id: `rarity:${id}` } });
  for (const id of FILTER_IDS) {
    const description = capital(FILTERS[id].text(b));
    out.push({ id: `filter:${id}`, tab: 'layers', name: FILTERS[id].name, description, group: 'filter', types: [], values: valuesIn(description), look: { kind: 'layer', id: `filter:${id}` } });
  }
  for (const id of SEAL_IDS) {
    const description = capital(SEALS[id].text(b));
    out.push({ id: `seal:${id}`, tab: 'layers', name: `#${id}`, description, group: 'seal', types: [], values: valuesIn(description), look: { kind: 'layer', id: `seal:${id}` } });
  }
  for (const k of BAD_KINDS) {
    out.push({ id: `bad:${k}`, tab: 'layers', name: BAD_POSTS[k].name, description: capital(BAD_POSTS[k].text(b)), group: 'bad', types: [], values: [], look: { kind: 'character', id: BAD_POSTS[k].who } });
  }
  for (const bo of BOSSES) {
    out.push({ id: bo.id, tab: 'bosses', name: bo.name, description: bo.description, group: bo.tier, types: typesIn(bo.description), values: valuesIn(bo.description), look: { kind: 'boss', id: bo.id } });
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
export const RARITY_LABEL: Record<string, string> = { legend: tr('Legend'), rare: tr('Rare'), uncommon: tr('Uncommon'), common: tr('Common') };

/** Do this tab's entries have a rarity to sort by? */
export const hasRarity = (all: CollectionEntry[], tab: CollectionTab) => all.some((e) => e.tab === tab && e.rarity);

/** Filter, then split into sections (by group, by rarity, or one A–Z list), titled if there's more than one group. What has no rarity keeps the game's order. */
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
  const groups = new Set(all.filter((e) => e.tab === f.tab).map((e) => e.group));
  return GROUPS[f.tab]
    .map((g) => ({ title: groups.size > 1 ? g.label : null, key: g.id, entries: list.filter((e) => e.group === g.id).sort((a, b) => (a.rarity && b.rarity ? RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity] || byName(a, b) : 0)) }))
    .filter((s) => s.entries.length);
}

/** How many entries each group has in a tab (for the filter chips) */
export const groupCounts = (all: CollectionEntry[], tab: CollectionTab) =>
  Object.fromEntries(GROUPS[tab].map((g) => [g.id, all.filter((e) => e.tab === tab && e.group === g.id).length])) as Record<string, number>;
