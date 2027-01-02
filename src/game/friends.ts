/**
 * Friends: Balatro's Jokers. They sit in the friends bar (at most balance `friends.slots`) and change what your
 * posts give, always on, in bar order. You have each friend once.
 *
 * Names: every friend has an account name (names.ts), what the UI shows, and an internal alias that says what it does (`pets.seen.4`: [pets] posts +4 chips;
 * `bw.like.2`: Black & White posts +2 Mult). The alias is the friend's id. Aliases are `what.side.amount`: `seen` works on the hand's chips, `like`
 * on its Mult (Seen is chips, Like is Mult); a plain number adds, `x` multiplies. When a number is tuned, its
 * alias follows: rename its pictures too, and convert the old alias in storage.ts → renamed().
 *
 * Art: anime profile pictures (unnamed characters, not the post girls), by alias: components/ItemPic.tsx.
 *
 * Getting friends: `addFriend` / `sellFriend` are the save operations. How the shop offers them is decided
 * elsewhere (not wired yet).
 *
 * Scoring (hands.ts cardSteps): when a card scores in a hand, the friends that fit it fire after its own steps,
 * left to right, in bar order: on the hand's chips (`seen`) or its Mult (`like`). They only touch good posts in a hand.
 *
 * Hyped, Trending, Viral (`buzz`, Balatro's joker editions): a friend can come with one, in the shop. It gives its bonus
 * to every hand, after the last post, in bar order: what adds before what the friend itself does there, what multiplies
 * after it. A copy keeps its own.
 *
 * Not every friend works on posts:
 *   hand    after the hand's last post, if the hand has something (`tripledouble.like.4`: a Triple-Double gives +4 Rush)
 *   night   after the hand's last post, for each one of something (`skips.seen.2`: +2 dopamine per skip left).
 *           `grown` counts how often it grew: +1 for good each time a hand of its kind scores (save.grown)
 *           `made`: how often you made this kind of hand; `used`: objects used… (runFacts)
 *   every / melts / leaves: every 4th hand only · gives less after each hand, and is gone at 0 · may unfollow you after a night
 *   rule    it changes the night itself (one more save, clout at the end…): withRules, nightClout, withCopies
 *   favour  it does nothing until you ask it, so many times a night: favours.ts
 */
import { Balance, BASE, discounted, withSteps } from './balance';
import { FRIEND_NAMES } from './names';
import { Rng, weightedPick } from './rng';
import { DeckCard, Buzz, FilterId, Post, Rarity, SaveData, SealId, TypeId } from './types';
import { capital, tr } from '../i18n';

export type FriendRarity = 'common' | 'uncommon' | 'rare' | 'legend';

/** Which posts a friend works on */
export type FriendTarget =
  | { kind: 'type'; id: TypeId }
  | { kind: 'filter'; id: FilterId }
  | { kind: 'rarity'; id: Exclude<Rarity, 'common'> }
  | { kind: 'seal'; id: SealId }
  /** saved: a post brought back from your saves · any: a Hyped, Trending or Viral post · fifth: the last post that scores of a hand that's full */
  | { kind: 'post'; id: 'saved' | 'any' | 'fifth' | PostCount }
  | { kind: 'hand'; id: HandHas }
  | { kind: 'night'; id: NightCount }
  | { kind: 'rule'; id: FriendRule }
  /** you ask it for something, `asks` times a night (favours.ts) */
  | { kind: 'favour'; id: Favour };

/** By a post's own counts (DeckCard.likes / scrolls; the like it scores with is in): likes: that much for each like it has had ·
 *  firstlike: never liked before · liked5 / skipped3: liked, skipped that often (LIKED, SKIPPED; skipped3: its skips go back to 0) */
export type PostCount = 'likes' | 'firstlike' | 'liked5' | 'skipped3';

/** What a hand can have. A Full has a Two pair and a Triple in it, Four of a kind has a Triple, and so on.
 *  rainbow: 3 or more categories (all 4 can't score: only the posts that make the kind do) · last: it's your last hand tonight · noskips: no skips left · layered: enough posts of
 *  your feed have a rarity, filter or hashtag · back3: BACK or more posts you brought back from your saves score in it */
/** any: every hand · first: tonight's first · repeat: a kind you already made tonight */
export type HandHas = 'any' | 'first' | 'repeat' | 'twoPair' | 'triple' | 'full' | 'four' | 'five' | 'rainbow' | 'last' | 'noskips' | 'layered' | 'back3';
/** skips: skips left · bad: bad posts seen tonight · thin: posts your feed has lost since the start · clout: clout you hold ·
 *  grown: how often it grew · friends / uncommon: friends you follow, Uncommon ones · used: objects used this run ·
 *  clout5: every 5 clout you hold · joined: posts your feed has gained · levels: levels your hands have gained · level: levels this kind has gained · made: times you made this kind this run (this one too) ·
 *  insaves: posts in your saves · savesleft: saves left */
export type NightCount = 'insaves' | 'savesleft' | 'friends' | 'uncommon' | 'used' | 'joined' | 'levels' | 'level' | 'made' | 'skips' | 'bad' | 'thin' | 'clout' | 'clout5' | 'layered' | 'grown';
/** saves / skips: +that many a night · hands: +that many hands, but no saves · pay: clout when a night is passed ·
 *  badpay: clout for each bad post seen · again: a hand's last post scores again · copy: does what the friend to its right does ·
 *  egg: sells for more each night · object: a random object every morning · levelup: a hand that scored may gain a level ·
 *  fullpay: clout for each Full, as it scores · growpay: clout a night, more per boss beaten · noboss: bosses do nothing ·
 *  encore: another copy of the last object you used, every morning · clone: your first hand's 5th post gets a copy in your feed ·
 *  clean: the first good post you skip each night leaves your feed · thirdlike: clout when a post is liked for the 3rd time ·
 *  skipup: a post you skip gives more dopamine for good · makeover: a post skipped for the 3rd time gets a random layer ·
 *  savedup: a skip makes the posts in your saves give more dopamine for good · backobject: a random object for the night's first like on a post
 *  brought back from your saves · backagain: those score once more · backpay: and pay clout as they score · savedpay: clout for each post still
 *  saved at the end · keepsaves: and they stay saved for the next night · savelayer: a post you save may get a random layer */
export type FriendRule = 'egg' | 'object' | 'levelup' | 'fullpay' | 'growpay' | 'noboss' | 'saves' | 'skips' | 'hands' | 'pay' | 'badpay' | 'again' | 'copy' | 'encore' | 'clone' | 'clean' | 'thirdlike' | 'skipup' | 'makeover' | SaveRule;
export type SaveRule = 'savedup' | 'backobject' | 'backagain' | 'backpay' | 'savedpay' | 'keepsaves' | 'savelayer';

