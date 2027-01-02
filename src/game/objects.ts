/**
 * Objects: Balatro's Tarot cards. You hold a few (balance `objects.slots`), each one use. At night, tap one: the
 * post on screen gets what it gives, a rarity (Hyped, Trending, Viral), a hashtag (seal), a filter or a new
 * category, and it is scored again with it (engine.ts `applyObject`). Like a Tarot, the change stays on that post's
 * deck card: every time the post comes back it has it.
 *
 * There is one object per rarity, hashtag, filter and category (suit) the game has. A category object turns the
 * post into a post of that category (a new girl's picture of it: postArt.ts restickDeck), so the Seen hand it's in
 * is worked out again: 🐾🐾 then 🍜, with 🍜 turned into 🐾, makes a Triple.
 *
 * Names: like friends, each object has an internal alias that says what it does (`make.viral`: the post becomes
 * Viral). The alias is its id; the UI shows its product name (names.ts).
 *
 * `make.delete` takes the post out of your feed (its deck card): at once, and at night the next post comes without using a skip.
 *
 * Not every object gives a post something: some work on your run (a level for a kind of hand, clout, a friend: `run`),
 * some on a whole pack (`pack`). objectUse.ts is what they do. `only`: found in that kind of pack, never in the shop's row
 * or from a #duet:
 *   hands   (Balatro's Planets) a kind of hand gains a level for the rest of the run
 *   dark    (Balatro's Spectrals) strong, most with a price
 *
 * Art: product pictures, by alias: components/ItemPic.tsx.
 */
import { Balance, BASE, discounted } from './balance';
import { SEALS } from './deck';
import { FriendDef, withRule } from './friends';
import { HAND_IDS, HAND_ALIAS, HAND_NAMES, HandId } from './hands';
import { OBJECT_NAMES } from './names';
import { rngFor, weightedPick } from './rng';
import { DeckCard, FilterId, NightState, Post, Rarity, SaveData, SealId, TypeId } from './types';
import { tr } from '../i18n';

/** A category a post can be turned into (not ads) */
export type SuitId = Exclude<TypeId, 'ads'>;

/** How rare an object is in the shop (its price and its border colour) */
export type ObjectTier = 'common' | 'uncommon' | 'rare';

/** What it gives the post */
export type ObjectGives =
  | { kind: 'rarity'; id: Exclude<Rarity, 'common'> }
  | { kind: 'seal'; id: SealId }
  | { kind: 'filter'; id: FilterId }
  | { kind: 'type'; id: SuitId }
  /** the post leaves your feed (at night: after tonight, so tonight's order stays as it is) */
  | { kind: 'delete' }
  /** the post gives more dopamine for the rest of the run (balance objects.bonus) */
  | { kind: 'bonus' }
  /** copies of the post join your feed (at night: they come next too) */
  | { kind: 'copy'; id: 1 | 2 }
  /** a random rarity, filter or hashtag (one it hasn't got: resolveGives) */
  | { kind: 'layer'; id: 'random' }
  /** a level for a kind of hand (two: 2 random kinds · all: every kind · most: the one you've made most this run) */
  | { kind: 'level'; id: HandId | 'two' | 'all' | 'most' }
  /** clout: doubles yours · objects: 2 random ones · friend / rare / legend: a random friend of that kind ·
   *  last: the last object you used, again · sell: what your friends sell for · slot: a friend slot, for skips · up: your last friend
   *  becomes a random one a rarity higher */
  | { kind: 'run'; id: 'clout' | 'objects' | 'friend' | 'rare' | 'legend' | 'last' | 'sell' | 'slot' | 'up' }
  /** on the pack's posts: purge: random ones leave, for clout · mix: all become one category · swap: one leaves, new ones with a layer join */
  | { kind: 'pack'; id: 'purge' | 'mix' | 'swap' };

/** The kind of pack an object is only found in */
export type PackOnly = 'hands' | 'dark';

