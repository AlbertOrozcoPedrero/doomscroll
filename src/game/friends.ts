/**
 * Friends: Balatro's Jokers. They sit in the friends bar (at most balance `friends.slots`) and change what your
 * posts give, always on, in bar order. You have each friend once.
 *
 * Names: every friend has an internal alias that says what it does (`pets.seen.4`: [pets] posts +4 Seen;
 * `pets.seen.x2`: ×2). The alias is the friend's id and, until it gets a real account name (`name`), what the
 * UI shows as `@alias`. Aliases are `what.when.amount`: a plain number adds Points, `x` multiplies.
 *
 * Art: `placeholderArt` marks a friend still drawn with an emoji. Each will get an anime profile picture
 * (unnamed characters, not the post girls); `friendsNeedingArt()` lists what's left.
 *
 * Getting friends: `addFriend` / `sellFriend` are the save operations. How the shop offers them is decided
 * elsewhere (not wired yet).
 *
 * Scoring (`applyFriends`): friends fire left to right, in bar order, on a post's final Seen / Like: "+4" adds
 * exactly 4, "×2" doubles it. Friends only touch good posts (not ads, not minigames), like editions and filters.
 * Each firing is kept on the post (`friendHits`), so the hand animation can replay it card by card.
 */
import type { Balance } from './balance';
import { filterLabel } from './deck';
import { FilterId, Post, Rarity, SaveData, SealId, Step, TypeId } from './types';

export type FriendRarity = 'common' | 'uncommon' | 'rare' | 'legend';

/** Which posts a friend works on */
export type FriendTarget =
  | { kind: 'type'; id: TypeId }
  | { kind: 'filter'; id: FilterId }
  | { kind: 'rarity'; id: Exclude<Rarity, 'common'> }
  | { kind: 'seal'; id: SealId };

export interface FriendDef {
  /** the alias: what it does (`pets.seen.4`), shown as @alias until it has a name */
  id: string;
  /** its @account name, once it has one */
  name?: string;
  /** stand-in avatar */
  emoji: string;
  /** what scoring calls it (default: emoji + @handle); a gift's one-night copy says it's a gift */
  label?: string;
  /** only on this category's posts too (a gift from a girl: her category) */
  onlyType?: TypeId;
  /** still an emoji: needs its anime profile picture */
  placeholderArt?: boolean;
  rarity: FriendRarity;
  target: FriendTarget;
  /** which value it changes (only Seen for now) */
  side: 'seen' | 'like';
  /** +Points on that side */
  add?: number;
  /** ×Mult on that side */
  x?: number;
}

// ——— the roster ———

/** The words aliases use for a target (the player's words: Hyped, not the 'rare' id; On Repeat, not 'relatable') */
const ALIAS_WORD: Record<string, string> = { rare: 'hyped', relatable: 'onrepeat', motivation: 'sponsored' };
const aliasOf = (t: FriendTarget, side: string, add?: number, x?: number) => `${ALIAS_WORD[t.id] ?? t.id}.${side}.${x ? `x${x}` : add}`;

function friend(emoji: string, rarity: FriendRarity, target: FriendTarget, effect: { add?: number; x?: number }): FriendDef {
  return { id: aliasOf(target, 'seen', effect.add, effect.x), emoji, placeholderArt: true, rarity, target, side: 'seen', ...effect };
}

/** A +10 friend (Common) and a ×2 friend (Uncommon) for the same posts */
const pair = (target: FriendTarget, addEmoji: string, xEmoji: string): FriendDef[] => [
  friend(addEmoji, 'common', target, { add: 10 }),
  friend(xEmoji, 'uncommon', target, { x: 2 }),
];