/** swap: the next two posts change places · remove: the bad post on screen goes, and what it did is undone · unlike: your last like is taken
 *  back · rush: ×Rush on your next hit · anycat: the post on screen counts as any category · back: the last post you skipped comes back ·
 *  snooze: the post on screen comes again SNOOZE posts later · drive: the next DRIVE posts are skipped for free · copy: a copy of the post on
 *  screen, for this target · layer: a random layer on it, for this target · score: your hit scores as it is · better: your next hit counts as
 *  one kind better · coin: ×Rush on your next hit, or COIN_BAD · stash: your last like goes to your saves · likes: TRADE_LIKES likes for
 *  TRADE_SKIPS skips · trade: your last object for a random one · martyr: ×Rush on your next hit, and it unfollows you · calm: the boss is
 *  blocked until your next hit · echo: the favour of the friend to its right */
export type Favour = 'swap' | 'remove' | 'unlike' | 'rush' | 'anycat' | 'back' | 'snooze' | 'drive' | 'copy' | 'layer' | 'score' | 'better' | 'coin' | 'stash' | 'likes' | 'trade' | 'martyr' | 'calm' | 'echo';
/** What the favours' texts say */
export const SNOOZE = 5;
export const DRIVE = 3;
export const COIN_BAD = 0.5;
export const TRADE_LIKES = 3;
export const TRADE_SKIPS = 5;
/** What a friend promised your next hand: its Rush × this, or to count as one kind better */
export interface Pledge { x?: number; better?: true }

/** What the night is like as a hand scores: what `hand` and `night` friends look at */
export interface HandFacts {
  skips: number;
  /** good posts skipped tonight */
  skipped?: number;
  bad: number;
  last: boolean;
  /** it's scoring now, full or not (your last like), not a look at what it's worth so far */
  closed?: boolean;
  /** posts gone from the feed since the run started, and posts in it with a layer */
  thin: number;
  layered: number;
  clout: number;
  clout5: number;
  friends: number;
  uncommon: number;
  used: number;
  joined: number;
  levels: number;
  /** levels each kind of hand has gained */
  level: Partial<Record<string, number>>;
  /** posts in your saves, saves left tonight, and posts brought back from them that score in this hand */
  insaves: number;
  savesleft: number;
  back?: number;
  /** kinds of hand made: this run before this hand, and tonight (in order) */
  made: Partial<Record<string, number>>;
  tonight: string[];
  /** by friend id */
  grown: Record<string, number>;
  /** what you asked your friends to do to this hand, by friend id */
  promised?: Record<string, Pledge>;
}
export const NO_FACTS: HandFacts = { skips: 0, bad: 0, last: false, thin: 0, layered: 0, clout: 0, clout5: 0, friends: 0, uncommon: 0, used: 0, joined: 0, levels: 0, level: {}, insaves: 0, savesleft: 0, made: {}, tonight: [], grown: {} };

export interface FriendDef {
  /** the alias: what it does (`pets.seen.4`) */
  id: string;
  /** its @account name (names.ts) */
  name?: string;
  /** its mark in the scoring's texts (its picture: ItemPic) */
  emoji: string;
  rarity: FriendRarity;
  target: FriendTarget;
  /** what it changes in the pot: seen = the dopamine, like = the Rush */
  side: 'seen' | 'like';
  /** +that much */
  add?: number;
  /** ×that much */
  x?: number;
  /** ×1, and that much more each time (instead of x: ×that much each time) */
  xStep?: number;
  /** (night: grown) it grows each time a hand that has this scores */
  grows?: HandHas;
  /** only every this many hands (it counts them in `grown`) */
  every?: number;
  /** it gives this much less after each hand; at 0 it unfollows you */
  melts?: number;
  /** it may unfollow you after a night (balance friends.leaveChance) */
  leaves?: boolean;
  /** how many times a night you can ask it for its favour */
  asks?: number;
  /** it's Hyped, Trending or Viral itself */
  buzz?: Buzz;
  /** a copy: the id of the friend it's being right now (withCopies) */
  of?: string;
}

// ——— the roster ———

/** `layered` friends need this many posts with a layer in the feed */
export const LAYERED = 10;
/** `liked5` and `skipped3` friends need a post liked, skipped this many times; a `thirdlike` pays at this like, a `makeover` comes at this skip */
export const LIKED = 5;
export const SKIPPED = 3;
export const PAID_LIKE = 3;
/** `back3` needs this many posts brought back from your saves */
export const BACK = 3;

/** The words aliases use for a target (the player's words: Hyped, not the 'rare' id) */
const ALIAS_WORD: Record<string, string> = { rare: 'hyped', any: 'rarity', twoPair: 'doubledouble', full: 'tripledouble', four: 'quad', five: 'penta', insaves: 'saved.each', savesleft: 'saves.left', back3: 'saved.hit', fullpay: 'tripledoublepay' };
const aliasOf = (t: FriendTarget, side: string, add?: number, x?: number) => `${ALIAS_WORD[t.id] ?? t.id}.${side}.${x ? `x${x}` : add}`;

function friend(emoji: string, rarity: FriendRarity, target: FriendTarget, side: FriendDef['side'], effect: { add?: number; x?: number }): FriendDef {
  return { id: aliasOf(target, side, effect.add, effect.x), emoji, rarity, target, side, ...effect };
}

/**
 * A +dopamine friend (Common) and a +Rush friend (Uncommon) for the same posts: +20 and +6 (every filter and hashtag
 * the same), or more for the rarities harder to get
 */
const pair = (target: FriendTarget, chipsEmoji: string, multEmoji: string, dopamine = 20, rush = 6): FriendDef[] => [
  friend(chipsEmoji, 'common', target, 'seen', { add: dopamine }),
  friend(multEmoji, 'uncommon', target, 'like', { add: rush }),
];

const hand = (emoji: string, rarity: FriendRarity, id: HandHas, side: FriendDef['side'], effect: { add?: number; x?: number }) => friend(emoji, rarity, { kind: 'hand', id }, side, effect);
const per = (emoji: string, rarity: FriendRarity, id: NightCount, side: FriendDef['side'], add: number) => friend(emoji, rarity, { kind: 'night', id }, side, { add });
const rule = (emoji: string, rarity: FriendRarity, id: FriendRule, add?: number): FriendDef => ({ id: `rule.${ALIAS_WORD[id] ?? id}${add ? `.${add}` : ''}`, emoji, rarity, target: { kind: 'rule', id }, side: 'like', ...(add ? { add } : {}) });
/** It grows: +`add` dopamine (or Rush) for good each time a hand that has `grows` scores */
const grower = (emoji: string, rarity: FriendRarity, grows: 'triple' | 'full', add: number, side: FriendDef['side'] = 'seen'): FriendDef => ({ ...per(emoji, rarity, 'grown', side, add), id: `${ALIAS_WORD[grows] ?? grows}.grow.${side === 'like' ? 'like.' : ''}${add}`, grows });