export interface ObjectDef {
  /** the alias: what it does (`make.viral`) */
  id: string;
  /** its product name (names.ts) */
  name?: string;
  /** shown only if it has no picture (ItemPic) */
  emoji: string;
  tier: ObjectTier;
  gives: ObjectGives;
  /** how likely it is next to others of its tier (default 1) */
  odds?: number;
  only?: PackOnly;
}
/** What a post can get (it stays on it) */
export type PostGives = Extract<ObjectGives, { kind: 'rarity' | 'seal' | 'filter' | 'type' }>;
export const isPostGives = (g: ObjectGives): g is PostGives => g.kind === 'rarity' || g.kind === 'seal' || g.kind === 'filter' || g.kind === 'type';
/** Does it work without a post? */
export const needsNoPost = (g: ObjectGives) => g.kind === 'level' || g.kind === 'run' || g.kind === 'pack';

// ——— the roster ———

/** The words aliases use (the player's words: Hyped, not the 'rare' id) */
const ALIAS_WORD: Record<string, string> = { rare: 'hyped' };

const object = (emoji: string, tier: ObjectTier, gives: PostGives | { kind: 'delete' }): ObjectDef => {
  const word = gives.kind === 'delete' ? 'delete' : ALIAS_WORD[gives.id] ?? gives.id;
  return { id: `make.${word}`, emoji, tier, gives };
};
const other = (id: string, emoji: string, tier: ObjectTier, gives: ObjectGives, only?: PackOnly): ObjectDef => ({ id, emoji, tier, gives, ...(only ? { only } : {}) });
const HAND_EMOJI: Record<HandId, string> = { none: '🫥', twoPair: '👟', triple: '🎲', full: '🏠', four: '🍀', five: '🖐️' };

const ROSTER: ObjectDef[] = [
  // rarities (editions)
  object('📣', 'common', { kind: 'rarity', id: 'rare' }),
  object('📊', 'uncommon', { kind: 'rarity', id: 'trending' }),
  object('💥', 'rare', { kind: 'rarity', id: 'viral' }),
  // hashtags (seals)
  object('📼', 'rare', { kind: 'seal', id: 'relatable' }),
  object('🏷️', 'uncommon', { kind: 'seal', id: 'motivation' }),
  object('🎧', 'uncommon', { kind: 'seal', id: 'duet' }),
  // filters
  object('📷', 'uncommon', { kind: 'filter', id: 'bw' }),
  object('🪩', 'common', { kind: 'filter', id: 'sparkle' }),
  object('🔆', 'uncommon', { kind: 'filter', id: 'goldhour' }),
  object('🖊️', 'common', { kind: 'filter', id: 'doodles' }),
  object('🔌', 'common', { kind: 'filter', id: 'glitch' }),
  object('📸', 'uncommon', { kind: 'filter', id: 'instant' }),
  // categories (Balatro's suit Tarots)
  object('🦴', 'common', { kind: 'type', id: 'pets' }),
  object('🏋️', 'common', { kind: 'type', id: 'fitness' }),
  object('🍳', 'common', { kind: 'type', id: 'food' }),
  object('🧳', 'common', { kind: 'type', id: 'travel' }),
  // removal (Balatro's Hanged Man)
  object('🗑️', 'uncommon', { kind: 'delete' }),
  // more for a post
  other('glow.up', '💄', 'common', { kind: 'bonus' }),
  other('copy.1', '🖨️', 'uncommon', { kind: 'copy', id: 1 }),
  other('layer.random', '🎰', 'common', { kind: 'layer', id: 'random' }),
  // for your run
  other('copy.last', '⏪', 'common', { kind: 'run', id: 'last' }),
  other('cash.friends', '🤑', 'uncommon', { kind: 'run', id: 'sell' }),
  other('level.two', '📈', 'uncommon', { kind: 'level', id: 'two' }),
  other('double.clout', '💳', 'uncommon', { kind: 'run', id: 'clout' }),
  other('find.objects', '🎁', 'common', { kind: 'run', id: 'objects' }),
  other('find.friend', '💌', 'uncommon', { kind: 'run', id: 'friend' }),
  // hands packs: one per kind of hand
  ...HAND_IDS.map((id) => other(`level.${HAND_ALIAS[id]}`, HAND_EMOJI[id], 'common', { kind: 'level', id }, 'hands')),
  other('level.most', '🔭', 'uncommon', { kind: 'level', id: 'most' }, 'hands'),
  // dark packs
  other('copy.2', '👥', 'common', { kind: 'copy', id: 2 }, 'dark'),
  other('purge.4', '🧨', 'common', { kind: 'pack', id: 'purge' }, 'dark'),
  other('mix.one', '🫠', 'common', { kind: 'pack', id: 'mix' }, 'dark'),
  other('swap.3', '🃏', 'common', { kind: 'pack', id: 'swap' }, 'dark'),
  other('find.rare', '🕶️', 'common', { kind: 'run', id: 'rare' }, 'dark'),
  other('slot.friend', '🪑', 'common', { kind: 'run', id: 'slot' }, 'dark'),
  other('up.friend', '🦋', 'common', { kind: 'run', id: 'up' }, 'dark'),
  // (the jackpots)
  { ...other('level.all', '🌌', 'rare', { kind: 'level', id: 'all' }, 'dark'), odds: 0.15 },
  { ...other('find.legend', '🔮', 'rare', { kind: 'run', id: 'legend' }, 'dark'), odds: 0.15 },
];
/** Every object in the game, in collection order: one per rarity, hashtag, filter and category */
export const OBJECTS: ObjectDef[] = ROSTER.map((o) => ({ ...o, name: OBJECT_NAMES[o.id] }));
/** The objects the shop's row, a #duet and a plain object pack can give */
export const LOOSE_OBJECTS: ObjectDef[] = OBJECTS.filter((o) => !o.only);

