import type { HandScore, Pot } from './hands';
import type { BadKind } from './deck';
import type { Difficulty } from './balance';

export type TypeId = 'pets' | 'fitness' | 'food' | 'travel' | 'ads';

export type TagId =
  | 'funny'
  | 'cute'
  | 'wholesome'
  | 'aesthetic'
  | 'cozy'
  | 'chaos'
  | 'spicy'
  | 'relatable'
  | 'satisfying'
  | 'motivation'
  | 'trending'
  | 'nostalgia'
  | 'duet'
  // one exclusive tag per category
  | 'floof'
  | 'yummy'
  | 'wanderlust'
  | 'sponsored'
  | 'gains';

export type PostKind = 'text' | 'photo' | 'video';
/**
 * A post's rarity (Balatro's editions), on the hand it scores in (Chips × Mult): Hyped (id rare; Foil) +chips,
 * Trending (Holographic) +Mult, Viral (Polychrome) ×Mult. A post has one; better ones replace it (common < rare < trending < viral).
 */
export type Rarity = 'common' | 'rare' | 'trending' | 'viral';
/** A friend's own Hyped, Trending or Viral (friends.ts) */
export type Buzz = Exclude<Rarity, 'common'>;
/** How a night ends: target: you reached it · hands: your last hand scored · asleep: (old; the fuzz) you fell asleep */
export type NightEnd = 'asleep' | 'hands' | 'target';

export type ComboMatch = { kind: 'type'; id: TypeId } | { kind: 'tag'; id: TagId };

export interface Combo {
  match: ComboMatch;
  /** Multiplier on the matching post (1 = none) */
  mult: number;
  /** Flat 🧠 added to the matching post's Seen value (0 = none) */
  add?: number;
  /** How many upcoming posts it waits for (1 = strictly the next one) */
  window: number;
  /** "The next [X] post": waits (tonight) until a post of that category shows up, however long that takes, then it's used up */
  untilHit?: boolean;
}

export interface ActiveCombo extends Combo {
  key: string;
  remaining: number;
  sourceEmoji: string;
}

/** One line of a post's value breakdown: "+2 · 📸 Snappy", "×2 · Rare"… */
export interface Step {
  source: string;
  /** change in 🧠 this step caused */
  delta: number;
  /** set when the step was a multiplier */
  mult?: number;
}

/** A temporary bonus for one night (from skip rewards or event actions). */
export interface NightBuff {
  source: string;
  type?: TypeId;
  /** Added to the base Seen value of matching posts */
  seenAdd?: number;
  likes?: number;
  /** a friend's effect, for that one night (a gift from the shop: friends.ts id) */
  friend?: string;
  /** …on this category's posts only (the girl who gave it works for that category) */
  onlyType?: TypeId;
}

/** Major bosses, then minor (easier) ones */
export type MajorBossId = 'shadowban' | 'nofilter' | 'ghosted' | 'repost' | 'flopera' | 'earlynight';
export type MinorBossId = 'badsignal' | 'coldstart' | 'adbreak' | 'sorethumb' | 'loweffort';
export type BossId = MajorBossId | MinorBossId;
export type BossTier = 'minor' | 'major';
export type DayRecord = 'played' | 'skipped';

export interface Channel {
  id: string;
  handle: string;
  type: TypeId;
  avatar: string;
  signatureTags: TagId[];
}

/**
 * One post of your deck (deck.ts): what the post IS. Everything else (channel, caption, values, the combo
 * on its like) is rolled when it's shown.
 */
/** Tonight's pictures, decided when the night starts: each category's picture ids in tonight's order (postArt.ts) */
export type NightArt = Partial<Record<TypeId, string[]>>;