/** You can ask it for something, `asks` times a night */
const favour = (emoji: string, rarity: FriendRarity, id: Favour, asks: number, x?: number): FriendDef => ({ id: `ask.${id}.${x ? `x${x}` : asks}`, emoji, rarity, target: { kind: 'favour', id }, side: 'like', asks, ...(x ? { x } : {}) });

/** Works on every hand, with a catch */
const anyHand = (id: string, emoji: string, rarity: FriendRarity, side: FriendDef['side'], more: Partial<FriendDef>): FriendDef => ({ id, emoji, rarity, target: { kind: 'hand', id: 'any' }, side, ...more });

const ROSTER: FriendDef[] = [
  // one per category, the same effect
  friend('🐶', 'common', { kind: 'type', id: 'pets' }, 'seen', { add: 4 }),
  friend('💪', 'common', { kind: 'type', id: 'fitness' }, 'seen', { add: 4 }),
  friend('🍜', 'common', { kind: 'type', id: 'food' }, 'seen', { add: 4 }),
  friend('✈️', 'common', { kind: 'type', id: 'travel' }, 'seen', { add: 4 }),
  // filters
  ...pair({ kind: 'filter', id: 'bw' }, '🎞️', '🖤'),
  ...pair({ kind: 'filter', id: 'sparkle' }, '✨', '💎'),
  ...pair({ kind: 'filter', id: 'goldhour' }, '🌅', '🌇'),
  ...pair({ kind: 'filter', id: 'doodles' }, '✏️', '🖍️'),
  ...pair({ kind: 'filter', id: 'glitch' }, '👾', '🔮'),
  ...pair({ kind: 'filter', id: 'instant' }, '📒', '🤳'),
  // rarities (editions)
  ...pair({ kind: 'rarity', id: 'rare' }, '⚡', '🌩️'),
  ...pair({ kind: 'rarity', id: 'trending' }, '📈', '🚀', 30, 8),
  ...pair({ kind: 'rarity', id: 'viral' }, '🔥', '🌋', 40, 12),
  // hashtags (seals)
  ...pair({ kind: 'seal', id: 'relatable' }, '🔂', '🔁'),
  ...pair({ kind: 'seal', id: 'motivation' }, '💰', '💸'),
  ...pair({ kind: 'seal', id: 'duet' }, '👯', '🎤'),
  // hands
  hand('👟', 'common', 'twoPair', 'seen', { add: 15 }),
  hand('🧦', 'uncommon', 'twoPair', 'like', { add: 3 }),
  hand('🎲', 'common', 'triple', 'seen', { add: 8 }),
  hand('🍀', 'uncommon', 'triple', 'like', { add: 2 }),
  hand('🏠', 'uncommon', 'full', 'like', { add: 4 }),
  hand('4️⃣', 'rare', 'four', 'like', { x: 1.5 }),
  hand('🖐️', 'rare', 'five', 'like', { x: 3 }),
  hand('🌈', 'uncommon', 'rainbow', 'like', { add: 5 }),
  hand('🌙', 'uncommon', 'last', 'like', { x: 2 }),
  hand('🥱', 'uncommon', 'noskips', 'like', { x: 2 }),
  hand('🖼️', 'rare', 'layered', 'like', { x: 1.5 }),
  hand('🥇', 'common', 'first', 'seen', { add: 25 }),
  hand('♻️', 'uncommon', 'repeat', 'like', { x: 1.5 }),
  anyHand('every.4.like.x2', '🎟️', 'uncommon', 'like', { x: 2, every: 4, grows: 'any' }),
  anyHand('melt.seen.40', '🍦', 'common', 'seen', { add: 40, melts: 4, grows: 'any' }),
  anyHand('risk.like.3', '🍌', 'common', 'like', { add: 3, leaves: true }),
  grower('🌱', 'uncommon', 'triple', 2),
  grower('🪴', 'rare', 'full', 1, 'like'),
  // the night
  per('⏭️', 'common', 'skips', 'seen', 1),
  per('🤡', 'common', 'bad', 'seen', 3),
  per('🧹', 'uncommon', 'thin', 'like', 1),
  per('🏦', 'uncommon', 'clout', 'seen', 3),
  per('💵', 'uncommon', 'clout5', 'like', 2),
  per('🎀', 'uncommon', 'layered', 'seen', 2),
  per('📦', 'uncommon', 'used', 'seen', 1),
  per('🤝', 'common', 'friends', 'seen', 3),
  per('🧬', 'uncommon', 'joined', 'like', 2),
  per('🪜', 'uncommon', 'levels', 'seen', 3),
  per('🏆', 'uncommon', 'made', 'seen', 3),
  friend('💚', 'rare', { kind: 'night', id: 'uncommon' }, 'like', { x: 1.1 }),
  { id: 'used.like.x0.2', emoji: '🔧', rarity: 'rare', target: { kind: 'night', id: 'used' }, side: 'like', xStep: 0.2 },
  { id: 'level.like.x0.2', emoji: '🥋', rarity: 'rare', target: { kind: 'night', id: 'level' }, side: 'like', xStep: 0.2 },
  friend('🔖', 'common', { kind: 'post', id: 'saved' }, 'seen', { add: 30 }),
  per('🗄️', 'uncommon', 'insaves', 'like', 3),
  per('🫙', 'common', 'savesleft', 'seen', 8),
  hand('🎸', 'rare', 'back3', 'like', { x: 3 }),
  friend('📸', 'rare', { kind: 'post', id: 'fifth' }, 'like', { x: 2 }),
  // a post's own likes and skips
  friend('🫶', 'uncommon', { kind: 'post', id: 'likes' }, 'seen', { add: 2 }),
  friend('😍', 'common', { kind: 'post', id: 'firstlike' }, 'seen', { add: 5 }),
  friend('💞', 'rare', { kind: 'post', id: 'liked5' }, 'like', { x: 1.5 }),
  friend('💘', 'rare', { kind: 'post', id: 'skipped3' }, 'like', { x: 1.5 }),
  // rules
  rule('📌', 'common', 'saves', 2),
  rule('🏃', 'common', 'skips', 6),
  // (a hand is 5 likes)
  { ...rule('🙌', 'uncommon', 'hands', 1), id: 'rule.likes.5' },
  rule('🪙', 'uncommon', 'pay', 3),
  rule('🧾', 'uncommon', 'badpay', 1),
  rule('🥚', 'common', 'egg', 2),
  rule('🧮', 'common', 'fullpay', 3),
  rule('🐖', 'uncommon', 'growpay', 1),
  rule('🛍️', 'uncommon', 'object'),
  rule('🛰️', 'uncommon', 'levelup'),
  rule('✂️', 'uncommon', 'clean'),
  rule('💼', 'common', 'thirdlike', 2),
  rule('😏', 'uncommon', 'skipup', 2),
  rule('💅', 'uncommon', 'makeover'),
  // your saves
  rule('🕯️', 'uncommon', 'savedup', 1),
  rule('🧺', 'uncommon', 'backobject'),
  rule('🧥', 'uncommon', 'backpay', 1),
  rule('🔐', 'uncommon', 'savedpay', 1),
  rule('📻', 'rare', 'backagain'),
  rule('🗂️', 'rare', 'keepsaves'),
  rule('📝', 'rare', 'savelayer'),
  rule('🎬', 'rare', 'again'),
  rule('🪞', 'rare', 'copy'),
  // you ask them
  favour('🚪', 'common', 'remove', 2),
  favour('🔀', 'uncommon', 'swap', 3),
  favour('↩️', 'uncommon', 'unlike', 2),
  favour('📣', 'rare', 'rush', 1, 2),
  favour('🎛️', 'rare', 'anycat', 1),
  favour('🔎', 'common', 'back', 2),
  favour('😴', 'common', 'snooze', 3),
  favour('🚕', 'common', 'drive', 1),
  favour('🔄', 'common', 'trade', 1),
  favour('⏱️', 'uncommon', 'score', 2),
  favour('🎰', 'uncommon', 'coin', 1, 3),
  favour('🍼', 'uncommon', 'stash', 1),
  favour('💊', 'uncommon', 'likes', 1),
  favour('💇', 'rare', 'layer', 1),
  favour('🖨️', 'rare', 'copy', 1),
  favour('💐', 'rare', 'better', 1),
  favour('🕊️', 'rare', 'martyr', 1, 4),
  favour('⚖️', 'rare', 'calm', 1),
  // legends (never in the shop's row: only from find.legend)
  friend('💫', 'legend', { kind: 'post', id: 'any' }, 'like', { x: 1.5 }),
  friend('🗝️', 'legend', { kind: 'post', id: 'saved' }, 'like', { x: 2.5 }),
  favour('🦜', 'legend', 'echo', 1),
  rule('🛡️', 'legend', 'noboss'),
  rule('🎩', 'legend', 'encore'),
  rule('🧪', 'legend', 'clone'),
];
/** Every friend in the game, in collection order */
export const FRIENDS: FriendDef[] = ROSTER.map((f) => ({ ...f, name: FRIEND_NAMES[f.id] }));
/** Works on posts of one category or layer (what a gift can hold, and an object can make more of) */
export const isLayerFriend = (f: Pick<FriendDef, 'target'>): boolean => f.target.kind === 'type' || f.target.kind === 'filter' || f.target.kind === 'rarity' || f.target.kind === 'seal';

