/**
 * Every tunable number in the game lives here.
 * Difficulty presets are partial overrides that get deep-merged onto BASE.
 */
import type { TypeId } from './types';
import type { HandId } from './hands';

/** One possible Play / Lose effect of a playable ad */
export type PlayableEffect =
  | { kind: 'dopamine'; targetPct: number }
  | { kind: 'sleep'; amount: number }
  | { kind: 'likes'; amount: number };

/** What a boss changes in how hands score */
export interface BossRules {
  /** posts of this category score nothing (a Black & White one still does: it's any category) */
  banned?: TypeId;
  /** rarities, filters and hashtags do nothing */
  noLayers?: boolean;
  /** this many of your friends, from the end of your bar, are off for the first hand; one more after each hand */
  friendsOff?: number;
  /** the first hand × this */
  firstHand?: number;
  /** a kind of hand already made tonight × this */
  repeat?: number;
  /** hands below a Full × this */
  belowFull?: number;
  /** this many more bad posts in tonight's feed */
  moreBad?: number;
}

export interface Balance {
  /**
   * Clout: the shop's money (Balatro's $), apart from dopamine (the night's score). Every night you pass pays
   * perNight (by night: no boss, a minor one, a major one), + perUnusedHand for each hand left,
   * + 1 for every interestPer you hold (at most interestMax). A run starts with `start`.
   */
  clout: { start: number; perNight: { normal: number; minor: number; major: number }; perUnusedHand: number; interestPer: number; interestMax: number };
  /** The deck (deck.ts): perSuit posts of each of the 4 suits + ads at the start of a run. */
  deck: { perSuit: number; ads: number; /** only these categories (missing: all 4) */ suits?: import('./types').TypeId[] };
  /**
   * Filters (Balatro's Enhancements, deck.ts → FILTERS). Each works on the hand its post scores in.
   *   Black & White             wild: counts as any category (no number)
   *   goldHourXMult             ×Mult; goldHourFadeChance: each time it scores, the chance it wears off after the night
   *   sparkleMultChance / sparkleMult, sparkleCloutChance / sparkleClout   Sparkle's luck (+Mult, clout)
   */
  filters: {
    goldHourXMult: number; goldHourFadeChance: number;
    sparkleMultChance: number; sparkleMult: number; sparkleCloutChance: number; sparkleClout: number;
  };
  /**
   * Streaks, each its own (numbers still to tune): +perPost Mult for each post of the same category in a row
   * (2 in a row: +1, 3: +2…), at most +maxMult, in the +Mult pool (with Trending).
   *   seen  posts of the same category SEEN in a row: on their Seen value; an ad resets it
   *   like  posts of the same category LIKED in a row: on their Like value; liking another category resets it
   *         (posts you scroll past without a like don't)
   */
  /** on: the feature flag (off: no streak Mult, no badges; the code stays) */
  streak: { on: boolean; seen: { perPost: number; maxMult: number }; like: { perPost: number; maxMult: number } };
  /** Seals (deck.ts → SEALS): #motivation gives this much clout each time it scores in a hand */
  seals: { motivationPerPost: number };
  /**
   * Hands (hands.ts): `size` liked posts make one; `rush`: the Rush each kind starts with. `showValue`: the strip shows
   * the hand's kind and what it's worth as you fill it (off: only its posts). `endAtTarget`: the night ends as soon as
   * the target is reached (off: it always goes on until your hands run out).
   */
  /** rush / dopamine: what a hand of that kind starts with · perLevel: what each level of it adds (hands.ts withHandLevels) */
  hand: { size: number; /** dopamine a hand gets for each good post skipped tonight (Kaede & Kenji) */ perSkipped?: number; rush: Record<HandId, number>; dopamine: Record<HandId, number>; perLevel: Record<HandId, { dopamine: number; rush: number }>; showValue: boolean; endAtTarget: boolean; /** dopamine and Rush are evened out (both become their average) before they multiply (Balatro's Plasma) */ even?: boolean };
  badPosts: { rageBaitPosts: number; /** Clickbait puts each saved post back somewhere in the next this many posts */ clickbaitSpread: number };
  /** foresee: how many upcoming posts are revealed under the post (0 = none; the Reveal upgrade adds to it) */
  /** hands: hands per night · saves: how many posts you can save in a night (bringing one back doesn't give the save back) */
  start: { hands: number; foresee: number; saves: number };
  /** Gained per upgrade level */
  perLevel: { likes: number; foresee: number };
  /** Reveal: at most this many upcoming posts (the strip under the post: 3 rows of 6); the Reveal upgrade goes up to maxLevel */
  foresee: { max: number; maxLevel: number };
  maxUpgradeLevel: number;