export interface DeckCard {
  id: string;
  type: TypeId;
  rarity: Rarity;
  /** Its seal (a hashtag, Balatro style), at most one */
  seal?: SealId;
  /** Its filter (Balatro's Enhancements), at most one */
  filter?: FilterId;
  /**
   * Its own picture, kept for the rest of the run: the one it showed when it got its first layer (a picture id,
   * <girl>-<n>: artIds.generated). None: a plain post, a new picture from tonight's pile every time.
   */
  pic?: string;
  /** Extra dopamine it gives for the rest of the run (an object: glow-up) */
  bonus?: number;
  /** How many times you've liked it this run, and scrolled it away (a skip: not saved, not a bad post) */
  likes?: number;
  scrolls?: number;
}

/**
 * Seals: hashtags that work like Balatro's seals (deck.ts → SEALS). One per post, on the hand it scores in.
 *   relatable  (Red)     it scores 1 extra time
 *   motivation (Gold)    clout for the shop when it scores
 *   duet       (Purple)  scrolling past it gives a random object
 */
export type SealId = 'relatable' | 'motivation' | 'duet';

/**
 * Filters (Balatro's Enhancements): one per post (deck.ts → FILTERS; numbers in balance.filters), on its hand.
 *   bw         (Wild)   any category (the picture turns into a grey manga panel)
 *   goldhour   (Glass)  ×Mult, and it may wear off (warm golden light)
 *   sparkle    (Lucky)  a chance of +Mult, a smaller one of clout (twinkling sparkles)
 */
export type FilterId = 'bw' | 'goldhour' | 'sparkle';

export interface Post {
  id: string;
  index: number;
  channelId: string;
  user: string;
  avatar: string;
  type: TypeId;
  kind: PostKind;
  tags: TagId[];
  caption: string;
  emoji: string;
  colors: [string, string];
  rarity: Rarity;
  /** Which deal of tonight's feed it is (its place, but for posts put back into the feed) */
  slot?: number;
  /** It's in your saves */
  saved?: boolean;
  /** You brought it back from your saves */
  fromSaves?: boolean;
  /** You scrolled past it */
  skipped?: boolean;
  /** its Seen: the chips it adds to its hand (an ad's is negative: it costs right away) */
  viewReward: number;
  /** its Like: the Mult it adds to its hand when liked */
  likeReward: number;
  /** Values before any modifier, and what changed them (shown in the post's breakdown) */
  baseView: number;
  baseLike: number;
  viewSteps: Step[];
  likeSteps: Step[];
  sleepDelta: number;
  /** Sleepiness scrolling past it costs (all modifiers included) */
  sleepGain?: number;
  combo: Combo | null;
  /** Active combos that landed on this post when it was seen */
  hitCombos?: Combo[];
  /** Combo that starts when the post is seen (rare; from effects with seenComboChance) */
  seenCombo?: Combo | null;
  /** Combo multiplier that landed on this post when it was seen */
  boost: number;
  /** What the post itself gives (its base plus its category's post upgrades): what the effects box shows.
   *  Combos and bosses change what you actually get, but aren't shown on the post. */
  ownView?: number;
  ownLike?: number;
  /** Playable ad: a minigame instead of a Seen value */
  playable?: PlayableAd;
  seen: boolean;
  liked: boolean;
  /** The deck card this post was dealt from (none: an interruption, or a night without a deck) */
  card?: string;
  /** A bad post (type ads): which kind (deck.ts → BAD_POSTS; none: an Ad) */
  bad?: BadKind;
  /** Its seal (from its deck card) */
  seal?: SealId;
  /** Its filter (from its deck card) */
  filter?: FilterId;
  /** Its picture (<girl>-<n>, postArt.ts): its card's own, or its slot in tonight's pile. None: the plain gradient */
  pic?: string;
  /** The girl whose picture it is: her post (her account, her caption for that picture) */
  girl?: string;
  /** Sparkle: what the luck gave when it was seen */
  sparkled?: { mult?: boolean; clout?: number };
  /** Seen streak: seen as the Nth post of its category in a row (missing = no streak) */
  streak?: number;
  /** Like streak: liking it makes it the Nth like of its category in a row (already in its Like value; missing = no streak) */
  likeStreak?: number;
}