/** How often it turns up when objects are drawn */
export const objectOdds = (o: ObjectDef, b: Balance) => b.objects.weight[o.tier] * (o.odds ?? 1);

export const OBJECT_MAP: Record<string, ObjectDef> = Object.fromEntries(OBJECTS.map((o) => [o.id, o]));

/** What the UI calls it: its name */
export const objectLabel = (o: ObjectDef) => o.name ?? o.id;

/** What it gives, in token text: "[post:viral]", "[tag:duet]", "[filter:bw]" */
export function givesText(g: ObjectGives): string {
  switch (g.kind) {
    case 'rarity':
      return `[post:${g.id}]`;
    case 'seal':
      return `[tag:${g.id}]`;
    case 'filter':
      return `[filter:${g.id}]`;
    case 'type':
      return `[type:${g.id}]`;
    case 'delete':
      return tr('🗑️ Deleted');
    case 'layer':
      return tr('a random rarity, filter or hashtag');
    case 'bonus':
      return tr('more Dopamine');
    case 'copy':
      return g.id === 1 ? tr('a copy') : tr`${g.id} copies`;
    default:
      return '';
  }
}

/** What an object that works on your run or a whole pack does (null: it works on posts) */
export function runText(g: ObjectGives, b: Balance): string | null {
  const o = b.objects;
  if (g.kind === 'level') {
    if (g.id === 'two') return tr('2 random kinds of hit gain a level');
    if (g.id === 'most') return tr("The kind of hit you've made most this run (not Plain hit) gains a level");
    if (g.id === 'all') return tr('Every kind of hit gains a level');
    const l = b.hand.perLevel[g.id];
    return tr`${HAND_NAMES[g.id]} gains a level: it gives +${l.dopamine} Dopamine and +${l.rush} Rush more`;
  }
  if (g.kind === 'run') {
    // (what's in brackets also says what it's at now: currently.ts withObjectNow)
    if (g.id === 'clout') return tr`Your 👑 clout is doubled (you get ${o.doubleMax} at most)`;
    if (g.id === 'last') return tr('You get a copy of the last object you used');
    if (g.id === 'sell') return tr`You get as much 👑 clout as all your friends sell for (${o.sellMax} at most), and you keep them`;
    if (g.id === 'slot') return tr`You can follow 1 more friend, but you have ${o.slotSkips} fewer [skip:Skips] on every target. Once a run`;
    if (g.id === 'up') return tr('Your last friend leaves, and a random friend a rarity higher takes their place');
    if (g.id === 'objects') return tr('You get 2 random objects, if you have room');
    if (g.id === 'friend') return tr('You get a random friend, if you have room');
    if (g.id === 'rare') return tr('You get a random Rare friend, if you have room, but your 👑 clout goes to 0');
    return tr('You get a random Legend friend, if you have room');
  }
  if (g.kind !== 'pack') return null;
  if (g.id === 'purge') return tr`${o.purge.posts} random posts here leave your feed, and you get +${o.purge.clout} 👑 clout`;
  if (g.id === 'mix') return tr('All the good posts here become the same random category');
  return tr`1 random post here leaves your feed, and ${o.swapPosts} new ones join it, each with a random rarity, filter or hashtag`;
}