export const FRIEND_MAP: Record<string, FriendDef> = Object.fromEntries(FRIENDS.map((f) => [f.id, f]));

/** What the UI calls it: its @name */
export const friendHandle = (f: FriendDef) => `@${f.name ?? friendBase(f.id)}`;

// ——— the same friend twice ———
// Everything about one of your friends goes by its id in your bar: what it grew, its Viral, its place, its picture lighting
// up. So a second one of the same gets an id of its own, "rule.again~2"; friendOf finds the friend it is.
const TWIN = '~';
/** The roster id of one of yours (none there: '') */
export const friendBase = (id: string | undefined) => (id ?? '').split(TWIN)[0];
/** The friend one of your ids is (undefined: the game doesn't have it) */
export const friendOf = (id: string | undefined): FriendDef => FRIEND_MAP[friendBase(id)];
/** Do you follow it (any one of it)? */
export const follows = (save: Pick<SaveData, 'friends'>, id: string) => save.friends.some((x) => friendBase(x) === friendBase(id));
/** The id it gets as it joins these: its own, or the next free one if it's there already */
export function joinId(friends: string[], id: string): string {
  const base = friendBase(id);
  let as = base;
  for (let n = 2; friends.includes(as); n++) as = `${base}${TWIN}${n}`;
  return as;
}
/** A bar where every friend has an id of its own */
export const ownIds = (friends: string[]): string[] => friends.reduce<string[]>((out, id) => [...out, out.includes(id) ? joinId([...out, ...friends], id) : id], []);

// ——— what it says: whole sentences, in its own words (the first person), made from its data ———