export interface Upgrades {
  likes: number;
  coffee: number;
  /** Reveal: +1 upcoming post revealed per level */
  foresee: number;
  /** VIP List: Rare friends show up more often, in the shop and in Friend packs */
  vip: number;
  /** Talent Scout: friends come Hyped, Trending or Viral more often */
  scout: number;
}
export type UpgradeId = keyof Upgrades;

export interface Stats {
  nights: number;
  postsSeen: number;
  likes: number;
  combos: number;
  /** Seen hands scored this run */
  hands?: number;
  fellAsleep: number;
  bestNight: number;
}

/** 'phone' = Account upgrades (shown as "Account"); 'category' = category upgrades */
export type ShopOfferKind = 'phone' | 'category';
export interface ShopOffer {
  id: string;
  kind: ShopOfferKind;
  /** UpgradeId | `${TypeId}:${1|-1}` | `${TypeId}:see|like` */
  key: string;
  sold: boolean;
}
export interface PackOffer {
  id: string;
  packId: string;
  sold: boolean;
}
/** An object pack's size: use 1 of 3 objects, 1 of 5 or 2 of 5 (balance `objects.packs.sizes`) */
export type ObjectPackSize = '1of3' | '1of5' | '2of5';
/** objects: like the shop's row · hands: a level for a kind of hand · dark: strong, found nowhere else · friends: friends to follow · posts: new posts for your feed (objectPack.ts) */
export type ObjectPackKind = 'objects' | 'hands' | 'dark' | 'friends' | 'posts';
/** An object pack for sale in the "Amazin' offer" row (objectPack.ts) */
export interface ObjectPackOffer {
  id: string;
  size: ObjectPackSize;
  /** (none: objects) */
  kind?: ObjectPackKind;
  sold: boolean;
}
/** An object pack you opened: its objects and the posts it drew, until you've used its picks or skipped */
export interface OpenObjectPack {
  id: string;
  size: ObjectPackSize;
  kind?: ObjectPackKind;
  /** objects.ts ids, in the order shown (a friend pack: friends.ts ids; a feed pack: its cards' ids) */
  objects: string[];
  /** a feed pack: the new posts, in the order shown */
  cards?: DeckCard[];
  /** a friend pack: the friends that come Hyped, Trending or Viral */
  buzz?: Record<string, Buzz>;
  /** the deck cards drawn from your feed (their ids), in the order shown */
  posts: string[];
  /** the objects used so far (indices in `objects`) */
  used: number[];
  /** the posts the last use changed (their ids) */
  changed: string[];
}
/** A friend for sale in the shop's Friends stage (friendShop.ts) */
export interface FriendOffer {
  id: string;
  /** friends.ts id */
  friend: string;
  /** it comes Hyped, Trending or Viral */
  buzz?: Buzz;
  sold: boolean;
}
/** An object for sale in the shop's suggestions (objects.ts) */
export interface ObjectOffer {
  id: string;
  /** objects.ts id */
  object: string;
  sold: boolean;
}
export interface ShopState {
  day: number;
  rerolls: number;
  offers: ShopOffer[];
  packs: PackOffer[];
  /** Stage 1, Friends: the friends on offer (missing in saves from before the stages) */
  friends?: FriendOffer[];
  /** the objects among the suggestions (missing in saves from before objects) */
  objects?: ObjectOffer[];
  /** "Amazin' offer": the object packs on offer (missing in saves from before them) */
  objectPacks?: ObjectPackOffer[];
  /** how many times "New set" was bought this morning */
  friendSets?: number;
  /** the stage on screen: Friends first, then the Gift, then the old shop grid (missing = Friends) */
  stage?: ShopStage;
  /** Stage 2, Gift: the boxes on offer this morning (giftShop.ts) */
  gift?: GiftState;
}
export type ShopStage = 'friends' | 'gift' | 'shop';
/** A wrapped box: inside, a friend's effect for your next night */
export interface GiftBox {
  id: string;
  /** friends.ts id: whose effect it holds */
  friend: string;
  /** on this category's posts only: the category of the girl who brought it */
  type: TypeId;
  opened: boolean;
}
export interface GiftState {
  boxes: GiftBox[];
  /** how many you've opened this morning (the first is free) */
  opened: number;
  /** which of the 3 answers you sent to her "good morning" (missing: not answered yet: she waits) */
  reply?: number;
  /** you double-tapped her selfie */
  liked?: boolean;
}