  tags: {
    min: number;
    max: number;
    /** Pick weights: the category's exclusive tag, its 2 shared tags (each), universal tags (each) */
    weights: { own: number; shared: number; universal: number };
    /** Extra weight for the channel's signature tags */
    signatureBonus: number;
  };

  rewards: {
    /** Multiplier on positive rewards */
    positiveMult: number;
    /** Multiplier on negative rewards (ads) */
    negativeMult: number;
    /** A positive reward can't be multiplied below this */
    minPositive: number;
  };

  /** Sleep is your skips: scrolling past a good post without liking or saving it fills 1/skips of the bar. Full: you can't
   *  skip any more, only like or save. */
  sleep: {
    skips: number;
    idlePerSec: number;
    /** Late Coffee upgrade: −x sleep gain per level */
    coffeePerLevel: number;
    /**
     * Real-time pressure: idle drift grows by this much per second for every minute
     * the night has lasted (0 = off). Used by the hardest difficulty.
     */
    timeRampPerMinute: number;
    /** Late Coffee can't cut sleep gain below this multiplier */
    coffeeMinMult: number;
    /** A post shows its sleepiness effect when its category adds/removes at least this much */
    showEffectAt: number;
    /** Drowsy pulse thresholds (sleepiness %) */
    drowsyAt: number;
    veryDrowsyAt: number;
  };

  /** A run = rounds × 3 nights (run.ts); the third of each has a boss */
  run: { rounds: number };

  /** Skipping a night (never a boss) gives one of these */
  skip: {
    /** Clout reward: base + perRound × (round − 1), rounded */
    cloutBase: number;
    cloutPerRound: number;
    /** Odds of each reward kind (relative weights) */
    kindWeights: { clout: number; category: number; buff: number };
    /** "Next night" buff options (one is picked at random) */
    buffSeenAdd: [number, number];
    buffLikes: number;
  };

  /** Bosses: bosses.ts */
  bosses: {
    /** Cold Start: the first hand × this */
    firstHand: number;
    /** Ad Break: this many more bad posts */
    moreBad: number;
    /** Sore Thumb: skips × this (rounded up) */
    skips: number;
    /** Low Effort: hands below a Full × this */
    lowEffort: number;
    /** Ghosted: this many friends are off for the first hand already (one more after each hand) */
    ghosted: number;
    /** Repost Police: a kind of hand you already made tonight × this */
    repost: number;
    /** Early Night: this many hands fewer */
    fewerHands: number;
  };
  /** Tonight's boss's rules for how hands score (never in BASE: a boss puts them in for its night) */
  tonight?: BossRules;
  /**
   * Packs: base price and how often each kind shows up (weight 0 = hidden), and the three tiers:
   * basic (no prefix), trending (more cards), viral (keep 2).
   */
  packs: {
    kinds: Record<'category', { price: number; weight: number }>;
    tiers: Record<'basic' | 'trending' | 'viral', { size: number; picks: number; priceMult: number; weightMult: number }>;
  };

  /** Event triggers (effects reacting to what you do): safety caps */
  events: {
    /** Actions one event can cause in total (all listeners together) */
    maxActionsPerEvent: number;
    /** Actions a whole night can cause */
    maxActionsPerNight: number;
    /** Entries kept in the night's event log */
    logSize: number;
  };

  /**
   * Per-category rewards: base Seen (the card's chips) and Like (the card's +Mult when liked) (random in [min, max]), sleepiness added per
   * post (on top of a skip's, when you scroll past it) and how often it shows up.
   */
  categories: Record<
    'pets' | 'food' | 'travel' | 'ads' | 'fitness',
    { view: [number, number]; like: [number, number]; sleep: number; weight: number }
  >;


  /** Dopamine you must earn each night or the run ends: base + perNight·n + accel·n² + late·n³ (n = night − 1), × mult */
  target: { base: number; perNight: number; accel: number; late: number; mult: number };