/** "I give +4 Dopamine", "I give ×2 Rush" */
function givesWhat(f: FriendDef): string {
  if (f.x) return f.side === 'seen' ? tr`I give ×${f.x} Dopamine` : tr`I give ×${f.x} Rush`;
  return f.side === 'seen' ? tr`I give +${f.add} Dopamine` : tr`I give +${f.add} Rush`;
}
/** Works on some posts */
function postText(t: Extract<FriendTarget, { kind: 'post' }>, give: string): string {
  switch (t.id) {
    case 'saved':
      return tr`When a post you brought back from your [save:Saves] scores, ${give}`;
    case 'any':
      return tr`When a [post:rare], [post:trending] or [post:viral] post scores, ${give}`;
    case 'fifth':
      return tr`When the last scoring post of a hit scores, ${give}`;
    case 'likes':
      return tr`When a post scores, ${give} for each time you've [like:Liked] it this run`;
    case 'firstlike':
      return tr`When a post scores and it's the 1st time you [like:Like] it this run, ${give}`;
    case 'liked5':
      return tr`When a post you've [like:Liked] ${LIKED} or more times this run scores, ${give}`;
    case 'skipped3':
      return tr`When a post you've [skip:Skipped] ${SKIPPED} or more times this run scores, ${give} and its [skip:Skips] go back to 0`;
  }
}
/** Works on some hits (the kinds as handHas counts them: a Triple friend works on a Triple-Double, Quad and Penta too) */
function hitText(has: HandHas, give: string): string {
  switch (has) {
    case 'any':
      return give;
    case 'first':
      return tr`On your 1st hit of each target, ${give}`;
    case 'last':
      return tr`On the hit that uses up your [like:Likes], ${give}`;
    case 'repeat':
      return tr`When you make a kind of hit you already made on this target, ${give}`;
    case 'twoPair':
      return tr`When you make a Double-Double or Triple-Double hit, ${give}`;
    case 'triple':
      return tr`When you make a Triple hit or better, ${give}`;
    case 'full':
      return tr`When you make a Triple-Double hit, ${give}`;
    case 'four':
      return tr`When you make a Quad hit or better, ${give}`;
    case 'five':
      return tr`When you make a Penta hit, ${give}`;
    case 'rainbow':
      return tr`When you make a hit with 3 or more categories, ${give}`;
    case 'noskips':
      return tr`When you make a hit with no [skip:Skips] left, ${give}`;
    case 'layered':
      return tr`${give} if ${LAYERED} or more posts in your feed have a rarity, filter or hashtag`;
    case 'back3':
      return tr`When ${BACK} or more posts you brought back from your [save:Saves] score in a hit, ${give}`;
  }
}
/** Gives more the more you have of something (on every hit: that's the default, so it isn't said) */
function countText(of: Exclude<NightCount, 'grown' | 'level'>, give: string): string {
  switch (of) {
    case 'skips':
      return tr`${give} for each [skip:Skip] you have left`;
    case 'insaves':
      return tr`${give} for each post in your [save:Saves]`;
    case 'savesleft':
      return tr`${give} for each [save:Save] you have left`;
    case 'bad':
      return tr`${give} for each bad post you've seen on this target`;
    case 'thin':
      return tr`${give} for each post fewer in your feed than at the start of the run`;
    case 'joined':
      return tr`${give} for each post more in your feed than at the start of the run`;
    case 'clout':
      return tr`${give} for each 👑 clout you have`;
    case 'clout5':
      return tr`${give} for every 5 👑 clout you have`;
    case 'layered':
      return tr`${give} for each post in your feed that has a rarity, filter or hashtag`;
    case 'friends':
      return tr`${give} for each friend you follow`;
    case 'uncommon':
      return tr`${give} for each Uncommon friend you follow`;
    case 'used':
      return tr`${give} for each object you've used this run`;
    case 'levels':
      return tr`${give} for each level your hits have gained`;
    case 'made':
      return tr`${give} for each time you've made the same kind of hit this run, except on Plain hits`;
  }
}
/** Changes the run itself */
function ruleText(f: FriendDef, r: FriendRule, grown?: Record<string, number>): string {
  const n = grown?.[f.id] ?? 0;
  switch (r) {
    case 'egg':
      return tr`When you beat a target, I sell for ${f.add} 👑 clout more${grown ? tr` (currently +${n * f.add!})` : ''}`;
    case 'object':
      return tr('When you beat a target, I give you a random object, if you have room');
    case 'levelup':
      return tr`When you beat a target, each hit you made, but Plain hits, has a 1 in ${Math.round(1 / BASE.friends.levelChance)} chance: its kind gains a level`;
    case 'fullpay':
      return tr`When you make a Triple-Double hit, I give you +${f.add} 👑 clout`;
    case 'growpay':
      return tr`When you beat a target, I give you +${f.add} 👑 clout, and +${f.add} more for each boss you beat while you follow me${grown ? tr` (currently +${(n + 1) * f.add!})` : ''}`;
    case 'noboss':
      return tr("While you follow me, bosses can't do anything to you");
    case 'saves':
      return tr`I give you ${f.add} more [save:Saves] on every target`;
    case 'skips':
      return tr`I give you ${f.add} more [skip:Skips] on every target`;
    case 'hands':
      return tr`I give you ${f.add! * BASE.hand.size} more [like:Likes] on every target, but you have no [save:Saves]`;
    case 'pay':
      return tr`When you beat a target, I give you +${f.add} 👑 clout`;
    case 'badpay':
      return tr`When a bad post goes by, I give you +${f.add} 👑 clout`;
    case 'again':
      return tr`When the last scoring post of a hit scores, I make it score ${BASE.friends.again} more times`;
    case 'copy':
      return tr("I do the same as the friend to my right, but you can't ask me for anything");
    case 'clean':
      return tr('On each target, I take the 1st good post you [skip:Skip] out of your feed');
    case 'thirdlike':
      return tr`When you [like:Like] a post for the 3rd time this run, I give you +${f.add} 👑 clout`;
    case 'skipup':
      return tr`When you [skip:Skip] a good post, I make it give +${f.add} Dopamine more`;
    case 'makeover':
      return tr('When you [skip:Skip] a post for the 3rd time this run, I give it a random rarity, filter or hashtag');
    case 'savedup':
      return tr`When you [skip:Skip] a good post, I make each post in your [save:Saves] give +${f.add} Dopamine more`;
    case 'backobject':
      return tr('On each target, the 1st time you [like:Like] a post you brought back from your [save:Saves], I give you a random object, if you have room');
    case 'backagain':
      return tr('When a post you brought back from your [save:Saves] scores, I make it score 1 more time');
    case 'backpay':
      return tr`When a post you brought back from your [save:Saves] scores, I give you +${f.add} 👑 clout`;
    case 'savedpay':
      return tr`When you beat a target, I give you +${f.add} 👑 clout for each post in your [save:Saves]`;
    case 'keepsaves':
      return tr('When you beat a target, I keep the posts in your [save:Saves] for the next one. They still take up your [save:Saves], and they stay out of your feed until you bring them back');
    case 'savelayer':
      return tr`When you [save:Save] a post and scroll on, there's a 1 in ${Math.round(1 / BASE.friends.saveLayerChance)} chance that I give it a random rarity, filter or hashtag`;
    case 'encore':
      return tr('When you beat a target, I give you a copy of the last object you used, if you have room');
    case 'clone':
      return tr("When you beat a target, I put a copy of the 5th post of your 1st hit, if it's a good one, in your feed");
  }
}
/** You ask it: "Twice per target, you can ask me to…" */
function favourText(f: FriendDef, id: Favour): string {
  const often = f.asks === 1 ? tr('Once') : f.asks === 2 ? tr('Twice') : tr('Three times');
  switch (id) {
    case 'swap':
      return tr`${often} per target, you can ask me to swap the next two posts`;
    case 'remove':
      return tr`${often} per target, you can ask me to remove the bad post on screen until the target ends, and undo what it did`;
    case 'unlike':
      return tr`${often} per target, you can ask me to take back your last [like:Like], if its hit hasn't scored yet`;
    case 'rush':
      return tr`${often} per target, you can ask me to give ×${f.x} Rush on your next hit`;
    case 'anycat':
      return tr`${often} per target, you can ask me to make the post on screen count as any category until the target ends`;
    case 'back':
      return tr`${often} per target, you can ask me to bring back the last post you [skip:Skipped]`;
    case 'snooze':
      return tr`${often} per target, you can ask me to move the post on screen ${SNOOZE} posts further down, without using a [skip:Skip]`;
    case 'drive':
      return tr`${often} per target, you can ask me to [skip:Skip] the next ${DRIVE} posts without using your [skip:Skips]`;
    case 'copy':
      return tr`${often} per target, you can ask me to put a copy of the post on screen next. It leaves your feed when the target ends`;
    case 'layer':
      return tr`${often} per target, you can ask me to give the post on screen a random rarity, filter or hashtag until the target ends`;
    case 'score':
      return tr`${often} per target, you can ask me to score your hit now, with the posts it has`;
    case 'better':
      return tr`${often} per target, you can ask me to make your next hit count as one kind better, up to a Penta`;
    case 'coin':
      return tr`${often} per target, you can ask me for a 50% chance of ×${f.x} Rush on your next hit. If it fails, it gets ×${COIN_BAD} Rush`;
    case 'stash':
      return tr`${often} per target, you can ask me to move your last [like:Liked] post from your hit to your [save:Saves], and give you the [like:Like] back`;
    case 'likes':
      return tr`${often} per target, you can ask me to give you ${TRADE_LIKES} [like:Likes] for ${TRADE_SKIPS} [skip:Skips]`;
    case 'trade':
      return tr`${often} per target, you can ask me to swap your last object for a random one`;
    case 'martyr':
      return tr`You can ask me to give ×${f.x} Rush on your next hit, but then I unfollow you when the target ends`;
    case 'calm':
      return tr`${often} per target, you can ask me to block the boss until your next hit scores`;
    case 'echo':
      return tr`${often} per target, you can ask me to do the same favor as the friend to my right`;
  }
}
/** It grows with each hit of its kind, and gives all of it on every hit */
function growsText(f: FriendDef, now: string): string {
  if (f.grows === 'full')
    return f.side === 'seen'
      ? tr`When you make a Triple-Double hit, I grow by +${f.add} Dopamine. I give all I've grown${now}`
      : tr`When you make a Triple-Double hit, I grow by +${f.add} Rush. I give all I've grown${now}`;
  return f.side === 'seen'
    ? tr`When you make a Triple hit or better, I grow by +${f.add} Dopamine. I give all I've grown${now}`
    : tr`When you make a Triple hit or better, I grow by +${f.add} Rush. I give all I've grown${now}`;
}