export interface MetaStats {
  runs: number;
  bestDay: number;
  bestNight: number;
  lifetimeDopamine: number;
}

/** A post forced by a deck card: anything left out is rolled as usual */
export interface PostSpec {
  type?: TypeId;
  rarity?: Rarity;
  /** null = no combo; leave out to roll */
  combo?: Combo | null;
  /** A playable ad with this minigame */
  playable?: string;
  /** Base values (before rarity) */
  view?: number;
  like?: number;
  /** Tags (a deck card's: its seal or none) instead of rolled ones */
  tags?: TagId[];
  /** A deck card's seal */
  seal?: SealId;
  /** A deck card's filter */
  filter?: FilterId;
  /** Dealt from this deck card: the rest (combo, seen-combo, values) is rolled as for any post */
  card?: string;
}

export type FriendNews = { friend: string; left?: true; object?: string; /** the category of the post it copied */ post?: TypeId; level?: import('./hands').HandId };

export interface SaveData {
  /** 8: friends and items removed (clean start); 7: the friends / items roster emptied; 6: the cleanup (no apps, shares,
   *  saves, battery, old categories); 5: clout; 4: the deck. Older saves start a new run */
  version: 8;
  /** Your deck (deck.ts): the posts every night deals, shuffled */
  deck: DeckCard[];
  /** Practice (main menu → Try an event): this location event happens on the first post */
  practiceEvent?: string;
  seed: number;
  day: number;
  difficulty: Difficulty;
  /** Where this run happens (bed, bathroom, bus…); missing on old saves = bed. See locations.ts */
  location?: import('./locations').LocationId;
  /** Who you play as (characters.ts ids); missing on old saves = Freya */
  character?: string;
  /** Whose posts your feed shows (Settings); missing = the girls' */
  feed?: import('./characters').Feed;
  /** Your friends (friends.ts ids, their aliases), in bar order: the order they score in */
  friends: string[];
  /** How often each growing friend grew (friends.ts `grows`), by its id */
  grown?: Record<string, number>;
  /** Objects used this run, and the last one (not copy.last itself) */
  used?: number;
  lastObject?: string;
  /** How often each kind of hand was made this run */
  made?: Partial<Record<import('./hands').HandId, number>>;
  /** Your friends that are Hyped, Trending or Viral, by id (set as one joins: friends.ts addFriend) */
  buzz?: Record<string, Buzz>;
  /** Friend slots gained with slot.friend */
  extraSlots?: number;
  /** Levels each kind of hand has gained (0 or missing: none) */
  handLevels?: Partial<Record<import('./hands').HandId, number>>;
  /** Your objects (objects.ts ids): one use each, at night, on the post on screen. Missing on older saves = none */
  objects?: string[];
  /** Clout: the shop's money (earned when you pass a night; dopamine is only the night's score) */
  clout: number;
  /** What the last night paid in clout, line by line (the summary shows it) */
  /** clout hands and bad posts have paid into `clout` on this day (engine.ts paySeals): a night played again doesn't pay it twice */
  sealPaid?: { day: number; clout: number };
  lastPayout?: { night: number; likes: number; interest: number; filters?: number; friends?: number; total: number; /** a boss's friend (engine.ts bossFind); clout: there was no room, it paid this */ found?: { friend: string; clout: number }; /** what your friends did after the night (friends.ts): one left, brought an object, a kind of hand gained a level */ news?: FriendNews[] };
  lifetimeDopamine: number;
  upgrades: Upgrades;
  /** Category upgrade levels: bonus 🧠 when a post of that category is SEEN */
  catSeen: Record<TypeId, number>;
  /** Category upgrade levels: bonus 🧠 when a post of that category is LIKED */
  catLike: Record<TypeId, number>;
  /** Sleepiness you start the next night with */
  sleepPct: number;
  shop: ShopState | null;
  /** a bought pack whose cards you haven't finished picking */
  openPack?: import('./shop').OpenPack | null;
  /** an object pack you opened and haven't finished (objectPack.ts) */
  objectPack?: OpenObjectPack | null;
  /** Buffs waiting for the next night you play */
  nextNightBuffs: NightBuff[];
  /** The run's major bosses, in order */
  bossOrder: BossId[];
  /** What happened on each past night of this run */
  history: DayRecord[];
  runWon: boolean;
  /** Totals per category since the last boss — used by some bosses */
  weekSeen: Partial<Record<TypeId, number>>;
  weekLiked: Partial<Record<TypeId, number>>;
  /** (old: a setting for where account upgrades come from; they're always vouchers now) */
  upgradeMode?: 'packs' | 'vouchers';
  /** The voucher (account upgrade) on offer: rolled once a round, kept until bought. `week`: its round */
  vouchers?: { week: number; offers: ShopOffer[] };
  /** Seen / liked by category over the whole run (for "most seen…" effects later) */
  runCounts?: RunCounts;
  stats: Stats;
  firstNightDone: boolean;
  /** Set when a night's target was missed */
  runOver: boolean;
  meta: MetaStats;
}

