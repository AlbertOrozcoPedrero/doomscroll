/**
 * Every tunable number in the game lives here.
 * The numbers are the first difficulty's; `difficulties` says what the others change (difficulty.ts). Test mode (Settings): the same with a free shop.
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
  /** each hand takes this much clout */
  hitCost?: number;
  /** a kind of hand, another after each one, takes all your clout (NightState.taxed) */
  taxed?: true;
  /** after each hand, this many of the next good posts are skipped, with your skips */
  autoSkip?: number;
  /** your friends are off until you've made this many hands */
  offline?: number;
  /** objects can't be used */
  noObjects?: true;
  /** posts liked in this many targets before tonight's can't be liked */
  noRelike?: number;
  /** hands of another kind than tonight's first × this */
  notFirst?: number;
  /** after each hand, this many of the next good posts are liked for you */
  autoLike?: number;
}

/** What a difficulty changes, on top of the ones before it (difficulty.ts) */
export interface Difficulty {
  /** every target × this, in round numbers */
  targets?: number;
  /** everything in the shop costs this much more clout */
  prices?: number;
  /** this many skips fewer on every target */
  fewerSkips?: number;
  /** seconds for each post: then it's skipped (liked, with no skips left) */
  postSeconds?: number;
}

export interface Balance {
  /** The difficulties, in order: the first one is these numbers as they are */
  difficulties: Difficulty[];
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
   *   doodlesChips             Doodles: +chips · glitchMult   Glitch: +Mult
   *   instantClout            Instant: clout if it's still in your saves when you beat the target
   */
  filters: {
    goldHourXMult: number; goldHourFadeChance: number;
    sparkleMultChance: number; sparkleMult: number; sparkleCloutChance: number; sparkleClout: number;
    doodlesChips: number; glitchMult: number; instantClout: number;
  };
  /** Seals (deck.ts → SEALS): #motivation gives this much clout each time it scores in a hand */
  seals: { motivationPerPost: number };
  /**
   * Hands (hands.ts): `size` liked posts make one; `rush`: the Rush each kind starts with. `showValue`: the strip shows
   * the hand's kind and what it's worth as you fill it (off: only its posts). `endAtTarget`: the night ends as soon as
   * the target is reached (off: it always goes on until your hands run out).
   */
  /** rush / dopamine: what a hand of that kind starts with · perLevel: what each level of it adds (hands.ts withHandLevels) */
  hand: { size: number; /** dopamine a hand gets for each good post skipped tonight (Kaede & Kenji) */ perSkipped?: number; rush: Record<HandId, number>; dopamine: Record<HandId, number>; perLevel: Record<HandId, { dopamine: number; rush: number }>; showValue: boolean; endAtTarget: boolean; /** dopamine and Rush are evened out (both become their average) before they multiply (Balatro's Plasma) */ even?: boolean; /** the Rush of the kind of hit you've made most this run × this (Analytics Plus) */ mostRush?: number };
  badPosts: { rageBaitPosts: number; /** Clickbait puts each saved post it takes back somewhere in the next this many posts */ clickbaitSpread: number; /** how many of your saves it takes (× them, rounded up) */ clickbaitShare: number };
  /** foresee: how many upcoming posts are revealed under the post (0 = none; the Reveal upgrade adds to it) */
  /** hands: hands per night · saves: how many posts you can save in a night (bringing one back doesn't give the save back) */
  start: { hands: number; foresee: number; saves: number };
  /** What each step of More Likes (in hits), Night Mode and Sneak Peek adds */
  perLevel: { likes: number; skips: number; foresee: number };
  /** Reveal: at most this many upcoming posts (the strip under the post: 3 rows of 6).
   *  `layers`: they show their rarity, filter and hashtag (false: only their category; the Buffering boss does it too) */
  foresee: { max: number; layers: boolean };

  tags: {
    min: number;
    max: number;
    /** Pick weights: the category's exclusive tag, its 2 shared tags (each), universal tags (each) */
    weights: { own: number; shared: number; universal: number };
    /** Extra weight for the channel's signature tags */
    signatureBonus: number;
  };

  rewards: {
    /** A positive reward can't be multiplied below this */
    minPositive: number;
  };

