import type { Difficulty } from './balance';

export type TypeId =
  | 'pets'
  | 'memes'
  | 'food'
  | 'travel'
  | 'friends'
  | 'drama'
  | 'news'
  | 'ads'
  | 'crypto'
  | 'asmr'
  | 'ex'
  | 'fitness';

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
  // one exclusive tag per category
  | 'floof'
  | 'brainrot'
  | 'yummy'
  | 'wanderlust'
  | 'besties'
  | 'tea'
  | 'breaking'
  | 'sponsored'
  | 'tothemoon'
  | 'tingles'
  | 'situationship'
  | 'gains';

export type PostKind = 'text' | 'photo' | 'video';
/**
 * A post's edition (Balatro style), on 🧠 = Points × Mult: Rare (Foil) +Points, Trending (Holographic) +Mult,
 * Viral (Polychrome) ×Mult applied last. A post has one; better ones replace it (common < rare < trending < viral).
 */
export type Rarity = 'common' | 'rare' | 'trending' | 'viral';
export type NightEnd = 'asleep' | 'battery';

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

/**
 * A post's bonus: what sharing it gives (every post), or the extra a like gives (some posts).
 *   dopamine  +🧠
 *   sleep     −sleepiness
 *   next      "The next [X] post: Mult ×2 / +10 🧠" (waits until a post of that category shows up tonight); shares also give a little 🧠
 *   item      a free item (goes to your bag)
 *   pack      a free pack (opens right away, like in the shop)
 * 'combo' / 'battery' / 'likes' are retired: only old saved posts still carry them.
 */
export type BonusKind = 'dopamine' | 'sleep' | 'next' | 'item' | 'pack';
export type ShareKind = BonusKind | 'combo' | 'battery' | 'likes';
export interface ShareEffect {
  kind: ShareKind;
  /** 🧠 you get right away (dopamine and next shares; old combo shares) */
  brains?: number;
  /** 🧠 for dopamine, sleepiness removed for sleep; (old: % battery, likes, the combo's Mult) */
  amount: number;
  /** next: the category, and its Mult or flat 🧠 */
  next?: { type: TypeId; mult?: number; add?: number };
  /** item: the item key */
  item?: string;
  /** pack: the pack id (shop.ts PACKS) */
  pack?: string;
  /** A second bonus on top (rare / viral posts, sometimes) */
  also?: ShareEffect;
}

/** One line of a post's value breakdown: "+2 · 📸 Snappy", "×2 · Rare"… */
export interface Step {
  source: string;
  /** change in 🧠 this step caused */
  delta: number;
  /** set when the step was a multiplier */
  mult?: number;
}

/** A temporary bonus for one night (from items, skip rewards or event actions). */
export interface NightBuff {
  source: string;
  type?: TypeId;
  /** Added to the base Seen value of matching posts */
  seenAdd?: number;
  /** Multiplies how often `type` shows up tonight (1.5 = +50%) */
  weightMult?: number;
  likes?: number;
  reports?: number;
  batteryPct?: number;
}

/** Sunday (major) bosses, then Saturday (minor, easier) bosses */
export type MajorBossId = 'muted' | 'lowpower' | 'burnout' | 'fatigue' | 'overexposed';
export type MinorBossId = 'adbreak' | 'lateshift' | 'slump' | 'dimscreen' | 'quietchat';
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
export interface DeckCard {
  id: string;
  type: TypeId;
  rarity: Rarity;
  /** Its seal (a hashtag, Balatro style), at most one; from seal items */
  seal?: SealId;
  /** Its filter (Balatro's Enhancements), at most one; from filter items */
  filter?: FilterId;
}

/**
 * Seals: hashtags that work like Balatro's seals (deck.ts → SEALS). One per post, from feed items.
 *   relatable  (Red)     its Seen counts twice
 *   motivation (Gold)    liking it banks +🧠 straight to the shop
 *   cozy       (Blue)    the night ends on it: its category gets +1 post level
 *   chaos      (Purple)  scrolled past without a like: a chance of a random feed item
 */
export type SealId = 'relatable' | 'motivation' | 'cozy' | 'chaos';