export interface NightState {
  seed: number;
  day: number;
  sleepiness: number;
  /** Hands you can still score tonight (the one you're filling included) */
  handsLeft: number;
  earned: number;
  /** posts[index] is on screen; posts[index + 1] is the pre-generated next one */
  posts: Post[];
  /** Whose posts tonight's feed shows (SaveData.feed) */
  feed?: import('./characters').Feed;
  /** Tonight's pictures, decided at the start (postArt.ts planNightArt): which girl's picture each post shows */
  art?: NightArt;
  index: number;
  seenCount: number;
  likedCount: number;
  comboHits: number;
  typeSeen: Partial<Record<TypeId, number>>;
  activeCombos: ActiveCombo[];
  bestPost: { caption: string; emoji: string; amount: number } | null;
  ended: NightEnd | null;
  target: number;
  revivesLeft: number;
  /** Tonight's location event: which one, the post it starts on, how it went, and the gift it gave (won) */
  locEvent?: { id: string; at: number; result?: 'won' | 'lost'; gift?: { pack?: string } };
  /** Free packs won tonight that haven't been opened yet (they open as soon as nothing else is on screen) */
  pendingPacks?: { id: string; packId: string }[];
  /** Free packs won tonight (gives each one its own id) */
  packSeq?: number;
  /** Feed indices of tonight's playable ads (older saved nights have none) */
  playableSlots?: number[];
  /** Seconds the night has been running (for the time ramp) */
  elapsed: number;
  buffs: NightBuff[];
  boss: BossId | null;
  /** The category tonight's boss has banned (it scores nothing) */
  banned?: TypeId;
  typeLiked: Partial<Record<TypeId, number>>;
  /** Run changes earned tonight (category / feed levels): already active, saved when the night is banked */
  runDelta: RunDelta;
  /** What event triggers did tonight (newest last, capped) */
  eventLog: EventLogEntry[];
  /** Event actions applied tonight (safety cap) */
  eventActions: number;
  /** Events dispatched tonight (seeds each event's dice) */
  eventSeq: number;
  /** Combos started by event actions tonight (unique keys) */
  comboSeq?: number;
  /** Tonight's copy of your deck (saved when the night is banked). None: the old random feed */
  deck?: DeckCard[];
  /** Clout paid right away tonight: hands that scored (#motivation, a friend), bad posts seen (a friend) (engine.ts paySeals) */
  sealBank?: number;
  /** Tonight's streak: posts of the same category seen in a row (an ad resets it; promos and playable ads don't count) */
  streak?: { type: TypeId; count: number };
  /** Tonight's like streak: likes of the same category in a row (liking another category resets it) */
  likeStreak?: { type: TypeId; count: number };
  /** Clout filters gave tonight (Sparkle) */
  filterClout?: number;
  /** The hand you're filling (hands.ts): the posts liked since the last one scored; and the hands scored so far */
  pot?: Pot;
  /** The posts you saved for later */
  saved?: Post[];
  /** How many saves you've used tonight (balance.start.saves in all: bringing one back doesn't give it back) */
  savesUsed?: number;
  /** How many posts were put back into the feed (they aren't deals of the deck) */
  putBack?: number;
  /** Posts you scrolled past */
  skipped?: number;
  hands?: HandScore[];
  /** Rage bait: how many good posts you still can't like (the one on screen included) */
  noLikes?: number;
  /** How often each growing friend grew tonight (kept when the night is banked) */
  grown?: Record<string, number>;
  /** Deck cards objects made tonight: they come right after the post they were made from (deck.ts ADDED_SLOT), and join your
   * feed when the night ends (tonight's order stays) */
  added?: DeckCard[];
  /** Deck cards an object deleted tonight: gone from the screen at once, from your feed when the night ends (tonight's order stays) */
  deleted?: string[];
  /** Deck cards whose filter wore off tonight (Gold Hour): they lose it when the night ends */
  faded?: string[];
  /** The deck card of your first hand's 5th post */
  fifth?: string;
}

