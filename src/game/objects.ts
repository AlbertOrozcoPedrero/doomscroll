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
 * Viral). The alias is its id and, until it gets a real product name (`name`), what the UI shows.
 *
 * `make.delete` takes the post out of your feed (its deck card): at night after tonight, in a pack at once.
 *
 * Art: product pictures, by alias: components/ItemPic.tsx.
 */
import type { Balance } from './balance';
import { filterLabel, SEALS } from './deck';
import { rngFor } from './rng';
import { FilterId, Post, Rarity, SaveData, SealId, TypeId } from './types';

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
  | { kind: 'delete' };

export interface ObjectDef {
  /** the alias: what it does (`make.viral`), shown until it has a name */
  id: string;
  /** its product name, once it has one */
  name?: string;
  /** shown only if it has no picture (ItemPic) */
  emoji: string;
  tier: ObjectTier;
  gives: ObjectGives;
}

// ——— the roster ———

/** The words aliases use (the player's words: Hyped, not the 'rare' id) */
const ALIAS_WORD: Record<string, string> = { rare: 'hyped' };

const object = (emoji: string, tier: ObjectTier, gives: ObjectGives): ObjectDef => {
  const word = gives.kind === 'delete' ? 'delete' : ALIAS_WORD[gives.id] ?? gives.id;
  return { id: `make.${word}`, emoji, tier, gives };
};

/** Every object in the game, in collection order: one per rarity, hashtag, filter and category */
export const OBJECTS: ObjectDef[] = [
  // rarities (editions)
  object('📣', 'common', { kind: 'rarity', id: 'rare' }),
  object('📊', 'uncommon', { kind: 'rarity', id: 'trending' }),
  object('💥', 'rare', { kind: 'rarity', id: 'viral' }),
  // hashtags (seals)
  object('📼', 'uncommon', { kind: 'seal', id: 'relatable' }),
  object('🏷️', 'uncommon', { kind: 'seal', id: 'motivation' }),
  object('🎧', 'uncommon', { kind: 'seal', id: 'duet' }),
  // filters
  object('📷', 'common', { kind: 'filter', id: 'bw' }),
  object('🪩', 'common', { kind: 'filter', id: 'sparkle' }),
  object('🔆', 'common', { kind: 'filter', id: 'goldhour' }),
  // categories (Balatro's suit Tarots)
  object('🦴', 'common', { kind: 'type', id: 'pets' }),
  object('🏋️', 'common', { kind: 'type', id: 'fitness' }),
  object('🍳', 'common', { kind: 'type', id: 'food' }),
  object('🧳', 'common', { kind: 'type', id: 'travel' }),
  // removal (Balatro's Hanged Man)
  object('🗑️', 'uncommon', { kind: 'delete' }),
];

export const OBJECT_MAP: Record<string, ObjectDef> = Object.fromEntries(OBJECTS.map((o) => [o.id, o]));

/** What the UI calls it: its name, or its alias until it has one */
export const objectLabel = (o: ObjectDef) => o.name ?? o.id;

const RARITY_LABEL: Record<Exclude<Rarity, 'common'>, string> = { rare: '[icon:sparkle] Hyped', trending: '[icon:bolt] Trending', viral: '[icon:flame] Viral' };

/** What it gives, in token text: "[icon:flame] Viral", "[tag:duet]", "◐ Black & White" */
export function givesText(g: ObjectGives): string {
  switch (g.kind) {
    case 'rarity':
      return RARITY_LABEL[g.id];
    case 'seal':
      return `[tag:${g.id}]`;
    case 'filter':
      return filterLabel(g.id);
    case 'type':
      return `[type:${g.id}]`;
    case 'delete':
      return '🗑️ Deleted';
  }
}

/** What it does, in token text: "The post on screen becomes [icon:flame] Viral" */
export function objectText(o: ObjectDef): string {
  switch (o.gives.kind) {
    case 'rarity':
      return `The post on screen becomes ${givesText(o.gives)}`;
    case 'seal':
      return `The post on screen gets ${givesText(o.gives)}`;
    case 'filter':
      return `The post on screen gets the ${givesText(o.gives)} filter`;
    case 'type':
      return `The post on screen becomes a ${givesText(o.gives)} post`;
    case 'delete':
      return 'The post on screen leaves your feed after tonight';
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
    case 'delete':
      // (a post marked to go is turned away by the engine: applyObjectWhy)
      return false;
  }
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
    case 'delete':
      // nothing on the post itself: the engine takes its card out of the feed
      return p;
  }
}

// ——— the save ———

/** Your objects, in bar order (ids the game no longer has are skipped) */
export const objectsOf = (save: Pick<SaveData, 'objects'>): ObjectDef[] => (save.objects ?? []).map((id) => OBJECT_MAP[id]).filter((o): o is ObjectDef => !!o);

export const objectPrice = (o: ObjectDef, b: Balance) => b.objects.price[o.tier];
/** What selling it gives back: a share of its price, at least 1 */
export const objectSellValue = (o: ObjectDef, b: Balance) => Math.max(1, Math.floor(objectPrice(o, b) * b.objects.sellShare));

/** Why this object can't be added right now (null = it can). You can hold the same object twice. */
export function addObjectWhy(save: Pick<SaveData, 'objects'>, id: string, b: Balance): string | null {
  if (!OBJECT_MAP[id]) return 'Unknown object';
  if ((save.objects ?? []).length >= b.objects.slots) return 'No room: sell an object';
  return null;
}

/** Adds an object at the end of the bar (unchanged if it doesn't fit) */
export function addObject<S extends Pick<SaveData, 'objects'>>(save: S, id: string, b: Balance): S {
  return addObjectWhy(save, id, b) ? save : { ...save, objects: [...(save.objects ?? []), id] };
}

/** The random object scrolling past this post gives (#duet), or null: it wasn't skipped, gives none, or your bar is full */
export function objectForSkip(save: Pick<SaveData, 'objects'>, post: Pick<Post, 'id' | 'seal' | 'skipped'> | undefined, nightSeed: number, b: Balance): string | null {
  if (!post?.skipped || !post.seal || !SEALS[post.seal].skipObject) return null;
  const { id } = OBJECTS[Math.floor(rngFor(nightSeed, 'skip-object', post.id)() * OBJECTS.length)];
  return addObjectWhy(save, id, b) ? null : id;
}

/** Takes the object at `index` out of the bar (it was used) */
export function removeObject<S extends Pick<SaveData, 'objects'>>(save: S, index: number): S {
  const list = save.objects ?? [];
  if (index < 0 || index >= list.length) return save;
  return { ...save, objects: list.filter((_, i) => i !== index) };
}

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