/** What it does, in token text: "When a [type:pets] post scores, I give +4 Dopamine" */
export function friendText(f: FriendDef, /** save.grown: a growing friend also says what it's at */ grown?: Record<string, number>): string {
  const t = f.target;
  if (t.kind === 'rule') return ruleText(f, t.id, grown);
  if (t.kind === 'favour') return favourText(f, t.id);
  const give = givesWhat(f);
  const n = grown?.[f.id] ?? 0;
  const at = grown ? tr` (currently +${grownAt(f, n)})` : '';
  if (f.every) return tr`On every ${f.every}th hit, ${give}${grown ? tr` (currently ${n % f.every} of ${f.every})` : ''}`;
  if (f.melts) return capital(tr`${give}, but ${f.melts} less after each hit${at}. Once I'm at 0, I unfollow you when you beat the target`);
  if (f.leaves) return capital(tr`${give}. When you beat a target, there's a 1 in ${Math.round(1 / BASE.friends.leaveChance)} chance that I unfollow you`);
  if (f.grows) return growsText(f, at);
  if (f.xStep)
    return t.kind === 'night' && t.id === 'level'
      ? tr`I give ×1 Rush, and ×${f.xStep} more for each level your hit has gained`
      : tr`I give ×1 Rush, and ×${f.xStep} more for each object you've used this run`;
  switch (t.kind) {
    case 'type':
      return tr`When a [type:${t.id}] post scores, ${give}`;
    case 'filter':
      return tr`When a [filter:${t.id}] post scores, ${give}`;
    case 'rarity':
      return tr`When a [post:${t.id}] post scores, ${give}`;
    case 'seal':
      return tr`When a [tag:${t.id}] post scores, ${give}`;
    case 'post':
      return postText(t, give);
    case 'hand':
      return capital(hitText(t.id, give));
    case 'night':
      // ('grown' is a friend that grows, above)
      return t.id === 'grown' || t.id === 'level' ? '' : capital(countText(t.id, give));
  }
}

/** What a friend that grows (or melts) is at after `n` times */
export const grownAt = (f: FriendDef, n: number) => (f.melts ? Math.max(0, (f.add ?? 0) - f.melts * n) : n * (f.add ?? 0));

// ——— scoring ———

/** Does a hand have this? `kinds`: what kind it is; `cats`: how many categories are in it (a wild one: one more) */
export function handHas(id: HandHas, kind: string, cats: number, facts: HandFacts): boolean {
  switch (id) {
    case 'any':
      return true;
    case 'first':
      return !facts.tonight.length;
    case 'repeat':
      return facts.tonight.includes(kind);
    case 'twoPair':
      return kind === 'twoPair' || kind === 'full';
    case 'triple':
      return kind === 'triple' || kind === 'full' || kind === 'four' || kind === 'five';
    case 'four':
      return kind === 'four' || kind === 'five';
    case 'full':
    case 'five':
      return kind === id;
    case 'rainbow':
      return cats >= 3;
    case 'last':
      return facts.last;
    case 'noskips':
      return facts.skips <= 0;
    case 'layered':
      return facts.layered >= LAYERED;
    case 'back3':
      return (facts.back ?? 0) >= BACK;
  }
}

/** What a `hand` or `night` friend gives this hand: +that much, or ×that much (null: nothing) */
export function handEffect(f: FriendDef, kind: string, cats: number, facts: HandFacts): { op: 'add' | 'x'; value: number } | null {
  const grew = facts.grown[f.of ?? f.id] ?? 0;
  if (f.every && (grew + 1) % f.every) return null;
  if (f.melts) return grownAt(f, grew) ? { op: 'add', value: grownAt(f, grew) } : null;
  if (f.target.kind === 'hand') return handHas(f.target.id, kind, cats, facts) ? { op: f.x ? 'x' : 'add', value: f.x ?? f.add ?? 0 } : null;
  if (f.target.kind !== 'night') return null;
  const n = f.target.id === 'grown' ? grew + (f.grows && handHas(f.grows, kind, cats, facts) ? 1 : 0) : f.target.id === 'made' ? (kind === 'none' ? 0 : (facts.made[kind] ?? 0) + 1) : f.target.id === 'level' ? (facts.level[kind] ?? 0) : facts[f.target.id];
  if (f.xStep) return n > 0 ? { op: 'x', value: Math.round((1 + n * f.xStep) * 100) / 100 } : null;
  if (f.x) return n > 0 ? { op: 'x', value: Math.round(f.x ** n * 100) / 100 } : null;
  const value = Math.max(0, n) * (f.add ?? 0);
  return value ? { op: 'add', value } : null;
}

/** One of the scorer's `hand` and `night` friends */
export const isHandFriend = (f: FriendDef) => f.target.kind === 'hand' || f.target.kind === 'night';
/** The friend behind each extra time a hand's last post scores */
export const againFriends = (friends: FriendDef[], b: Balance) => friends.filter((f) => f.target.kind === 'rule' && f.target.id === 'again').flatMap((f) => Array.from({ length: b.friends.again }, () => f));

/** The friends that make a post brought back from your saves score once more each */
export const backAgain = (friends: FriendDef[]) => withRule(friends, 'backagain');