  /** Morning shop */
  /** Friends (friends.ts): how many fit in the bar, what they cost, what selling one gives back */
  friends: {
    slots: number;
    /** new sets that cost nothing each morning (missing: none) */
    freeSets?: number;
    /** the chance that one that may leave does, after a night · that a hand made gains a level (rule.levelup) */
    leaveChance: number;
    levelChance: number;
    /** beating a boss brings a Rare friend */
    bossFind?: boolean;
    price: { common: number; uncommon: number; rare: number; legend: number };
    /** selling pays this share of the price (rounded down, at least 1) */
    sellShare: number;
    /** how often each rarity shows up in the shop */
    weight: { common: number; uncommon: number; rare: number; legend: number };
    /** Refresh ("New set"): two new suggestions cost base, then +step more each time (per morning) */
    newSetBase: number;
    newSetStep: number;
    /** a friend can come Hyped (+dopamine), Trending (+Rush) or Viral (×Rush), every hand: how often one on offer does, and what it adds to its price */
    buzz: { hyped: number; trending: number; viral: number; odds: Record<import('./types').Buzz, number>; price: Record<import('./types').Buzz, number> };
    /** the VIP List and Talent Scout vouchers: how many times as often Rare friends show up, and ones that come Hyped, Trending or Viral */
    vip: number;
    scout: number;
    /** how many more times a hand's last post scores (rule.again) */
    again: number;
  };

  /** "Suggested for you" (Balatro's two card slots): how many cards, and how often each is a friend or an object */
  suggest: { slots: number; friend: number; object: number };

  /** Objects (objects.ts): one use each, on the post on screen. How many you can hold, what they cost, the shop's row */
  objects: {
    slots: number;
    price: { common: number; uncommon: number; rare: number };
    /** selling pays this share of the price (rounded down, at least 1) */
    sellShare: number;
    /** how often each tier shows up in the shop */
    weight: { common: number; uncommon: number; rare: number };
    /**
     * How many posts one object changes, by what it gives: the ones you pick in a pack (objectPack.ts), the post on
     * screen and the next good ones at night (engine.ts giveAhead). Change one number here and both follow, texts too.
     */
    maxPosts: { type: number; filter: number; seal: number; rarity: number; delete: number; bonus: number; copy: number; layer: number };
    /** glow.up: the dopamine a post gains · double.clout: at most +this · purge.4: how many posts go, for how much clout ·
     *  swap.3: how many posts join */
    bonus: number;
    /** a post given a category gives this much more dopamine from then on */
    typeBonus: number;
    doubleMax: number;
    /** cash.friends: at most +this · slot.friend: the skips a night it costs */
    sellMax: number;
    slotSkips: number;
    purge: { posts: number; clout: number };
    swapPosts: number;
    /** Object packs: how many the shop row offers, how many posts one draws from your feed, and each size */
    packs: {
      offers: number;
      posts: number;
      /** how often each kind of pack shows up */
      kinds: Record<import('./types').ObjectPackKind, number>;
      /** what a kind costs on top of its size's price */
      more: Partial<Record<import('./types').ObjectPackKind, number>>;
      /** A feed pack's posts: the dopamine each gives (how likely each is), and the chance of each kind of layer (it can have all three, or none) */
      feed: { dopamine: [value: number, weight: number][]; rarity: number; filter: number; seal: number };
      /** a kind that's always one of the offers */
      always?: import('./types').ObjectPackKind;
      sizes: Record<import('./types').ObjectPackSize, { picks: number; objects: number; price: number; weight: number }>;
    };
  };

  /** The shop's Gift stage (giftShop.ts): wrapped boxes holding a friend's effect for your next night */
  gift: {
    /** false: the stage is out of the game (Friends goes straight on to the night) */
    on: boolean;
    boxes: number;
    /** the first box is free; each more costs base, then +step more each time */
    extraBase: number;
    extraStep: number;
  };

  shop: {
    /** TESTING: everything in the shop costs 0 (the Test difficulty turns it on) */
    free: boolean;
    /** Every price is rounded to a multiple of this (5 → 5, 10, 15…) */
    priceStep: number;
    /** Random single offers of any kind (account / category) */
    offers: number;
    /** How likely each kind is to fill an offer slot */
    offerKindWeights: { phone: number; category: number };
    /** Random packs (any kind, any tier) */
    packOffers: number;
    rerollBase: number;
    rerollStep: number;
    /** Refreshes allowed per morning */
    maxRefreshes: number;
    /** Pack prices grow this much per night */
    packPriceGrowthPerNight: number;
  };