/** "The post on screen and the next good one": `n` posts in all, 2 or more */
const onScreen = (n: number) => (n > 2 ? tr`The post on screen and the next ${n - 1} good ones` : tr('The post on screen and the next good one'));
/** The same, for a filter or a category: a post that has it already is passed over */
const onScreenWithout = (n: number) => (n > 2 ? tr`The post on screen and the next ${n - 1} good ones without it` : tr('The post on screen and the next good one without it'));
const onScreenOther = (n: number) => (n > 2 ? tr`The post on screen and the next ${n - 1} good ones of another category` : tr('The post on screen and the next good one of another category'));
/** A category also gives more dopamine, if balance objects.typeBonus says so */
export const typeBonusText = (b: Balance) => (b.objects.typeBonus ? tr`, with +${b.objects.typeBonus} Dopamine more` : '');

/** What it does at night, in token text: "The post on screen becomes [post:viral] for the rest of the run" (in a pack, and both: objectPack.ts packObjectText, objectTexts) */
export function objectText(o: ObjectDef, b: Balance = BASE): string {
  const g = o.gives;
  const max = b.objects.maxPosts;
  switch (g.kind) {
    case 'rarity':
      return tr`The post on screen becomes [post:${g.id}]`;
    case 'seal':
      return tr`The post on screen gets [tag:${g.id}]`;
    case 'filter':
      // (Gold Hour can wear off)
      if (g.id === 'goldhour') return max.filter > 1 ? tr`${onScreenWithout(max.filter)} get [filter:goldhour]` : tr('The post on screen gets [filter:goldhour]');
      return max.filter > 1 ? tr`${onScreenWithout(max.filter)} get [filter:${g.id}]` : tr`The post on screen gets [filter:${g.id}]`;
    case 'type':
      return max.type > 1 ? tr`${onScreenOther(max.type)} become [type:${g.id}] posts${typeBonusText(b)}` : tr`The post on screen becomes a [type:${g.id}] post${typeBonusText(b)}`;
    case 'layer':
      return tr('The post on screen gets a random rarity, filter or hashtag');
    case 'delete':
      return tr('The post on screen leaves your feed, without using a [skip:Skip]');
    case 'bonus':
      return max.bonus > 1 ? tr`${onScreen(max.bonus)} give +${b.objects.bonus} Dopamine more` : tr`The post on screen gives +${b.objects.bonus} Dopamine more`;
    case 'copy':
      return g.id === 1 ? tr('1 copy of the post on screen comes next, and stays in your feed') : tr`${g.id} copies of the post on screen come next, and stay in your feed`;
    default:
      return runText(g, b) ?? '';
  }
}