  /** Sleep is your skips: scrolling past a good post without liking or saving it fills 1/skips of the bar. Full: you can't
   *  skip any more, only like or save. */
  sleep: {
    skips: number;
  };

  /** A run = rounds × 3 nights (run.ts); the third of each has a boss */
  run: { rounds: number };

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
    /** Bedtime: this many hands fewer */
    fewerHands: number;
    /** Paywall: clout each hand takes */
    hitCost: number;
    /** Autoplay: good posts it skips for you after each hand */
    autoSkip: number;
    /** Airplane Mode: hands your friends are off for */
    offline: number;
    /** Old News: how many targets back a like still counts */
    noRelike: number;
    /** Echo Chamber: hands of another kind than the first × this */
    notFirst: number;
    /** Unrealistic Standards: the target × this */
    target: number;
    /** Butterfingers: posts it likes for you after each hand */
    autoLike: number;
  };
  /** Tonight's boss's rules for how hands score (never in BASE: a boss puts them in for its night) */
  tonight?: BossRules;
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


  /** Dopamine you must earn each night or the run ends: one per night, × mult. Round numbers, easy to read and to compare */
  target: { nights: number[]; mult: number };

  /** Morning shop */
  /** Friends (friends.ts): how many fit in the bar, what they cost, what selling one gives back */
  friends: {
    slots: number;
    /** new sets that cost nothing each morning (missing: none) */
    freeSets?: number;
    /** the chance that one that may leave does, after a night · that a hand made gains a level (rule.levelup) */
    leaveChance: number;
    levelChance: number;
    /** the chance that a post you save gets a random layer (rule.savelayer) */
    saveLayerChance: number;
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


  shop: {
    /** TESTING: everything in the shop costs 0 (Test mode turns it on) */
    free: boolean;
    /** what everything costs on top (a difficulty) */
    more?: number;
    /** and how much cheaper it is (Promo Code: 0.25 = 25%) */
    off?: number;
    /** Every price is rounded to a multiple of this (5 → 5, 10, 15…) */
    priceStep: number;
    /** How likely each kind is among a won playable ad's prizes */
    offerKindWeights: { phone: number; category: number };
  };



  /**
   * Playable ads: a minigame post (no Seen value). Playing it gives `play` (one rolled at random),
   * winning lets you pick `winPicks` of `winOffers` free shop offers, losing costs one rolled `lose`.
   * Dopamine amounts are a share of tonight's target (`targetPct`).
   */
  playables: {
    /** Feature flag: false = no minigame posts in the night's feed (the games' code stays; Dec 2026: off for now) */
    on: boolean;
    chances: number[];
    slotMin: number;
    slotMax: number;
    play: PlayableEffect[];
    lose: PlayableEffect[];
    winOffers: number;
    winPicks: number;
    /** The rhythm games (each song's speed is its own: components/minigames/songs.ts): tap on the beat. A tap within `perfect` s of the beat is perfect, within `ok` s ok; the
     *  score is the share of notes you got (an ok is worth `okWorth`, a tap on nothing takes `strayCost` off): `pass` to win */
    skipBeat: {
      perfect: number;
      ok: number;
      /** in the practice, instead of `ok`: wide, to find out how late your taps get here (beatLogic.ts `delay`), and that delay at most */
      learn: number;
      maxDelay: number;
      okWorth: number;
      /** a tap on nothing: what it takes off the score (in notes), how far ahead it spoils your next one (beats) */
      strayCost: number;
      spoil: number;
      /** seconds: a second tap this soon after a good one is only a bounce; one this late was for the note that just went by */
      bounce: number;
      late: number;
      pass: number;
      superb: number;
    };
    /** Falling tiles (tileSongs.ts), judged with skipBeat's numbers: a long one can be let go `letGo` s before its end, and your finger can be `wander` lanes off its path (further: for `letGo` s); every `every` in a row your points count one time more, `times` at most */
    tiles: { letGo: number; wander: number; every: number; times: number };
  };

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
    /** seconds for each post (missing: no hurry) */
    postSeconds?: number;
  };


  /** Category upgrades: per level, +seenPerLevel chips on its posts' Seen, +likePerLevel Mult on their Like (good categories only) */
  /** Post upgrades: per level of a category, on its posts */
  categoryPerk: { seenPerLevel: number; likePerLevel: number; maxLevel: number };

  costs: { /** each level of a category costs this many times the one before */ growth: number; categoryPerk: number };
  /** Subscriptions (economy.ts UPGRADES), each in two steps; a list: what you have with the first, and with its Plus */
  subs: {
    /** what each step costs */
    price: number;
    /** For You: more cards in Suggested for you */
    cards: number[];
    /** Promo Code: how much cheaper the shop is */
    off: number[];
    /** Crypto Wallet: clout.interestMax */
    interest: number[];
    /** Screen Recorder: more saves */
    saves: number[];
    /** Fast Wi-Fi: how much less Refresh costs */
    refresh: number[];
    /** VIP List, Talent Scout: how many times as often Rare friends show up, and ones that come Hyped, Trending or Viral */
    vip: number[];
    scout: number[];
    /** Block Button: what changing the boss costs */
    boss: number;
    /** Analytics Plus: your most made hit's Rush × this */
    mostRush: number;
  };
}