  /**
   * Playable ads: a minigame post (no Seen value). Playing it gives `play` (one rolled at random),
   * winning lets you pick `winPicks` of `winOffers` free shop offers, losing costs one rolled `lose`.
   * Dopamine amounts are a share of tonight's target (`targetPct`).
   */
  playables: {
    /** Feature flag: false = no minigame posts in the night's feed (the games' code stays; Dec 2026: off for now) */
    on: boolean;
    /** Fast scrolling past a game: arriving on a game post less than `fastSwipeMs` after the last swipe locks swiping for `swipeLockMs` (feature flag: `swipeLock`) */
    swipeLock: boolean;
    fastSwipeMs: number;
    swipeLockMs: number;
    chances: number[];
    slotMin: number;
    slotMax: number;
    play: PlayableEffect[];
    lose: PlayableEffect[];
    winOffers: number;
    winPicks: number;
    /** Never Skip a Beat (rhythm game): tap on the beat. A tap within `perfect` s of the beat is perfect, within `ok` s ok; the
     *  score is the share of notes you got (an ok is worth `okWorth`, a tap on nothing takes `strayCost` off): `pass` to win */
    skipBeat: {
      bpm: number;
      remixBpm: number;
      perfect: number;
      ok: number;
      okWorth: number;
      strayCost: number;
      pass: number;
      superb: number;
    };
    /** Bath Time: clean `dogs` dogs within `seconds`. A muddy spot takes `rub` board units of scrubbing (at most `fast` a second count). After `calm` (from, to)
     *  seconds of it, × `twitchier` for each dog before, the dog trembles for `warn` s and shakes: still scrubbing, you're soaked and `splash` mud is back on each spot;
     *  `maxSoaked` times and you lose */
    bath: { seconds: number; dogs: number; rub: number; fast: number; calm: [number, number]; twitchier: number; warn: number; splash: number; maxSoaked: number };
    /** Order Up!: serve `goal` customers within `seconds`; `maxAngry` leave without their food = lost. A dish is back `restock` s
     *  after you take it; a customer waits `patience` s (first → last). The critic is the `critic`-th one: two dishes, waits
     *  `criticPatience` of a normal one's time per dish. Two served within `comboS` s are a combo: everybody waits `comboBonus` s longer */
    orderUp: { seconds: number; goal: number; maxAngry: number; restock: number; patienceStart: number; patienceEnd: number; critic: number; criticPatience: number; speed: number; comboS: number; comboBonus: number };
    /** Final Boarding: `start` followers, `gates` pairs of gates, two obstacles between them. The plane has as many seats as
     *  `seats` × the most you could bring; fill them to win. `speed` in units a second (a pair of gates every 36), × `walkway` on a walkway; something in the way stops `hit` of the ones who run into it */
    boarding: { start: number; gates: number; seats: number; speed: number; walkway: number; hit: number };
  };

  /**
   * Location events: something happens where you are; look up and act before the timer ends.
   * `chance` per night (any night, or only boss nights with `bossNightsOnly`); it starts on a post
   * between slotMin and slotMax. Per event: seconds to act,
   * taps needed, and one reward / penalty (dopamine as a share of tonight's target: + gives, − takes).
   */
  locationEvents: {
    chance: number;
    bossNightsOnly: boolean;
    slotMin: number;
    slotMax: number;
    /** reward: every effect applies; gift: chance of a free pack */
    events: Record<string, { seconds: number; taps: number; reward: PlayableEffect[]; gift: { pack: number }; penalty: PlayableEffect }>;
  };

  /** Real (monetization) ads. See src/ads */
  monetization: {
    /** Rewarded "stay awake" per night (offered only if the target isn't met) */
    revivesPerNight: number;
    reviveSleep: number;
  };

  /** Repeat-category fatigue. decay 1 = off (default); kept for effects / bosses that may want it */
  tolerance: { decay: number; floor: number };

  /**
   * Rarities (Balatro's editions), on the hand their post scores in, when the card scores:
   *   rare      Hyped     (Foil)        +hypedChips chips
   *   trending  Trending  (Holographic) +trendingMult Mult
   *   viral     Viral     (Polychrome)  ×viralXMult Mult
   */
  editions: { hypedChips: number; trendingMult: number; viralXMult: number };

  /** Rare / viral odds of a post rolled without a deck card (a deck card brings its own edition) */
  rarity: { rare: number; viral: number };