/** Every friend in the game, in collection order */
export const FRIENDS: FriendDef[] = [
  // one per category, the same effect
  friend('🐶', 'common', { kind: 'type', id: 'pets' }, { add: 4 }),
  friend('💪', 'common', { kind: 'type', id: 'fitness' }, { add: 4 }),
  friend('🍜', 'common', { kind: 'type', id: 'food' }, { add: 4 }),
  friend('✈️', 'common', { kind: 'type', id: 'travel' }, { add: 4 }),
  // filters
  ...pair({ kind: 'filter', id: 'bw' }, '🎞️', '🖤'),
  ...pair({ kind: 'filter', id: 'sparkle' }, '✨', '💎'),
  ...pair({ kind: 'filter', id: 'goldhour' }, '🌅', '🌇'),
  // rarities (editions)
  ...pair({ kind: 'rarity', id: 'rare' }, '⚡', '🌩️'),
  ...pair({ kind: 'rarity', id: 'trending' }, '📈', '🚀'),
  ...pair({ kind: 'rarity', id: 'viral' }, '🔥', '🌋'),
  // hashtags (seals)
  ...pair({ kind: 'seal', id: 'relatable' }, '🔂', '🔁'),
  ...pair({ kind: 'seal', id: 'motivation' }, '💰', '💸'),
  ...pair({ kind: 'seal', id: 'duet' }, '👯', '🎤'),
];

export const FRIEND_MAP: Record<string, FriendDef> = Object.fromEntries(FRIENDS.map((f) => [f.id, f]));

/** Friends still drawn with an emoji */
export const friendsNeedingArt = () => FRIENDS.filter((f) => f.placeholderArt);

/** What the UI calls it: its @name, or @alias until it has one */
export const friendHandle = (f: FriendDef) => `@${f.name ?? f.id}`;

const RARITY_LABEL: Record<Exclude<Rarity, 'common'>, string> = { rare: '[icon:sparkle] Hyped', trending: '[icon:bolt] Trending', viral: '[icon:flame] Viral' };

/** The posts it works on, in token text: "[type:pets] posts", "◐ Black & White posts" */
export function targetText(t: FriendTarget): string {
  switch (t.kind) {
    case 'type':
      return `[type:${t.id}] posts`;
    case 'filter':
      return `${filterLabel(t.id)} posts`;
    case 'rarity':
      return `${RARITY_LABEL[t.id]} posts`;
    case 'seal':
      return `[tag:${t.id}] posts`;
  }
}

/** What it does, in token text: "[type:pets] posts: [see] +4" */
export const friendText = (f: FriendDef) =>
  `${f.onlyType && f.target.kind !== 'type' ? `[type:${f.onlyType}] ` : ''}${targetText(f.target)}: [${f.side === 'seen' ? 'see' : 'like'}] ${f.x ? `×${f.x}` : `+${f.add}`}`;

// ——— scoring ———

/** What the scorer knows about a post when it asks friends */
export interface FriendPostInfo {
  /** a good post (not an ad, not a minigame): only these get friend effects */
  edited: boolean;
  /** its category after its filter: 'none' for Black & White */
  category: TypeId | 'none';
}

export function friendMatches(t: FriendTarget, post: Pick<Post, 'type' | 'filter' | 'rarity' | 'seal'>, info: FriendPostInfo): boolean {
  if (!info.edited) return false;
  switch (t.kind) {
    case 'type':
      return info.category !== 'none' && post.type === t.id;
    case 'filter':
      return post.filter === t.id;
    case 'rarity':
      return post.rarity === t.id;
    case 'seal':
      return post.seal === t.id;
  }
}

/** The friends that work on this post, in bar order */
export const friendsOn = (friends: FriendDef[], post: Pick<Post, 'type' | 'filter' | 'rarity' | 'seal'>, info: FriendPostInfo): FriendDef[] =>
  friends.filter((f) => friendMatches(f.target, post, info) && (!f.onlyType || post.type === f.onlyType));

/** One friend firing on a post: what it added to that side's 🧠 (the scoring animation replays these) */
export interface FriendHit {
  /** the friend's id (its alias); a gift's copy has the same id */
  id: string;
  /** a gift's one-night copy (not in the bar) */
  gift?: boolean;
  emoji: string;
  side: 'seen' | 'like';
  /** 🧠 it added (after rounding) */
  delta: number;
  /** what it does: +add or ×x */
  add?: number;
  x?: number;
}

/**
 * Friends fire one by one, left to right, on the post's final Seen / Like (after the post's own Points × Mult):
 * "+4" adds exactly 4 and "×2" doubles what it is by then, so order matters (+4 then ×2 ≠ ×2 then +4).
 * ×N never touches a value at 0 or below (like every ×Mult step).
 */