/** A slot count at or above this means "no limit" (the UI hides it) */
export const UNLIMITED_SLOTS = 99;

export const BASE: Balance = {
  difficulties: [
    {},
    { targets: 1.2 },
    { prices: 1, postSeconds: 5 },
    { fewerSkips: 3, postSeconds: 3 },
  ],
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
    dopamine: { none: 5, twoPair: 10, triple: 15, full: 20, four: 25, five: 30 },
    perLevel: {
      none: { dopamine: 25, rush: 1 }, twoPair: { dopamine: 20, rush: 1 }, triple: { dopamine: 15, rush: 1 },
      full: { dopamine: 10, rush: 1 }, four: { dopamine: 12, rush: 2 }, five: { dopamine: 15, rush: 2 },
    },
    showValue: false, endAtTarget: true,
  },
  // Rage bait: you can't like this many good posts after it
  badPosts: { rageBaitPosts: 3, clickbaitSpread: 10, clickbaitShare: 0.5 },
  // Balatro's Wild / Glass (×2, 1 in 4 breaks) / Lucky (1 in 5 +20 Mult, 1 in 15 $20), scaled to our hands (Sparkle's Rush: 1 in 3)
  // (Dec 2026: 3 filters, each with its own look on the post: Black & White, Gold Hour, Sparkle)
  filters: {
    goldHourXMult: 1.5, goldHourFadeChance: 0.25,
    sparkleMultChance: 1 / 3, sparkleMult: 15, sparkleCloutChance: 1 / 15, sparkleClout: 10,
    doodlesChips: 30, glitchMult: 4, instantClout: 3,
  },
  start: { hands: 4, foresee: 3, saves: 5 },
  perLevel: { likes: 1, skips: 2, foresee: 1 },
  foresee: { max: 18, layers: true },

  tags: { min: 0, max: 3, weights: { own: 3, shared: 2, universal: 1 }, signatureBonus: 2 },

  rewards: { minPositive: 1 },

  sleep: { skips: 20 },

  run: { rounds: 8 },

  bosses: { firstHand: 0.5, moreBad: 4, skips: 0.5, lowEffort: 0.5, ghosted: 1, repost: 0.25, fewerHands: 1, hitCost: 2, autoSkip: 2, offline: 2, noRelike: 1, notFirst: 0.5, target: 2, autoLike: 2 },

  events: { maxActionsPerEvent: 8, maxActionsPerNight: 400, logSize: 40 },

  categories: {
    // every suit is the same for now (their own identities come later); ads stay bad
    pets: { view: [5, 5], like: [1, 1], sleep: 0, weight: 0.95 },
    food: { view: [5, 5], like: [1, 1], sleep: 0, weight: 0.95 },
    travel: { view: [5, 5], like: [1, 1], sleep: 0, weight: 0.95 },
    ads: { view: [0, 0], like: [0, 0], sleep: 0, weight: 1 },
    fitness: { view: [5, 5], like: [1, 1], sleep: 0, weight: 0.95 },
  },


  // Balatro's (white stake), but never less than the one before; a round of 3 per line, its boss last. (scripts/balance-lab.ts)
  target: {
    nights: [
      300, 450, 600,
      800, 1200, 1600,
      2000, 3000, 4000,
      5000, 7500, 10000,
      11000, 16500, 22000,
      25000, 30000, 40000,
      45000, 55000, 70000,
      75000, 85000, 100000,
    ],
    mult: 1,
  },

  // Balatro: 5 joker slots, jokers $4–$8+, sold for half
  friends: {
    leaveChance: 1 / 6, levelChance: 1 / 4, saveLayerChance: 1 / 4,
    slots: 6, price: { common: 4, uncommon: 6, rare: 8, legend: 10 }, sellShare: 0.5,
    // legends (0) only come out of find.legend, never in the shop's row
    // Balatro's reroll is $5 +$1, ours starts a little lower (prices are lower)
    weight: { common: 2.5, uncommon: 2, rare: 1.4, legend: 0 }, newSetBase: 4, newSetStep: 1,
    // (as on a post. Balatro: a joker in 27 has an edition: +50, +10 or ×1.5, for $2, $3, $5)
    buzz: { hyped: 100, trending: 15, viral: 2, odds: { rare: 0.05, trending: 0.03, viral: 0.03 }, price: { rare: 2, trending: 3, viral: 5 } },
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

  // switched off (Albert, 2026-12-26): what it's for is still being thought about; true brings the whole chat back

  shop: {
    free: false,
    priceStep: 1,
    // category upgrades are off for now (weight 0)
    offerKindWeights: { phone: 2, category: 0 },
  },



  playables: {
    // switched off (Albert, Dec 2026): no minigames during the night for now; true brings them back
    on: false,
    chances: [0.55, 0.2],
    slotMin: 4,
    slotMax: 28,
    play: [{ kind: 'sleep', amount: -6 }, { kind: 'likes', amount: 1 }],
    lose: [{ kind: 'dopamine', targetPct: 0.1 }, { kind: 'sleep', amount: 12 }],
    winOffers: 5,
    winPicks: 2,
    skipBeat: { perfect: 0.085, ok: 0.16, learn: 0.22, maxDelay: 0.15, okWorth: 0.7, strayCost: 0.5, spoil: 1, bounce: 0.09, late: 0.28, pass: 0.6, superb: 0.9 },
    tiles: { letGo: 0.25, wander: 0.95, every: 10, times: 4 },
  },

  editions: { hypedChips: 100, trendingMult: 15, viralXMult: 2 },

  rarity: { rare: 0.04, viral: 0.006 },

  night: { maxCarrySleep: 95 },





  categoryPerk: { seenPerLevel: 2, likePerLevel: 1, maxLevel: 10 },

  // Balatro's vouchers: pairs, each step $10
  subs: {
    price: 10,
    cards: [1, 2], off: [0.25, 0.5], interest: [10, 20], saves: [1, 2], refresh: [2, 3], vip: [2, 3], scout: [2, 4],
    // (Balatro's boss reroll is $10)
    boss: 5,
    mostRush: 1.5,
  },
  // in clout
  costs: {
    growth: 1.5,
    categoryPerk: 10,
  },
};