  night: {
    /** Sleepiness carried into a night is capped here */
    maxCarrySleep: number;
  };


  combo: {
    /** Chance a (positive-type) post carries a combo (0 = off: Seen hands replaced them; the code stays) */
    chance: number;
    /** A post whose like carries a combo gives this much of its normal like value */
    likeFactor: number;
    mults: number[];
    /** Chance a combo gives flat +🧠 instead of a Mult */
    addChance: number;
    adds: number[];
    /** How many upcoming posts the combo waits for (1 = strictly the next post) */
    windows: number[];
    /** Chance the combo targets the post's own category (else another good category) */
    sameTypeChance: number;
  };

  /** Free packs (events, prizes): how likely each tier is (kinds use packs.kinds weights) */
  giftPacks: { tierWeights: { basic: number; trending: number; viral: number } };

  /** Category upgrades: per level, +seenPerLevel chips on its posts' Seen, +likePerLevel Mult on their Like (good categories only) */
  /** Post upgrades (Boost pack): per level of a category, on its posts */
  categoryPerk: { seenPerLevel: number; likePerLevel: number; maxLevel: number; goingViralWeight: number };

  costs: {
    growth: number;
    likes: number;
    coffee: number;
    foresee: number;
    vip: number;
    scout: number;
    categoryPerk: number;
  };
}

/** A slot count at or above this means "no limit" (the UI hides it) */
export const UNLIMITED_SLOTS = 99;

export type Difficulty = 'easy' | 'normal' | 'hard' | 'test';