/** The bar with every copy being the friend to its right (a copy with none to its right does nothing, nor of one you ask for favours) */
export function withCopies(friends: FriendDef[]): FriendDef[] {
  const out = friends.slice();
  for (let i = out.length - 2; i >= 0; i--) {
    const t = out[i].target;
    const right = out[i + 1];
    if (t.kind === 'rule' && t.id === 'copy' && right.target.kind !== 'favour' && !(right.target.kind === 'rule' && right.target.id === 'copy')) out[i] = { ...right, id: out[i].id, emoji: out[i].emoji, rarity: out[i].rarity, buzz: out[i].buzz, of: right.of ?? right.id };
  }
  return out;
}

const ruleSum = (friends: FriendDef[], id: FriendRule) => friends.reduce((a, f) => a + (f.target.kind === 'rule' && f.target.id === id ? f.add ?? 0 : 0), 0);
/** The balance with what your friends change about the night: saves, skips, hands */
export function withRules(b: Balance, friends: FriendDef[]): Balance {
  const saves = ruleSum(friends, 'saves');
  const skips = ruleSum(friends, 'skips');
  const hands = ruleSum(friends, 'hands');
  if (!saves && !skips && !hands) return b;
  return { ...b, start: { ...b.start, hands: b.start.hands + hands, saves: hands ? 0 : b.start.saves + saves }, sleep: { ...b.sleep, skips: b.sleep.skips + skips } };
}
/** Is there one with this rule? */
export const hasRule = (friends: FriendDef[], id: FriendRule) => friends.some((f) => f.target.kind === 'rule' && f.target.id === id);
/** Clout each of your friends pays as a hand of this kind scores, in bar order */
export const handPays = (friends: FriendDef[], kind: string): { id: string; clout: number }[] =>
  kind === 'full' ? friends.flatMap((f) => (f.target.kind === 'rule' && f.target.id === 'fullpay' ? [{ id: f.id, clout: f.add ?? 0 }] : [])) : [];

/** Your friends with this rule, in bar order */
export const withRule = (friends: FriendDef[], id: FriendRule) => friends.filter((f) => f.target.kind === 'rule' && f.target.id === id);
/** Clout each of them pays as a post you brought back from your saves scores, `times` times */
export const backPays = (friends: FriendDef[], times: number): { id: string; clout: number }[] => withRule(friends, 'backpay').map((f) => ({ id: f.id, clout: (f.add ?? 0) * times }));

/** Clout each of these friends pays as a bad post goes by, in bar order */
export const badPays = (friends: FriendDef[]): { id: string; clout: number }[] =>
  friends.flatMap((f) => (f.target.kind === 'rule' && f.target.id === 'badpay' ? [{ id: f.id, clout: f.add ?? 0 }] : []));

/** Clout each of these friends pays as a post is liked, with this like its `likes`th, in bar order */
export const likePays = (friends: FriendDef[], likes: number | undefined): { id: string; clout: number }[] =>
  likes === PAID_LIKE ? friends.flatMap((f) => (f.target.kind === 'rule' && f.target.id === 'thirdlike' ? [{ id: f.id, clout: f.add ?? 0 }] : [])) : [];

/** Clout each of your friends pays when a target is beaten, in bar order (`saved`: posts still in your saves) */
export const friendPays = (friends: FriendDef[], grown: Record<string, number> = {}, saved = 0): { id: string; clout: number }[] =>
  friends.flatMap((f) => {
    const t = f.target;
    if (t.kind !== 'rule') return [];
    const times = t.id === 'pay' ? 1 : t.id === 'growpay' ? 1 + (grown[f.of ?? f.id] ?? 0) : t.id === 'savedpay' ? saved : 0;
    const clout = (f.add ?? 0) * times;
    return clout ? [{ id: f.id, clout }] : [];
  });

export const nightClout = (...a: Parameters<typeof friendPays>) => friendPays(...a).reduce((n, p) => n + p.clout, 0);

/** What the scorer knows about a post when it asks friends */
export interface FriendPostInfo {
  /** a good post (not an ad, not a minigame): only these get friend effects */
  edited: boolean;
  /** the category it scores as (a wild card: its run's) */
  category: TypeId;
  /** you brought it back from your saves */
  saved?: boolean;
  /** it's the last post that scores of a full hand */
  fifth?: boolean;
  /** how often you've liked it this run (this time too), and skipped it */
  likes?: number;
  scrolls?: number;
}

export function friendMatches(t: FriendTarget, post: Pick<Post, 'type' | 'filter' | 'rarity' | 'seal'>, info: FriendPostInfo): boolean {
  if (!info.edited) return false;
  switch (t.kind) {
    case 'type':
      return info.category === t.id;
    case 'filter':
      return post.filter === t.id;
    case 'rarity':
      return post.rarity === t.id;
    case 'seal':
      return post.seal === t.id;
    case 'post':
      if (t.id === 'likes') return !!info.likes;
      if (t.id === 'firstlike') return info.likes === 1;
      if (t.id === 'liked5') return (info.likes ?? 0) >= LIKED;
      if (t.id === 'skipped3') return (info.scrolls ?? 0) >= SKIPPED;
      return t.id === 'fifth' ? !!info.fifth : t.id === 'saved' ? !!info.saved : post.rarity !== 'common';
    default:
      // (it works on the hand or the night)
      return false;
  }
}

/** +that much, or ×that much, that a friend gives a post it works on */
export const postEffect = (f: FriendDef, info: FriendPostInfo): number => f.x ?? (f.add ?? 0) * (f.target.id === 'likes' ? info.likes ?? 0 : 1);

/** The friends that work on this post, in bar order */
export const friendsOn = (friends: FriendDef[], post: Pick<Post, 'type' | 'filter' | 'rarity' | 'seal'>, info: FriendPostInfo): FriendDef[] =>
  friends.filter((f) => friendMatches(f.target, post, info));

// ——— the save ———

/** Your friends, in bar order (ids the game no longer has are skipped) */
export const friendsOf = (save: Pick<SaveData, 'friends' | 'buzz'>): FriendDef[] => (save.friends ?? []).map((id) => friendIn(save, id)).filter((f): f is FriendDef => !!f);
/** A friend of yours, by its id in your bar, with its own Hyped, Trending or Viral if it has one */
export const friendIn = (save: Pick<SaveData, 'buzz'>, id: string): FriendDef | undefined => {
  const f = friendOf(id);
  return f && (f.id !== id || save.buzz?.[id]) ? { ...f, id, ...(save.buzz?.[id] ? { buzz: save.buzz[id] } : {}) } : f;
};