/** Rounds a price to the shop's step (multiples of 5), never below one step unless it's free. */
export const roundPrice = (v: number, b: Balance) => (v <= 0 ? 0 : Math.max(b.shop.priceStep, Math.round(v / b.shop.priceStep) * b.shop.priceStep));

/** What something in the shop costs: its price, what the difficulty adds, and Promo Code's discount (nothing in Test mode, where it's free) */
export const shopPrice = (price: number, b: Balance) => (b.shop.free ? 0 : discounted(price + (b.shop.more ?? 0), b));
/** A price with Promo Code's discount: whole, and never free */
export const discounted = (price: number, b: Balance) => (b.shop.off && price > 0 ? Math.max(1, Math.floor((price + 0.5) * (1 - b.shop.off))) : price);

/** What you have with `level` steps of a subscription, from its list in `subs` (none: 0) */
export const withSteps = (list: number[], level: number | undefined) => (level ? list[Math.min(level, list.length) - 1] : 0);

let testBalance: Balance | undefined;
/** The game's numbers. Test mode (Settings, remove before release): everything in the shop is free, refresh too and with
 *  no limit, and you start with one more hit. */
export function getBalance(test = false): Balance {
  if (!test) return BASE;
  return (testBalance ??= { ...BASE, shop: { ...BASE.shop, free: true }, start: { ...BASE.start, hands: BASE.start.hands + 1 } });
}