export const BASE: Balance = {
  // Balatro-like: $4 to start, $3 / $4 / $5 per night, $1 per hand left, $1 interest per $5 (max $5)
  clout: { start: 4, perNight: { normal: 3, minor: 4, major: 5 }, perUnusedHand: 1, interestPer: 5, interestMax: 5 },
  // 4 × 12 + 8 bad posts (2 of each kind) = 56 posts
  deck: { perSuit: 12, ads: 8 },
  // #motivation: clout per post of its category in the hand
  seals: { motivationPerPost: 1 },
  // Balatro: 4 hands of 5. (Rush: from a quick simulation, Dec 2026: collecting two categories ≈ chasing one)
  hand: {
    size: 5,
    rush: { none: 1, twoPair: 2, triple: 3, full: 5, four: 6, five: 8 },
    dopamine: { none: 0, twoPair: 0, triple: 0, full: 0, four: 0, five: 0 },
    perLevel: {
      none: { dopamine: 25, rush: 1 }, twoPair: { dopamine: 20, rush: 1 }, triple: { dopamine: 15, rush: 1 },
      full: { dopamine: 10, rush: 1 }, four: { dopamine: 12, rush: 2 }, five: { dopamine: 15, rush: 2 },
    },
    showValue: true, endAtTarget: true,
  },
  // Rage bait: you can't like this many good posts after it
  badPosts: { rageBaitPosts: 3, clickbaitSpread: 10 },
  // switched off (Albert, Dec 2026): Seen hands are the 'in a row' mechanic now
  streak: { on: false, seen: { perPost: 1, maxMult: 5 }, like: { perPost: 1, maxMult: 5 } },
  // Balatro's Wild / Glass (×2, 1 in 4 breaks) / Lucky (1 in 5 +20 Mult, 1 in 15 $20), scaled to our hands (Sparkle's Rush: 1 in 3)
  // (Dec 2026: 3 filters, each with its own look on the post: Black & White, Gold Hour, Sparkle)
  filters: {
    goldHourXMult: 1.5, goldHourFadeChance: 0.25,
    sparkleMultChance: 1 / 3, sparkleMult: 4, sparkleCloutChance: 1 / 15, sparkleClout: 10,
  },
  start: { hands: 4, foresee: 3, saves: 2 },
  perLevel: { likes: 1, foresee: 1 },
  foresee: { max: 18, maxLevel: 6 },
  maxUpgradeLevel: 10,

  tags: { min: 0, max: 3, weights: { own: 3, shared: 2, universal: 1 }, signatureBonus: 2 },

  rewards: { positiveMult: 1, negativeMult: 1, minPositive: 1 },

  sleep: { skips: 15, idlePerSec: 0, coffeePerLevel: 0.08, coffeeMinMult: 0.2, timeRampPerMinute: 0, showEffectAt: 3, drowsyAt: 90, veryDrowsyAt: 95 },

  run: { rounds: 7 },

  skip: {
    cloutBase: 4,
    cloutPerRound: 0.34,
    // category upgrades are off for now (weight 0)
    kindWeights: { clout: 25, category: 0, buff: 30 },
    buffSeenAdd: [4, 8],
    buffLikes: 1,
  },

  bosses: { firstHand: 0.5, moreBad: 4, skips: 0.5, lowEffort: 0.5, ghosted: 1, repost: 0.25, fewerHands: 1 },

  packs: {
    kinds: {
      // prices in clout (Balatro-like: packs 4 / 6 / 8)
      category: { price: 4, weight: 1 }, // the Boost pack: post upgrades
    },
    tiers: {
      basic: { size: 3, picks: 1, priceMult: 1, weightMult: 3 },
      trending: { size: 5, picks: 1, priceMult: 1.5, weightMult: 1.5 },
      viral: { size: 5, picks: 2, priceMult: 2, weightMult: 0.6 },
    },
  },

  events: { maxActionsPerEvent: 8, maxActionsPerNight: 400, logSize: 40 },

  categories: {
    // every suit is the same for now (their own identities come later); ads stay bad
    pets: { view: [5, 5], like: [1, 1], sleep: 0, weight: 0.95 },
    food: { view: [5, 5], like: [1, 1], sleep: 0, weight: 0.95 },
    travel: { view: [5, 5], like: [1, 1], sleep: 0, weight: 0.95 },
    ads: { view: [0, 0], like: [0, 0], sleep: 0, weight: 1 },
    fitness: { view: [5, 5], like: [1, 1], sleep: 0, weight: 0.95 },
  },


  // easy first nights, steep last ones: 160 · 460 (night 7) · 1265 (14) · 2560 (21). (scripts/balance-lab.ts)
  target: { base: 110, perNight: 0, accel: 10, late: 0.33, mult: 1 },

  // Balatro: 5 joker slots, jokers $4–$8+, sold for half
  friends: {
    leaveChance: 1 / 6, levelChance: 1 / 4,
    slots: 6, price: { common: 4, uncommon: 6, rare: 8, legend: 10 }, sellShare: 0.5,
    // legends (0) only come out of find.legend, never in the shop's row
    // Balatro's reroll is $5 +$1, ours starts lower (prices are lower)
    weight: { common: 2.5, uncommon: 2, rare: 1.4, legend: 0 }, newSetBase: 2, newSetStep: 1,
    // (as on a post. Balatro: a joker in 27 has an edition: +50, +10 or ×1.5, for $2, $3, $5)
    buzz: { hyped: 15, trending: 3, viral: 2, odds: { rare: 0.05, trending: 0.03, viral: 0.03 }, price: { rare: 2, trending: 3, viral: 5 } },
    vip: 2, scout: 2,
    again: 2,
  },

  // Balatro: 2 slots, a Joker 20 times in 28, a Tarot or a Planet the other 8
  suggest: { slots: 2, friend: 20, object: 8 },

  // Balatro: 2 consumable slots, Tarots $3, Spectrals $4
  objects: {
    slots: 2,
    price: { common: 3, uncommon: 4, rare: 6 },
    sellShare: 0.5,
    // (Rare ones as often as Uncommon since Dec 26: they make the big hands, and a run hardly ever saw enough of them)
    weight: { common: 3, uncommon: 2, rare: 2 },
    // a category object changes up to 3 posts, a filter 2, a hashtag, a rarity or a random one 1; delete takes out 1 (at night
    // it can only be the post on screen: never one you haven't seen)
    maxPosts: { type: 3, filter: 2, seal: 1, rarity: 1, delete: 1, bonus: 2, copy: 1, layer: 1 },
    bonus: 20,
    typeBonus: 0,
    doubleMax: 10,
    sellMax: 12,
    slotSkips: 2,
    purge: { posts: 4, clout: 6 },
    swapPosts: 3,
    packs: {
      offers: 2,
      posts: 6,
      kinds: { objects: 4, hands: 3, dark: 0.7, friends: 1.2, posts: 2 },
      // (a usual post gives 5; 15 on average here, 50 about 1 in 140)
      feed: { dopamine: [[5, 30], [10, 22], [15, 16], [20, 11], [25, 8], [30, 5], [35, 3.5], [40, 2.2], [45, 1.3], [50, 0.7]], rarity: 0.25, filter: 0.25, seal: 0.25 },
      more: { friends: 2 },
      sizes: {
        '1of3': { picks: 1, objects: 3, price: 4, weight: 3 },
        '1of5': { picks: 1, objects: 5, price: 6, weight: 2 },
        '2of5': { picks: 2, objects: 5, price: 8, weight: 1 },
      },
    },
  },

  // one box free each morning; more cost 5, 10, 15…
  // switched off (Albert, 2026-12-26): what it's for is still being thought about; true brings the whole chat back
  gift: { on: false, boxes: 3, extraBase: 5, extraStep: 5 },

  shop: {
    free: false,
    priceStep: 1,
    offers: 3,
    // category upgrades are off for now (weight 0)
    offerKindWeights: { phone: 2, category: 0 },
    packOffers: 3,
    // unlimited refreshes, each one +1 more
    rerollBase: 3, rerollStep: 1, maxRefreshes: UNLIMITED_SLOTS, packPriceGrowthPerNight: 0.03 },



  playables: {
    // switched off (Albert, Dec 2026): no minigames during the night for now; true brings them back
    on: false,
    // feature flag: off for now (tried and not liked); true brings the hold-on-a-game lock back
    swipeLock: false,
    fastSwipeMs: 600,
    swipeLockMs: 1000,
    chances: [0.55, 0.2],
    slotMin: 4,
    slotMax: 28,
    play: [{ kind: 'sleep', amount: -6 }, { kind: 'likes', amount: 1 }],
    lose: [{ kind: 'dopamine', targetPct: 0.1 }, { kind: 'sleep', amount: 12 }],
    winOffers: 5,
    winPicks: 2,
    skipBeat: { bpm: 112, remixBpm: 136, perfect: 0.09, ok: 0.19, okWorth: 0.7, strayCost: 0.5, pass: 0.6, superb: 0.88 },
    bath: { seconds: 40, dogs: 3, rub: 340, fast: 800, calm: [0.8, 2.4], twitchier: 0.85, warn: 0.6, splash: 0.7, maxSoaked: 3 },
    orderUp: { seconds: 40, goal: 8, maxAngry: 3, restock: 2.5, patienceStart: 12, patienceEnd: 8, critic: 5, criticPatience: 0.7, speed: 430, comboS: 3, comboBonus: 0.8 },
    // (bots: all the better gates and most things dodged ~90% won, one wrong gate ~2 in 3, two ~1 in 5, standing still never)
    boarding: { start: 10, gates: 7, seats: 0.3, speed: 10, walkway: 1.5, hit: 0.55 },
  },

  // switched off (Albert, Dec 2026): no location events in runs for now (the Events menu's practice still works);
  // 0.5 brings them back (about every other night); set bossNightsOnly to keep them to boss nights
  locationEvents: {
    chance: 0,
    bossNightsOnly: false,
    slotMin: 5,
    slotMax: 14,
    events: {
      'bathroom.knock': { seconds: 7, taps: 1, reward: [{ kind: 'dopamine', targetPct: 0.12 }], gift: { pack: 0.25 }, penalty: { kind: 'dopamine', targetPct: -0.1 } },
      'bathroom.legs': { seconds: 6, taps: 12, reward: [{ kind: 'sleep', amount: -12 }, { kind: 'dopamine', targetPct: 0.06 }], gift: { pack: 0.25 }, penalty: { kind: 'sleep', amount: 15 } },
      'bus.stop': { seconds: 6, taps: 1, reward: [{ kind: 'dopamine', targetPct: 0.1 }], gift: { pack: 0.25 }, penalty: { kind: 'sleep', amount: 12 } },
      'bus.ticket': { seconds: 7, taps: 1, reward: [{ kind: 'dopamine', targetPct: 0.12 }], gift: { pack: 0.25 }, penalty: { kind: 'dopamine', targetPct: -0.12 } },
      // taps = scratches (changes of direction without lifting the finger)
      'couch.pet': { seconds: 7, taps: 16, reward: [{ kind: 'dopamine', targetPct: 0.1 }], gift: { pack: 0.25 }, penalty: { kind: 'dopamine', targetPct: -0.08 } },
      'couch.fight': { seconds: 6, taps: 6, reward: [{ kind: 'sleep', amount: -8 }, { kind: 'dopamine', targetPct: 0.08 }], gift: { pack: 0.25 }, penalty: { kind: 'dopamine', targetPct: -0.1 } },
      'couch.still': { seconds: 5, taps: 1, reward: [{ kind: 'dopamine', targetPct: 0.1 }], gift: { pack: 0.25 }, penalty: { kind: 'sleep', amount: 12 } },
      'office.boss': { seconds: 6, taps: 1, reward: [{ kind: 'dopamine', targetPct: 0.12 }], gift: { pack: 0.25 }, penalty: { kind: 'dopamine', targetPct: -0.12 } },
    },
  },

  // revivesPerNight 0: falling asleep never offers an ad to keep going (the revive code stays, off)
  monetization: { revivesPerNight: 0, reviveSleep: 10 },



  tolerance: { decay: 1, floor: 0.25 },

  editions: { hypedChips: 15, trendingMult: 3, viralXMult: 2 },

  rarity: { rare: 0.04, viral: 0.006 },

  night: { maxCarrySleep: 95 },



  // combos are off (chance 0): Seen hands took their place. Their code stays.
  combo: { chance: 0, likeFactor: 0.6, mults: [2, 2, 2, 3], addChance: 0.5, adds: [5, 8, 10, 12, 15], windows: [1, 1, 2, 3], sameTypeChance: 0.6 },

  giftPacks: { tierWeights: { basic: 6, trending: 2, viral: 0.6 } },


  categoryPerk: { seenPerLevel: 2, likePerLevel: 1, maxLevel: 10, goingViralWeight: 0.25 },

  // in clout (Balatro vouchers are $10)
  costs: {
    growth: 1.5,
    likes: 9,
    coffee: 12,
    foresee: 8,
    vip: 10,
    scout: 10,
    categoryPerk: 10,
  },
};

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