export function applyFriends(
  friends: FriendDef[],
  post: Pick<Post, 'type' | 'filter' | 'rarity' | 'seal'>,
  info: FriendPostInfo,
  value: { seen: number; like: number },
  minPositive = 1,
): { seen: number; like: number; hits: FriendHit[]; steps: { seen: Step[]; like: Step[] } } {
  const val = { ...value };
  const hits: FriendHit[] = [];
  const steps: { seen: Step[]; like: Step[] } = { seen: [], like: [] };
  for (const f of friendsOn(friends, post, info)) {
    const before = val[f.side];
    let after = before;
    if (f.add) after = before + f.add;
    else if (f.x && before > 0) after = Math.max(minPositive, Math.round(before * f.x));
    const delta = after - before;
    if (!delta) continue;
    val[f.side] = after;
    const source = f.label ?? `${f.emoji} ${friendHandle(f)}`;
    steps[f.side].push(f.x ? { source, delta, mult: f.x } : { source, delta });
    hits.push({ id: f.id, ...(f.label ? { gift: true } : {}), emoji: f.emoji, side: f.side, delta, ...(f.add ? { add: f.add } : {}), ...(f.x ? { x: f.x } : {}) });
  }
  return { seen: val.seen, like: val.like, hits, steps };
}

// ——— the save ———

/** A gift: a friend's effect, on one category's posts only (a girl's gift: her category) */
export function giftDef(friendId: string, onlyType?: TypeId): FriendDef | null {
  const f = FRIEND_MAP[friendId];
  if (!f) return null;
  return { ...f, label: `🎁 ${f.emoji} gift`, ...(onlyType && f.target.kind !== 'type' ? { onlyType } : {}) };
}

/** Tonight's gifts (next-night buffs holding a friend's effect), as one-night friends after your own */
export const giftFriends = (buffs: { friend?: string; onlyType?: TypeId }[]): FriendDef[] =>
  buffs.flatMap((bf) => {
    const g = bf.friend ? giftDef(bf.friend, bf.onlyType) : null;
    return g ? [g] : [];
  });

/** Your friends, in bar order (ids the game no longer has are skipped) */
export const friendsOf = (save: Pick<SaveData, 'friends'>): FriendDef[] => (save.friends ?? []).map((id) => FRIEND_MAP[id]).filter((f): f is FriendDef => !!f);

export const friendPrice = (f: FriendDef, b: Balance) => b.friends.price[f.rarity];
/** What selling it gives back: a share of its price (Balatro: half), at least 1 */
export const friendSellValue = (f: FriendDef, b: Balance) => Math.max(1, Math.floor(friendPrice(f, b) * b.friends.sellShare));

/** Why this friend can't join right now (null = it can) */
export function addFriendWhy(save: Pick<SaveData, 'friends'>, id: string, b: Balance): string | null {
  if (!FRIEND_MAP[id]) return 'Unknown friend';
  if (save.friends.includes(id)) return 'Already a friend';
  if (save.friends.length >= b.friends.slots) return 'No room: sell a friend';
  return null;
}

/** Adds a friend at the end of the bar (unchanged if it can't join) */
export function addFriend<S extends Pick<SaveData, 'friends'>>(save: S, id: string, b: Balance): S {
  return addFriendWhy(save, id, b) ? save : { ...save, friends: [...save.friends, id] };
}

/** Sells the friend at `index`: it leaves the bar and pays its sell value in clout */
export function sellFriend<S extends Pick<SaveData, 'friends' | 'clout'>>(save: S, index: number, b: Balance): S {
  const f = FRIEND_MAP[save.friends[index]];
  if (!f) return save;
  return { ...save, friends: save.friends.filter((_, i) => i !== index), clout: save.clout + friendSellValue(f, b) };
}

/** Moves a friend in the bar (bar order is scoring order) */
export function moveFriend<S extends Pick<SaveData, 'friends'>>(save: S, from: number, to: number): S {
  if (from === to || from < 0 || to < 0 || from >= save.friends.length || to >= save.friends.length) return save;
  const next = [...save.friends];
  const [f] = next.splice(from, 1);
  next.splice(to, 0, f);
  return { ...save, friends: next };
}