/**
 * Filters (Balatro's Enhancements): one per post, from filter items (deck.ts → FILTERS; numbers in balance.filters).
 *   sharpen    (Bonus)  +Points                     saturate  (Mult)   +Mult
 *   crossover  (Wild)   counts as every category     flash     (Glass)  ×Mult, may be deleted after tonight
 *   spotlight  (Steel)  ×Mult on the posts just before it
 *   bw         (Stone)  +Points, no category         goldhour  (Gold)   clout if the night ends before you reach it
 *   sparkle    (Lucky)  a chance of +Mult, a smaller one of clout
 */
export type FilterId = 'sharpen' | 'saturate' | 'crossover' | 'flash' | 'spotlight' | 'bw' | 'goldhour' | 'sparkle';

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
  viewReward: number;
  likeReward: number;
  /** Values before any modifier, and what changed them (shown in the post's breakdown) */
  baseView: number;
  baseLike: number;
  viewSteps: Step[];
  likeSteps: Step[];
  sleepDelta: number;
  /** Sleepiness this post added when it was seen (all modifiers included) */
  sleepGain?: number;
  combo: Combo | null;
  /** Active combos that landed on this post when it was seen */
  hitCombos?: Combo[];
  /** Combo that starts when the post is seen (rare; from friends) */
  seenCombo?: Combo | null;
  /** Combo multiplier that landed on this post when it was seen */
  boost: number;
  /** What the post itself gives (base × rarity, plus its category's post upgrades): what the effects box shows.
   *  Friends, apps, combos, items and bosses change what you actually get, but aren't shown on the post. */
  ownView?: number;
  ownLike?: number;
  /** 🧠 a share adds from its category's post upgrades */
  shareUp?: number;
  /** Rewards as generated, before seeing it (a saved post coming back starts from these) */
  gen?: { viewReward: number; likeReward: number; viewSteps: Step[]; likeSteps: Step[] };
  /** Id of the followed account this post comes from (null = not followed) */
  fromFollowed: string | null;
  /** Promoted app: installing it plays a real rewarded ad */
  appAd?: string;
  /** Playable ad: a minigame instead of a Seen value */
  playable?: PlayableAd;
  /** Bonus for sharing this post with a friend of its category */
  share: ShareEffect | null;
  /** Extra a like gives on top of its 🧠 (some posts; never with a combo) */
  likeBonus?: ShareEffect | null;
  shared: boolean;
  seen: boolean;
  liked: boolean;
  reported: boolean;
  saved: boolean;
  /** A post you saved last night, back in the feed */
  comeback?: boolean;
  /** The deck card this post was dealt from (none: an interruption, or a night without a deck) */
  card?: string;
  /** Its seal (from its deck card) */
  seal?: SealId;
  /** Its filter (from its deck card) */
  filter?: FilterId;
  /** Sparkle: what the luck gave when it was seen */
  sparkled?: { mult?: boolean; clout?: number };
  /** Flash: it'll be deleted from your feed when the night is banked */
  flashGone?: boolean;
  /** #chaos: already rolled when you scrolled past it */
  chaosDone?: boolean;
  /** Seen streak: seen as the Nth post of its category in a row (missing = no streak) */
  streak?: number;
  /** Like streak: liking it makes it the Nth like of its category in a row (already in its Like value; missing = no streak) */
  likeStreak?: number;
}

export interface Upgrades {
  battery: number;
  likes: number;
  reports: number;
  follows: number;
  saves: number;
  coffee: number;
  algorithm: number;
  adblock: number;
  /** Reveal: +1 upcoming post revealed per level */
  foresee: number;
}
export type UpgradeId = keyof Upgrades;

export interface Stats {
  nights: number;
  postsSeen: number;
  likes: number;
  reports: number;
  follows: number;
  saves: number;
  combos: number;
  fellAsleep: number;
  phoneDied: number;
  bestNight: number;
}

export type AppRarity = 'common' | 'uncommon' | 'rare';

/** 'phone' = Account upgrades (shown as "Account"); 'category' = category upgrades */
export type ShopOfferKind = 'phone' | 'feed' | 'category' | 'friends' | 'items';
export interface ShopOffer {
  id: string;
  kind: ShopOfferKind;
  /** UpgradeId | `${TypeId}:${1|-1}` | `${TypeId}:see|like` | friend id | item key */
  key: string;
  sold: boolean;
}
export interface PackOffer {
  id: string;
  packId: string;
  sold: boolean;
}
export interface ShopState {
  day: number;
  rerolls: number;
  offers: ShopOffer[];
  packs: PackOffer[];
}