export const DIFFICULTIES: Record<Difficulty, { label: string; description: string; overrides: DeepPartial<Balance> }> = {
  easy: {
    label: 'Chill',
    description: 'Softer bad posts, slower sleepiness, cheaper upgrades.',
    overrides: {
      rewards: { negativeMult: 0.5 },
      sleep: { skips: 18, idlePerSec: 0 },
      costs: { growth: 1.4 },
      target: { mult: 0.8 },
    },
  },
  normal: { label: 'Normal', description: 'The intended experience.', overrides: {} },
  hard: {
    label: 'Doomscroller',
    description: 'Harsher bad posts, pricier upgrades, and sleepiness that speeds up the longer you stay awake.',
    overrides: {
      rewards: { positiveMult: 0.85, negativeMult: 1.5 },
      // Sleep also builds with real time, faster the longer the night goes on.
      sleep: { skips: 13, idlePerSec: 0.3, timeRampPerMinute: 0.12 },
      target: { mult: 1 },
      costs: { growth: 1.6 },
    },
  },
  // TESTING ONLY (remove before release): Normal, but the shop is free (refresh too, no limit)
  // and you start every night with +1 of every charge.
  test: {
    label: 'Test',
    description: 'For testing: everything in the shop is free (unlimited refreshes) and +1 of every charge.',
    overrides: {
      shop: { free: true, maxRefreshes: 99 },
      start: { hands: BASE.start.hands + 1 },
    },
  },
};

/** Rounds a price to the shop's step (multiples of 5), never below one step unless it's free. */
export const roundPrice = (v: number, b: Balance) => (v <= 0 ? 0 : Math.max(b.shop.priceStep, Math.round(v / b.shop.priceStep) * b.shop.priceStep));

function deepMerge<T>(base: T, over: DeepPartial<T> | undefined): T {
  if (!over) return base;
  const out: any = Array.isArray(base) ? [...(base as any)] : { ...(base as any) };
  for (const k of Object.keys(over) as (keyof T)[]) {
    const v = (over as any)[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = deepMerge((base as any)[k], v);
    else if (v !== undefined) out[k] = v;
  }
  return out;
}

/** Combos are switched off (chance 0) since Seen hands: then they're hidden everywhere */
export const combosOn = (b: Pick<Balance, 'combo'>) => b.combo.chance > 0;

const cache: Partial<Record<Difficulty, Balance>> = {};
export function getBalance(difficulty: Difficulty = 'normal'): Balance {
  return (cache[difficulty] ??= deepMerge(BASE, DIFFICULTIES[difficulty].overrides));
}