/** Permanent changes earned during a night (from event actions). */
export interface RunDelta {
  catSeen?: Partial<Record<TypeId, number>>;
  catLike?: Partial<Record<TypeId, number>>;
}

export interface EventLogEntry {
  /** Who did it: "😵 Ghosted", "#motivation" */
  source: string;
  /** Token text of what it did */
  text: string;
  /** seenCount when it happened */
  at: number;
}

export interface NightResult {
  /** the deck card of your first hand's 5th post (rule.clone copies it) */
  fifth?: string;
  day: number;
  reason: NightEnd;
  /** sleepiness when the night ended */
  sleepiness: number;
  earned: number;
  /** the dopamine above tonight's target (since clout it no longer goes to the shop) */
  banked?: number;
  total: number;
  postsSeen: number;
  liked: number;
  comboHits: number;
  /** Seen hands scored tonight (incl. the ones the night's end scored) */
  hands?: HandScore[];
  bestPost: NightState['bestPost'];
  target: number;
  passed: boolean;
  boss: BossId | null;
  typeSeen: Partial<Record<TypeId, number>>;
  typeLiked: Partial<Record<TypeId, number>>;
  runDelta: RunDelta;
  /** 🧠 effects add when the night ends (already in earned / total), by source */
  endBonus?: { source: string; amount: number }[];
  /** The deck as the night left it */
  deck?: DeckCard[];
  /** Clout tonight's hands and bad posts paid: in your clout since then (engine.ts paySeals) */
  sealBank?: number;
  /** Hands you didn't use (each pays clout) */
  handsLeft?: number;
  /** Clout filters gave tonight (Sparkle) */
  filterClout?: number;
  /** Clout your friends pay for the night */
  friendClout?: number;
  /** How often each growing friend grew tonight */
  grown?: Record<string, number>;
}

/** A rolled Play / Lose effect: what it does and how it reads */
export type PlayableRoll = { kind: 'dopamine' | 'sleep' | 'likes'; amount: number };

export interface PlayableAd {
  /** minigame id (see minigames.ts) */
  game: string;
  /** what playing gives (win or lose) */
  play: PlayableRoll;
  /** what losing costs */
  lose: PlayableRoll;
  /** set once played */
  result?: 'won' | 'lost';
}

export interface RunCounts {
  seen: Partial<Record<TypeId, number>>;
  liked: Partial<Record<TypeId, number>>;
}