// ——— on a post ———

type Effects = Pick<Post, 'type' | 'rarity' | 'seal' | 'filter'>;

/** Does the post already have what it gives? */
export function postHas(g: ObjectGives, p: Effects): boolean {
  switch (g.kind) {
    case 'rarity':
      return p.rarity === g.id;
    case 'seal':
      return p.seal === g.id;
    case 'filter':
      return p.filter === g.id;
    case 'type':
      return p.type === g.id;
    default:
      // (a post marked to go is turned away by the engine: applyObjectWhy; the rest can be had again)
      return false;
  }
}

/** What a random layer turns out to be on this post: one of the kinds it hasn't got (all three: another of any) */
export function resolveGives(g: ObjectGives, p: Effects, rng: () => number): ObjectGives {
  if (g.kind !== 'layer') return g;
  const all: PostGives[] = LOOSE_OBJECTS.map((o) => o.gives).filter((x): x is PostGives => x.kind === 'rarity' || x.kind === 'filter' || x.kind === 'seal');
  const free = all.filter((x) => (x.kind === 'rarity' ? p.rarity === 'common' : x.kind === 'filter' ? !p.filter : !p.seal));
  const pool = free.length ? free : all.filter((x) => !postHas(x, p));
  const kinds = [...new Set(pool.map((x) => x.kind))];
  const kind = kinds[Math.floor(rng() * kinds.length)];
  // (a rarity: Hyped 3, Trending 2, Viral 1, as for any random post)
  const of = pool.filter((x) => x.kind === kind).flatMap((x) => Array.from({ length: x.id === 'rare' ? 3 : x.id === 'trending' ? 2 : 1 }, () => x));
  return of[Math.floor(rng() * of.length)];
}

/**
 * The post (or deck card) with what it gives: a rarity, hashtag, filter or category replaces the one it had (one of
 * each). (A post that changes category is dealt again as one of its new category: engine.ts replaySeen.)
 */
export function giveTo<T extends Effects & { tags?: Post['tags'] }>(g: ObjectGives, p: T): T {
  switch (g.kind) {
    case 'rarity':
      return { ...p, rarity: g.id };
    case 'seal':
      // a post's seal is its only tag (deck cards: see engine feedPost)
      return { ...p, seal: g.id, ...(p.tags ? { tags: [g.id] } : {}) };
    case 'filter':
      return { ...p, filter: g.id };
    case 'type':
      return { ...p, type: g.id };
    default:
      // nothing on the post itself (deleting, copying…): objectUse.ts and the engine change the feed
      return p;
  }
}

/** A deck card with what this gives: as giveTo; a category also gives more dopamine from then on, if balance objects.typeBonus says so */
export const giveCard = (g: ObjectGives, c: DeckCard, b: Balance): DeckCard =>
  g.kind === 'type' && b.objects.typeBonus ? { ...giveTo(g, c), bonus: (c.bonus ?? 0) + b.objects.typeBonus } : giveTo(g, c);

// ——— the save ———

export const objectPrice = (o: ObjectDef, b: Balance) => b.objects.price[o.tier];
/** What selling it gives back: a share of its price, at least 1 */
export const objectSellValue = (o: ObjectDef, b: Balance) => Math.max(1, Math.floor(discounted(objectPrice(o, b), b) * b.objects.sellShare));

/** Why this object can't be added right now (null = it can). You can hold the same object twice. */
export function addObjectWhy(save: Pick<SaveData, 'objects'>, id: string, b: Balance): string | null {
  if (!OBJECT_MAP[id]) return tr('Unknown object');
  if ((save.objects ?? []).length >= b.objects.slots) return tr('No room: sell an object');
  return null;
}

/** Adds an object at the end of the bar (unchanged if it doesn't fit) */
export function addObject<S extends Pick<SaveData, 'objects'>>(save: S, id: string, b: Balance): S {
  return addObjectWhy(save, id, b) ? save : { ...save, objects: [...(save.objects ?? []), id] };
}

