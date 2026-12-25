/**
 * Every tunable number in the game lives here.
 * Difficulty presets are partial overrides that get deep-merged onto BASE.
 */
import type { HandId } from './hands';

/** One possible Play / Lose effect of a playable ad */
export type PlayableEffect =
  | { kind: 'dopamine'; targetPct: number }
  | { kind: 'sleep'; amount: number }
  | { kind: 'likes'; amount: number };

export interface Balance {
  /**
   * Clout: the shop's money (Balatro's $), apart from dopamine (the night's score). Every night you pass pays
   * perNight (by night: a weekday, Saturday's minor boss, Sunday's boss), + perUnusedHand for each hand left,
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
  hand: { size: number; rush: Record<HandId, number>; dopamine: Record<HandId, number>; perLevel: Record<HandId, { dopamine: number; rush: number }>; showValue: boolean; endAtTarget: boolean; /** dopamine and Rush are evened out (both become their average) before they multiply (Balatro's Plasma) */ even?: boolean };
  badPosts: { rageBaitPosts: number; /** Your ex: how many posts you must like */ exLikes: number; /** Clickbait puts each saved post back somewhere in the next this many posts */ clickbaitSpread: number };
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
   *  skip any more, scrolling on likes the post. */
  sleep: {
    skips: number;
    /** the night's first ones cost nothing (missing: none) */
    freeSkips?: number;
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

  /** A run = weeks × 7 nights (Mon–Sun); every Sunday is a boss night, one boss per week */
  run: { weeks: number };

  /** Skipping a (non-boss) night gives one of these */
  skip: {
    /** Clout reward: base + perWeek × (week − 1) */
    cloutBase: number;
    cloutPerWeek: number;
    /** Odds of each reward kind (relative weights) */
    kindWeights: { clout: number; category: number; buff: number };
    /** "Next night" buff options (one is picked at random) */
    buffSeenAdd: [number, number];
    buffLikes: number;
  };

  /** Weekend bosses (Saturday minor, Sunday major) */
  bosses: {
    /** Sunday Burnout: every 🧠 gain × this (rounded down) */
    burnoutMult: number;
    /** Algorithm Fatigue: −x per post of that category seen this week, down to floor */
    fatiguePerSeen: number;
    fatigueFloor: number;
    /** Overexposed: −x per post of that category liked this week, down to floor */
    overexposedPerLike: number;
    overexposedFloor: number;
    /** Saturday (minor) bosses */
    lateShiftSleep: number;
    slumpMult: number;
  };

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


  /** Dopamine you must earn each night or the run ends: base + perNight·n + accel·n² (n = night − 1), × mult */
  target: { base: number; perNight: number; accel: number; mult: number };

  /** Morning shop */
  /** Friends (friends.ts): how many fit in the bar, what they cost, what selling one gives back */
  friends: {
    slots: number;
    /** new sets that cost nothing each morning (missing: none) */
    freeSets?: number;
    /** beating a boss brings a Rare friend */
    bossFind?: boolean;
    price: { common: number; uncommon: number; rare: number; legend: number };
    /** selling pays this share of the price (rounded down, at least 1) */
    sellShare: number;
    /** the shop's Friends stage: how many friends it offers, how often each rarity shows up */
    offers: number;
    weight: { common: number; uncommon: number; rare: number; legend: number };
    /** "New set": a fresh offer costs base, then +step more each time (per morning) */
    newSetBase: number;
    newSetStep: number;
  };

  /** Objects (objects.ts): one use each, on the post on screen. How many you can hold, what they cost, the shop's row */
  objects: {
    slots: number;
    price: { common: number; uncommon: number; rare: number };
    /** selling pays this share of the price (rounded down, at least 1) */
    sellShare: number;
    /** the shop's "Amazin' offer" row: how many objects it offers, how often each tier shows up */
    offers: number;
    weight: { common: number; uncommon: number; rare: number };
    /**
     * Object packs (objectPack.ts): how many posts one object can change at once, by what it gives. Change one
     * number here and the pack's rules and screen follow.
     */
    maxPosts: { type: number; filter: number; seal: number; rarity: number; delete: number; bonus: number; copy: number };
    /** glow.up: the dopamine a post gains · double.clout: at most +this · purge.4: how many posts go, for how much clout ·
     *  swap.3: how many posts join */
    bonus: number;
    /** a post given a category gives this much more dopamine from then on (one that has it already too) */
    typeBonus: number;
    doubleMax: number;
    purge: { posts: number; clout: number };
    swapPosts: number;
    /** Object packs: how many the shop row offers, how many posts one draws from your feed, and each size */
    packs: {
      offers: number;
      posts: number;
      /** how often each kind of pack shows up */
      kinds: Record<import('./types').ObjectPackKind, number>;
      /** a kind that's always one of the offers */
      always?: import('./types').ObjectPackKind;
      sizes: Record<import('./types').ObjectPackSize, { picks: number; objects: number; price: number; weight: number }>;
    };
  };

  /** The shop's Gift stage (giftShop.ts): wrapped boxes holding a friend's effect for your next night */
  gift: {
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
    /** Like Rush: like `good` posts to win; touching a bomb or letting a good post get away is a strike, `maxStrikes` = lost */
    likeRush: {
      good: number;
      maxStrikes: number;
      /** seconds between posts, start → end of the round; each gap is ±`gapJitter` random */
      gapStart: number;
      gapEnd: number;
      gapJitter: number;
      /** chance a post comes with a second one at once */
      burstChance: number;
      /** seconds to cross the screen, start → end (±`riseJitter`) */
      riseStart: number;
      riseEnd: number;
      riseJitter: number;
      bombStart: number;
      bombEnd: number;
    };
    /** Feed Ninja: slice `good` balls to win; slicing a bomb or dropping a good ball is a strike, `maxStrikes` = lost */
    feedNinja: {
      good: number;
      maxStrikes: number;
      /** seconds between throws, start → end */
      waveStart: number;
      waveEnd: number;
      /** balls per throw, start → end (random up to this) */
      perWaveStart: number;
      perWaveEnd: number;
      bombStart: number;
      bombEnd: number;
      /** gravity in screen heights per s² (at the start; it speeds up to ×`speedEnd`) */
      gravity: number;
      speedEnd: number;
      /** ball radius, as a share of the screen width */
      radius: number;
    };
    /** Swipe Right (dating-app style): one post at a time, swipe right on good ones, left on bad ones, before its timer runs out.
     *  A wrong swipe or a timeout is a strike, `maxStrikes` = lost; `goal` right calls to win */
    swipeRight: {
      goal: number;
      maxStrikes: number;
      /** seconds to decide on a card, start → end of the round */
      timeStart: number;
      timeEnd: number;
      /** share of cards that are bad posts */
      bombChance: number;
    };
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
    /** Whack-a-Post: posts pop up from a grid of holes; tap the good ones to like them, leave the bad ones alone.
     *  Tapping a bomb or letting a good post hide again is a strike, `maxStrikes` = lost; like `good` to win */
    whackPost: {
      good: number;
      maxStrikes: number;
      cols: number;
      rows: number;
      /** seconds between pop-ups, start → end */
      gapStart: number;
      gapEnd: number;
      /** seconds a post stays up, start → end */
      upStart: number;
      upEnd: number;
      /** most posts up at once */
      maxUp: number;
      bombStart: number;
      bombEnd: number;
    };
    /** Doom Crossing (Frogger): like every post on the board, then reach the top; a car hit = lost */
    frogHop: {
      cols: number;
      goods: number;
      /** passable spots in each fence / river */
      gaps: number;
      carsPerLane: number;
      /** car speed range, cells per second */
      speedMin: number;
      speedMax: number;
    };
    /** Feed Sort (water-sort puzzle): `kinds` categories × `depth` posts shuffled over `kinds` feeds (each for one category),
     *  plus `empty` spare feeds; tap a feed, then another, to move its top posts there. Every category in its own feed within `seconds` = won.
     *  Boards are rolled until the shortest solution is `minMoves`–`maxMoves` moves */
    feedSort: { seconds: number; kinds: number; depth: number; empty: number; minMoves: number; maxMoves: number };
    /** Post Crush (match-3): swap neighbours to line up 3+ of a category; clear `goal` posts within `seconds`.
     *  Bad posts can't be moved; a line next to one blows it up (clears the 3 × 3 around it, chains).
     *  `badStart` on the board at the start; new posts are bad at `badChance`, at most `badMax` at once */
    postCrush: { seconds: number; goal: number; cols: number; rows: number; kinds: number; badStart: number; badChance: number; badMax: number };
    /** Post Jam (Unblock Me): slide the bad posts out of the way and get the good post out through the hole within `seconds`.
     *  `size` × `size` board, `blocks` bad posts; boards are rolled until the shortest solution is `minMoves`–`maxMoves` slides.
     *  Also: at least `minDistinct` different posts have to move, and the way out is chained (a post in the way can't clear it in one slide) */
    postJam: { seconds: number; size: number; blocks: number; minMoves: number; maxMoves: number; minDistinct: number };
  };

  /**
   * Location events: something happens where you are; look up and act before the timer ends.
   * `chance` per night (any night, or only Saturday / Sunday with `bossNightsOnly`); it starts on a post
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
  // Rage bait: no skipping for this many posts after it
  badPosts: { rageBaitPosts: 3, exLikes: 2, clickbaitSpread: 10 },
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

  run: { weeks: 3 },

  skip: {
    cloutBase: 4,
    cloutPerWeek: 1,
    // category upgrades are off for now (weight 0)
    kindWeights: { clout: 25, category: 0, buff: 30 },
    buffSeenAdd: [4, 8],
    buffLikes: 1,
  },

  bosses: { burnoutMult: 0.6, fatiguePerSeen: 0.03, fatigueFloor: 0.5, overexposedPerLike: 0.05, overexposedFloor: 0.5, lateShiftSleep: 1, slumpMult: 0.8 },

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
  target: { base: 140, perNight: 0, accel: 12.6, mult: 1 },

  // Balatro: 5 joker slots, jokers $4–$8+, sold for half
  friends: {
    slots: 6, price: { common: 4, uncommon: 6, rare: 8, legend: 10 }, sellShare: 0.5,
    // legends (0) only come out of find.legend, never in the shop's row
    // the shop's Friends stage: 5 to pick from; Balatro's reroll is $5 +$1, ours starts lower (prices are lower)
    offers: 5, weight: { common: 3, uncommon: 1.5, rare: 0.8, legend: 0 }, newSetBase: 2, newSetStep: 1,
  },

  // Balatro: 2 consumable slots, Tarots $3, Spectrals $4
  objects: {
    slots: 2,
    price: { common: 3, uncommon: 4, rare: 6 },
    sellShare: 0.5,
    offers: 3,
    weight: { common: 3, uncommon: 2, rare: 1 },
    // a category object changes up to 3 posts, a filter 2, a hashtag or a rarity 1; delete takes out up to 3
    maxPosts: { type: 3, filter: 2, seal: 1, rarity: 1, delete: 3, bonus: 2, copy: 1 },
    bonus: 20,
    typeBonus: 10,
    doubleMax: 10,
    purge: { posts: 4, clout: 6 },
    swapPosts: 3,
    packs: {
      offers: 2,
      posts: 6,
      kinds: { objects: 4, hands: 3, dark: 0.7 },
      sizes: {
        '1of3': { picks: 1, objects: 3, price: 4, weight: 3 },
        '1of5': { picks: 1, objects: 5, price: 6, weight: 2 },
        '2of5': { picks: 2, objects: 5, price: 8, weight: 1 },
      },
    },
  },

  // one box free each morning; more cost 5, 10, 15…
  gift: { boxes: 3, extraBase: 5, extraStep: 5 },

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
    // not timed: like 25 good posts; a bomb or a post that gets away is a strike (3 = lost); it speeds up as you go
    likeRush: { good: 25, maxStrikes: 3, gapStart: 0.62, gapEnd: 0.34, gapJitter: 0.6, burstChance: 0.25, riseStart: 2.9, riseEnd: 1.8, riseJitter: 0.2, bombStart: 0.3, bombEnd: 0.42 },
    // easier (Nov 2026: players failed it a lot): fewer to slice, slower and floatier, smaller waves, fewer bombs, bigger balls
    feedNinja: { good: 20, maxStrikes: 3, waveStart: 1.3, waveEnd: 0.85, perWaveStart: 2, perWaveEnd: 3, bombStart: 0.12, bombEnd: 0.24, gravity: 1.75, speedEnd: 1.2, radius: 0.115 },
    // a small board (7 × 9): about 15–20 s to beat
    frogHop: { cols: 7, goods: 4, gaps: 2, carsPerLane: 2, speedMin: 1.3, speedMax: 2.6 },
    swipeRight: { goal: 15, maxStrikes: 3, timeStart: 2.4, timeEnd: 1.1, bombChance: 0.4 },
    skipBeat: { bpm: 112, remixBpm: 136, perfect: 0.09, ok: 0.19, okWorth: 0.7, strayCost: 0.5, pass: 0.6, superb: 0.88 },
    whackPost: { good: 20, maxStrikes: 3, cols: 3, rows: 3, gapStart: 0.85, gapEnd: 0.42, upStart: 1.5, upEnd: 0.8, maxUp: 3, bombStart: 0.25, bombEnd: 0.4 },
    // timed puzzles, ~20 s each (good posts only in Feed Sort and Post Crush)
    feedSort: { seconds: 20, kinds: 3, depth: 4, empty: 2, minMoves: 6, maxMoves: 8 },
    postCrush: { seconds: 20, goal: 50, cols: 6, rows: 7, kinds: 4, badStart: 3, badChance: 0.06, badMax: 4 },
    postJam: { seconds: 20, size: 6, blocks: 8, minMoves: 4, maxMoves: 6, minDistinct: 4 },
  },

  // switched off (Albert, Dec 2026): no location events in runs for now (the Events menu's practice still works);
  // 0.5 brings them back (about every other night); set bossNightsOnly to keep them to Saturday / Sunday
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