export interface MetaStats {
  runs: number;
  bestDay: number;
  bestNight: number;
  lifetimeDopamine: number;
}

/** A scripted post (demo): anything left out is rolled as usual */
export interface PostSpec {
  type?: TypeId;
  rarity?: Rarity;
  /** null = no combo; leave out to roll */
  combo?: Combo | null;
  /** null = no share bonus; leave out to roll */
  share?: BonusKind | null;
  /** null = no like extra; leave out to roll */
  likeBonus?: BonusKind | null;
  /** A promoted-app post for this app */
  appAd?: string;
  /** A playable ad with this minigame */
  playable?: string;
  /** From one of your followed accounts of this category */
  followed?: boolean;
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

/** The guided demo's overrides (never in a real save). */
export interface DemoConfig {
  /** Bosses by night */
  bosses: Partial<Record<number, BossId>>;
  /** Targets by night */
  targets: Partial<Record<number, number>>;
  /** Extra share charges every night */
  extraShares: number;
  /** The night whose feed starts with `script` */
  scriptDay: number;
  script: PostSpec[];
  /** Fixed shop for a morning */
  shop?: ShopState;
  /** Saved posts always come back on the script night, on this slot */
  comebackSlot?: number;
}

export interface SaveData {
  /** 5: clout (the shop's money) apart from dopamine; 4: the deck redesign. Older saves start a new run */
  version: 5;
  /** Your deck (deck.ts): the posts every night deals, shuffled */
  deck: DeckCard[];
  /** Set only in the guided demo */
  demo?: DemoConfig;
  /** Practice (main menu → Try an event): this location event happens on the first post */
  practiceEvent?: string;
  seed: number;
  day: number;
  difficulty: Difficulty;
  /** Where this run happens (bed, bathroom, bus…); missing on old saves = bed. See locations.ts */
  location?: import('./locations').LocationId;
  /** Clout: the shop's money (earned when you pass a night; dopamine is only the night's score) */
  clout: number;
  /** What the last night paid in clout, line by line (the summary shows it) */
  lastPayout?: { night: number; likes: number; interest: number; seals: number; filters?: number; total: number };
  lifetimeDopamine: number;
  upgrades: Upgrades;
  /** Shop "show more / less": −max..+max */
  typeBias: Record<TypeId, number>;
  /** Category upgrade levels: bonus 🧠 when a post of that category is SEEN */
  catSeen: Record<TypeId, number>;
  /** Category upgrade levels: bonus 🧠 when a post of that category is LIKED */
  catLike: Record<TypeId, number>;
  /** Report suppression, 0.1..1, recovers each morning */
  reportWeights: Record<TypeId, number>;
  /** Accounts you follow this run (exact channel + category + tags) */
  followed: FollowedAccount[];
  /** Battery % the phone has at the start of the next night (it carries over; +recharge between nights) */
  batteryPct: number;
  /** Sleepiness you start the next night with */
  sleepPct: number;
  saved: Post[];
  /** Installed apps, in order (left → right = order of effect) */
  apps: string[];
  /** App levels (missing = 1). The same app again (from a promoted post) levels it up. */
  appLevels?: Record<string, number>;
  /** Friends (max 5), order doesn't matter */
  friends: string[];
  /** (old saves only: friends used to level up; cleared when a save is loaded) */
  friendLevels?: Record<string, number>;
  shop: ShopState | null;
  /** a bought pack whose cards you haven't finished picking */
  openPack?: import('./shop').OpenPack | null;
  /** Consumables (no limit by default: items.slots) */
  items: string[];
  /** Buffs waiting for the next night you play */
  nextNightBuffs: NightBuff[];
  /** Boss for each week's Sunday, in order */
  bossOrder: BossId[];
  /** What happened on each past night of this run */
  history: DayRecord[];
  runWon: boolean;
  /** This week's totals per category (reset every Monday) — used by some bosses */
  weekSeen: Partial<Record<TypeId, number>>;
  weekLiked: Partial<Record<TypeId, number>>;
  /** (old: a setting for where account upgrades come from; they're always weekly vouchers now) */
  upgradeMode?: 'packs' | 'vouchers';
  /** This week's vouchers (account upgrades): rolled once a week, kept until bought */
  vouchers?: { week: number; offers: ShopOffer[] };
  /** Seen / liked / shared by category over the whole run (for "most seen…" effects later) */
  runCounts?: RunCounts;
  /** Counters that last the run (some friends read them) */
  runCounters?: RunCounters;
  /** Per friend you have: how long they've been with you (some friends change or leave over time) */
  friendState?: Record<string, FriendState>;
  /** A boss turned off for this night (The Wrestler) */
  bossOffDay?: number;
  /** Things friends did outside a night (shop, packs, mornings, skips, unfriending), waiting to be shown (toast + item flying to the bag) */
  friendNotices?: FriendNotice[];
  /** Gives each friend notice its own id */
  noticeSeq?: number;
  stats: Stats;
  firstNightDone: boolean;
  /** Set when a night's target was missed */
  runOver: boolean;
  meta: MetaStats;
}

export interface NightState {
  seed: number;
  day: number;
  battery: number;
  batteryMax: number;
  forgotToCharge: boolean;
  sleepiness: number;
  likesLeft: number;
  reportsLeft: number;
  followsLeft: number;
  savesLeft: number;
  earned: number;
  /** posts[index] is on screen; posts[index + 1] is the pre-generated next one */
  posts: Post[];
  index: number;
  seenCount: number;
  likedCount: number;
  reportedCount: number;
  followedCount: number;
  savedCount: number;
  comboHits: number;
  typeSeen: Partial<Record<TypeId, number>>;
  reportWeights: Record<TypeId, number>;
  followed: FollowedAccount[];
  /** Share charges left tonight (each share also needs a friend of the post's category) */
  shareCharges: number;
  /** You chose to go to sleep (no "stay awake" offer) */
  wentToSleep?: boolean;
  /** Posts saved tonight (each may come back tomorrow) */
  saved: Post[];
  /** Last night's saved posts that come back tonight, by feed slot */
  comebacks?: Record<number, Post>;
  activeCombos: ActiveCombo[];
  bestPost: { caption: string; emoji: string; amount: number } | null;
  ended: NightEnd | null;
  target: number;
  revivesLeft: number;
  /** Feed indices of tonight's promoted-app posts */
  appAdSlots: number[];
  /** Tonight's location event: which one, the post it starts on, how it went, and the gift it gave (won) */
  locEvent?: { id: string; at: number; result?: 'won' | 'lost'; gift?: { item?: string; pack?: string } };
  /** Free packs won tonight that haven't been opened yet (they open as soon as nothing else is on screen) */
  pendingPacks?: { id: string; packId: string }[];
  /** Free packs won tonight (gives each one its own id) */
  packSeq?: number;
  /** Feed indices of tonight's playable ads (older saved nights have none) */
  playableSlots?: number[];
  /** Seconds the night has been running (for the time ramp) */
  elapsed: number;
  items: string[];
  buffs: NightBuff[];
  boss: BossId | null;
  typeLiked: Partial<Record<TypeId, number>>;
  /** Shares tonight by category */
  typeShared?: Partial<Record<TypeId, number>>;
  /** Friends you've already shared a post with tonight (one each) */
  sharedTo: string[];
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
  /** Items used tonight */
  itemsUsed?: number;
  /** Extra upcoming posts revealed tonight (items): 1 less each scroll */
  revealBonus?: number;
  /** Tune In: feed slot → the category that slot will be (set by items; survives re-rolls) */
  tunedIn?: Record<number, TypeId>;
  /** Friends who left you tonight: they stop working now and are gone when the night is banked */
  left?: string[];
  /** Tonight's copy of your deck (deck items change it now; it's saved when the night is banked). None: the old random feed */
  deck?: DeckCard[];
  /** Clout #motivation likes gave tonight (paid when the night is banked) */
  sealBank?: number;
  /** Tonight's streak: posts of the same category seen in a row (an ad resets it; promos and playable ads don't count) */
  streak?: { type: TypeId; count: number };
  /** Tonight's like streak: likes of the same category in a row (liking another category resets it) */
  likeStreak?: { type: TypeId; count: number };
  /** Clout filters gave tonight (Sparkle; Gold Hour is added when the night ends) */
  filterClout?: number;
  /** Deck cards a Flash post deleted tonight (gone from your feed when the night is banked) */
  flashDeleted?: string[];
}

/** Permanent changes earned during a night (from items or event actions). */
export interface RunDelta {
  catSeen?: Partial<Record<TypeId, number>>;
  catLike?: Partial<Record<TypeId, number>>;
  typeBias?: Partial<Record<TypeId, number>>;
}

export interface EventLogEntry {
  /** Who did it: "🔋 Power Bank", "👩🏻 The Hype Friend" */
  source: string;
  /** Token text of what it did */
  text: string;
  /** seenCount when it happened */
  at: number;
}

export interface NightResult {
  day: number;
  reason: NightEnd;
  /** you pressed Go sleep */
  wentToSleep: boolean;
  /** sleepiness when the night ended */
  sleepiness: number;
  earned: number;
  bonus: number;
  /** the dopamine above tonight's target (since clout it no longer goes to the shop) */
  banked?: number;
  total: number;
  postsSeen: number;
  liked: number;
  reported: number;
  followed: number;
  saved: number;
  comboHits: number;
  batteryLeft: number;
  forgotToCharge: boolean;
  bestPost: NightState['bestPost'];
  reportWeights: Record<TypeId, number>;
  followedChannels: FollowedAccount[];
  savedPosts: Post[];
  target: number;
  passed: boolean;
  items: string[];
  boss: BossId | null;
  typeSeen: Partial<Record<TypeId, number>>;
  typeLiked: Partial<Record<TypeId, number>>;
  typeShared?: Partial<Record<TypeId, number>>;
  runDelta: RunDelta;
  /** 🧠 friends add when the night ends (already in earned / total), by friend */
  endBonus?: { source: string; amount: number }[];
  itemsUsed?: number;
  /** Friends who left you tonight */
  left?: string[];
  /** Missed the target but a friend covered for you (its label): the run goes on */
  survivedBy?: string;
  /** The deck as the night left it (deck items used tonight) */
  deck?: DeckCard[];
  /** Clout #motivation likes gave tonight (paid with the night's clout) */
  sealBank?: number;
  /** Likes you didn't use (each pays clout) */
  likesLeft?: number;
  /** Clout filters gave tonight (Sparkle, Gold Hour) */
  filterClout?: number;
}

/** A followed account: saved exactly as it was when you followed it (channel, category and tags). */
export interface FollowedAccount {
  id: string;
  channelId: string;
  user: string;
  avatar: string;
  type: TypeId;
  tags: TagId[];
}

/** A rolled Play / Lose effect: what it does and how it reads */
export type PlayableRoll = { kind: 'dopamine' | 'battery' | 'sleep' | 'likes'; amount: number };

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

/** Counters that last the run */
export interface RunCounters {
  itemsUsed: number;
  /** Shop refreshes */
  refreshes: number;
  /** Packs closed without taking a card */
  packsSkipped: number;
  postsSeen: number;
}

/** Something a friend did outside a night: shown once as a toast (avatar + text), an item flies to the bag */
export interface FriendNotice {
  id: string;
  friend: string;
  /** Token text: "Trending Pack", "No boss tonight"… */
  text: string;
  /** an item it gave you */
  item?: string;
}

/** A friend you have, over time */
export interface FriendState {
  /** Nights played or skipped since you got them */
  nights: number;
  /** runCounters.postsSeen when you got them */
  since: number;
}

/**
 * What friends can read about the run (built from the save for tonight): counters that last,
 * empty friend slots, tonight's "category of the night"…
 */
export interface RunInfo {
  day: number;
  counts: RunCounts;
  counters: RunCounters;
  /** Nights skipped this run */
  skipped: number;
  /** Friends you have (all of them) and free slots */
  friends: number;
  emptySlots: number;
  /** Uncommon, rare and legend friends you have */
  fancy: number;
  /** Tonight's category of the night (some friends love it) */
  nightCategory: TypeId;
  friendState: Record<string, FriendState>;
}

export interface RunCounts {
  seen: Partial<Record<TypeId, number>>;
  liked: Partial<Record<TypeId, number>>;
  shared: Partial<Record<TypeId, number>>;
}