/** The random object scrolling past this post gives (#duet), or null: it wasn't skipped, gives none, or your bar is full */
export function objectForSkip(save: Pick<SaveData, 'objects'>, post: Pick<Post, 'id' | 'seal' | 'skipped'> | undefined, nightSeed: number, b: Balance): string | null {
  if (!post?.skipped || !post.seal || !SEALS[post.seal].skipObject || b.tonight?.noLayers) return null;
  const { id } = LOOSE_OBJECTS[Math.floor(rngFor(nightSeed, 'skip-object', post.id)() * LOOSE_OBJECTS.length)];
  return addObjectWhy(save, id, b) ? null : id;
}

/** The random objects a friend gives as you like tonight's first post brought back from your saves, as far as they fit */
export function objectsForBack(save: Pick<SaveData, 'objects'>, friends: FriendDef[], was: Pick<NightState, 'backLiked'>, now: Pick<NightState, 'backLiked' | 'seed'>, b: Balance): { id: string; friend: string }[] {
  if (was.backLiked || !now.backLiked) return [];
  const room = Math.max(0, b.objects.slots - (save.objects ?? []).length);
  const rng = rngFor(now.seed, 'back-object');
  return withRule(friends, 'backobject').slice(0, room).map((f) => ({ friend: f.id, id: weightedPick(rng, LOOSE_OBJECTS, LOOSE_OBJECTS.map((o) => objectOdds(o, b))).id }));
}

/** Your last object, swapped for a random other one (a friend's favour): your objects once it's done, and the new one. Null: nothing to swap */
export function tradedObject(save: Pick<SaveData, 'objects'>, was: Pick<NightState, 'trades'>, now: Pick<NightState, 'trades' | 'seed'>, b: Balance): { objects: string[]; id: string } | null {
  const mine = save.objects ?? [];
  if (!mine.length || (now.trades ?? 0) <= (was.trades ?? 0)) return null;
  const pool = LOOSE_OBJECTS.filter((o) => o.id !== mine[mine.length - 1]);
  const { id } = weightedPick(rngFor(now.seed, 'trade', now.trades!), pool, pool.map((o) => objectOdds(o, b)));
  return { objects: [...mine.slice(0, -1), id], id };
}

/** Takes the object at `index` out of the bar (it was used) */
export function removeObject<S extends Pick<SaveData, 'objects'>>(save: S, index: number): S {
  const list = save.objects ?? [];
  if (index < 0 || index >= list.length) return save;
  return { ...save, objects: list.filter((_, i) => i !== index) };
}

/** The object at `index` is used: it leaves your bar, and counts */
export const useUp = (save: SaveData, index: number): SaveData => countUse(removeObject(save, index), (save.objects ?? [])[index]);
/** One more object used this run (copy.last isn't remembered: it would copy itself) */
export const countUse = (save: SaveData, id: string | undefined): SaveData =>
  id && OBJECT_MAP[id] ? { ...save, used: (save.used ?? 0) + 1, ...(id === 'copy.last' ? {} : { lastObject: id }) } : save;

/** Sells the object at `index`: it leaves the bar and pays its sell value in clout */
export function sellObject<S extends Pick<SaveData, 'objects' | 'clout'>>(save: S, index: number, b: Balance): S {
  const o = OBJECT_MAP[(save.objects ?? [])[index]];
  if (!o) return save;
  return { ...removeObject(save, index), clout: save.clout + objectSellValue(o, b) };
}

/** Moves the object at `from` to `to` in your bar (drag to sort) */
export function moveObject<S extends Pick<SaveData, 'objects'>>(save: S, from: number, to: number): S {
  const list = save.objects ?? [];
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return save;
  const next = [...list];
  const [o] = next.splice(from, 1);
  next.splice(to, 0, o);
  return { ...save, objects: next };
}