/** What its Hyped, Trending or Viral gives every hand */
export function buzzEffect(buzz: Buzz, b: Balance): { to: 'chips' | 'mult'; op: 'add' | 'x'; value: number } {
  const g = b.friends.buzz;
  return buzz === 'rare' ? { to: 'chips', op: 'add', value: g.hyped } : buzz === 'trending' ? { to: 'mult', op: 'add', value: g.trending } : { to: 'mult', op: 'x', value: g.viral };
}
/** The same in token text: "[post:viral]: every hand ×1.5 Rush" */
export function buzzText(buzz: Buzz, b: Balance = BASE): string {
  const e = buzzEffect(buzz, b);
  return tr`[post:${buzz}]: every hit ${e.op === 'x' ? '×' : '+'}${e.value} ${e.to === 'chips' ? tr('Dopamine') : tr('Rush')}`;
}
/** Does a friend on offer come with one, and which (Talent Scout: more often) */
export function rollBuzz(save: Pick<SaveData, 'upgrades'>, b: Balance, rng: Rng): Buzz | undefined {
  const more = withSteps(b.subs.scout, save.upgrades.scout) || 1;
  const odds = b.friends.buzz.odds;
  let at = rng() / more;
  for (const id of ['viral', 'trending', 'rare'] as const) if ((at -= odds[id]) < 0) return id;
  return undefined;
}

/** What your feed is like, for the friends that look at it: posts fewer or more than at the start, and the ones with a layer */
export function feedFacts(deck: DeckCard[], b: Balance): Pick<HandFacts, 'thin' | 'joined' | 'layered'> {
  const more = deck.length - (b.deck.suits?.length ?? 4) * b.deck.perSuit - b.deck.ads;
  return { thin: Math.max(0, -more), joined: Math.max(0, more), layered: deck.filter((c) => c.rarity !== 'common' || c.filter || c.seal).length };
}

/** What the run is like as a night starts, for the friends that look at it */
export function runFacts(save: Pick<SaveData, 'deck' | 'clout' | 'grown' | 'friends' | 'handLevels' | 'used' | 'made'>, b: Balance): Omit<HandFacts, 'skips' | 'bad' | 'last' | 'tonight' | 'insaves' | 'savesleft'> {
  const friends = friendsOf(save);
  return {
    ...feedFacts(save.deck ?? [], b),
    friends: friends.length,
    uncommon: friends.filter((f) => f.rarity === 'uncommon').length,
    used: save.used ?? 0,
    levels: Object.values(save.handLevels ?? {}).reduce((a, n) => a + (n ?? 0), 0),
    level: save.handLevels ?? {},
    made: save.made ?? {},
    clout: Math.max(0, save.clout),
    clout5: Math.floor(Math.max(0, save.clout) / 5),
    grown: save.grown ?? {},
  };
}

export const friendPrice = (f: FriendDef, b: Balance) => b.friends.price[f.rarity] + (f.buzz ? b.friends.buzz.price[f.buzz] : 0);
/** What selling it gives back: a share of its price (Balatro: half), at least 1; `grown` (save.grown): an egg's nights add to it */
export const friendSellValue = (f: FriendDef, b: Balance, grown?: Record<string, number>) =>
  Math.max(1, Math.floor(discounted(friendPrice(f, b), b) * b.friends.sellShare)) + (f.target.kind === 'rule' && f.target.id === 'egg' ? (f.add ?? 0) * (grown?.[f.id] ?? 0) : 0);

/** Why this friend can't join right now (null = it can) */
export function addFriendWhy(save: Pick<SaveData, 'friends'>, id: string, b: Balance): string | null {
  if (!FRIEND_MAP[id]) return tr('Unknown friend');
  if (follows(save, id)) return tr('Already a friend');
  if (save.friends.length >= b.friends.slots) return tr('No room: sell a friend');
  return null;
}

/** How often each of these friends shows up, for its rarity. VIP List: the chance of a Rare one is `subs.vip` times what it was (their
 *  weight alone × that would be less: they'd weigh more in the total too) */
export function friendOdds(pool: FriendDef[], save: Pick<SaveData, 'upgrades'>, b: Balance): number[] {
  const odds = pool.map((f) => b.friends.weight[f.rarity]);
  const sum = (rare: boolean) => odds.reduce((a, w, i) => a + ((pool[i].rarity === 'rare') === rare ? w : 0), 0);
  const [rare, rest] = [sum(true), sum(false)];
  const times = withSteps(b.subs.vip, save.upgrades.vip);
  if (!times || !rare || !rest) return odds;
  const chance = Math.min(1, (times * rare) / (rare + rest));
  return odds.map((w, i) => (pool[i].rarity === 'rare' ? (w / rare) * chance : (w / rest) * (1 - chance)));
}
/** Friends to offer: `n` different ones out of these (they leave the list), weighted by rarity */
export function drawFriends(save: Pick<SaveData, 'upgrades'>, pool: FriendDef[], n: number, b: Balance, rng: Rng): FriendDef[] {
  const out: FriendDef[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(pool.indexOf(weightedPick(rng, pool, friendOdds(pool, save, b))), 1)[0]);
  return out;
}
/** The friends the shop can offer: not the ones you have */
export const friendPool = (save: Pick<SaveData, 'friends'>, b: Balance): FriendDef[] => FRIENDS.filter((f) => !follows(save, f.id) && b.friends.weight[f.rarity] > 0);

/** Adds a friend at the end of the bar (unchanged if it can't join) */
export function addFriend<S extends Pick<SaveData, 'friends' | 'buzz'>>(save: S, id: string, b: Balance, buzz?: Buzz): S {
  return addFriendWhy(save, id, b) ? save : join(save, id, buzz);
}
/** It joins, whatever the rules say about it */
export function join<S extends Pick<SaveData, 'friends' | 'buzz'>>(save: S, id: string, buzz?: Buzz): S {
  const as = joinId(save.friends, id);
  return withBuzz({ ...save, friends: [...save.friends, as] }, as, buzz);
}
/** The friend that just joined is this (none: what one of the same name had before it left is forgotten) */
export function withBuzz<S extends Pick<SaveData, 'buzz'>>(save: S, id: string, buzz?: Buzz): S {
  if (save.buzz?.[id] === buzz) return save;
  const { [id]: _, ...rest } = save.buzz ?? {};
  return { ...save, buzz: buzz ? { ...rest, [id]: buzz } : rest };
}

/** Sells the friend at `index`: it leaves the bar and pays its sell value in clout */
export function sellFriend<S extends Pick<SaveData, 'friends' | 'clout' | 'grown' | 'buzz'>>(save: S, index: number, b: Balance): S {
  const f = friendIn(save, save.friends[index]);
  if (!f) return save;
  // (what it grew goes with it)
  const { [f.id]: _, ...grown } = save.grown ?? {};
  return { ...save, ...(save.grown ? { grown } : {}), friends: save.friends.filter((_, i) => i !== index), clout: save.clout + friendSellValue(f, b, save.grown) };
}

/** Moves a friend in the bar (bar order is scoring order) */
export function moveFriend<S extends Pick<SaveData, 'friends'>>(save: S, from: number, to: number): S {
  if (from === to || from < 0 || to < 0 || from >= save.friends.length || to >= save.friends.length) return save;
  const next = [...save.friends];
  const [f] = next.splice(from, 1);
  next.splice(to, 0, f);
  return { ...save, friends: next };
}
