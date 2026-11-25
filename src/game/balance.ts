/**
 * Every tunable number in the game lives here.
 * Difficulty presets are partial overrides that get deep-merged onto BASE.
 */

/** One possible Play / Lose effect of a playable ad */
export type PlayableEffect =
  | { kind: 'dopamine'; targetPct: number }
  | { kind: 'battery'; pct: number }
  | { kind: 'sleep'; amount: number }
  | { kind: 'likes'; amount: number };

/** Friend roles with numbers in friendFx (see friends.ts) */
export type FriendFxId =
  | 'catAdd' | 'pairAdd' | 'pairMult' | 'charge' | 'perFriend' | 'anyAdd' | 'anyMult' | 'remove' | 'foresee' | 'foreseeBig' | 'foreseeRare' | 'foreseeLegend'
  | 'gambler' | 'icecream' | 'simp' | 'mathnerd' | 'regular' | 'stargazer' | 'glowguru' | 'doomer' | 'tarot' | 'psychic' | 'loner' | 'stuntkid' | 'hater' | 'screenshotter' | 'grandma'
  | 'minimalist' | 'likesaver' | 'reportsaver' | 'sharesaver' | 'sponsor' | 'planner' | 'trendsetter'
  | 'earlybird' | 'hacker'
  | 'stan' | 'witch' | 'picky' | 'shopaholic' | 'nostalgic'
  | 'dreamer' | 'coach' | 'littlebro'
  | 'situationship' | 'ramen' | 'partyanimal' | 'bookworm' | 'rideordie' | 'wrestler' | 'ghost';

/**
 * Feature flags: a feature that's off is hidden (its button) and never rolled (its bonus); its code stays.
 *   share      the Share button and every post's share bonus
 *   report     the Report button
 *   follow     the Follow button (and followed accounts in the feed)
 *   save       the Save-for-later button (and saved posts coming back)
 *   likeBonus  a like's extra (less sleepiness, the next post, an item, a pack)
 *   goSleep    the "Sleep: +N 🧠" button (go to sleep on purpose for a bonus once the target is met)
 *   battery    the phone's battery: swipes drain it, 0% ends the night. Off: no battery at all (hidden, never drains,
 *              battery items / upgrade / bosses / skip reward not offered; battery rewards in minigames are
 *              left out and battery penalties of location events become sleepiness instead)
 */
export interface Features {
  share: boolean;
  report: boolean;
  follow: boolean;
  save: boolean;
  likeBonus: boolean;
  goSleep: boolean;
  battery: boolean;
}

export interface Balance {
  /** Feature flags (see Features) */
  features: Features;
  /**
   * Clout: the shop's money (Balatro's $), apart from dopamine (the night's score). Every night you pass pays
   * perNight (by night: a weekday, Saturday's minor boss, Sunday's boss), + perUnusedLike for each like left,
   * + 1 for every interestPer you hold (at most interestMax). A run starts with `start`.
   */
  clout: { start: number; perNight: { normal: number; minor: number; major: number }; perUnusedLike: number; interestPer: number; interestMax: number };
  /**
   * The deck (deck.ts): perSuit posts of each of the 4 suits + ads at the start of a run.
   * Deck items (Glow Up, Go Viral, Rebrand) show `choices` random posts of the deck; you pick up to `picks`.
   */
  deck: { perSuit: number; ads: number; choices: number; picks: number; sealPicks: number };
  /**
   * Filters (Balatro's Enhancements, deck.ts → FILTERS). Points / Mult on Seen and Like alike.
   *   sharpenPoints, bwPoints   +Points (Black & White: no category)
   *   saturateMult              +Mult (in the +Mult pool)
   *   flashXMult, flashDelete   ×Mult; chance it's deleted from your feed (after tonight)
   *   spotlightXMult, spotlightWindow  ×Mult on a post for each Spotlight post among the next `window`
   *   goldHourClout             clout for each Gold Hour post you didn't reach this pass when the night ends
   *   sparkleMultChance / sparkleMult, sparkleCloutChance / sparkleClout   Sparkle's luck (+Mult, clout)
   */
  filters: {
    sharpenPoints: number; bwPoints: number; saturateMult: number; flashXMult: number; flashDelete: number;
    spotlightXMult: number; spotlightWindow: number; goldHourClout: number;
    sparkleMultChance: number; sparkleMult: number; sparkleCloutChance: number; sparkleClout: number;
  };
  /**
   * Streaks, each its own (numbers still to tune): +perPost Mult for each post of the same category in a row
   * (2 in a row: +1, 3: +2…), at most +maxMult, in the +Mult pool (with Trending).
   *   seen  posts of the same category SEEN in a row: on their Seen value; an ad resets it
   *   like  posts of the same category LIKED in a row: on their Like value; liking another category resets it
   *         (posts you scroll past without a like don't)
   */
  streak: { seen: { perPost: number; maxMult: number }; like: { perPost: number; maxMult: number } };
  /** Seals (deck.ts → SEALS): #motivation gives this much clout per like; #chaos: chance of a feed item when scrolled past unliked */
  seals: { motivationBank: number; chaosChance: number };
  /** foresee: how many upcoming posts are revealed under the post (0 = none; friends, the Reveal upgrade and items add to it) */
  start: { likes: number; reports: number; follows: number; saves: number; shares: number; battery: number; foresee: number };
  /** Gained per upgrade level */
  perLevel: { likes: number; reports: number; follows: number; saves: number; battery: number; foresee: number };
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
    /** Multiplier on negative rewards (doom news, ex…) */
    negativeMult: number;
    /** A positive reward can't be multiplied below this */
    minPositive: number;
  };

  sleep: {
    basePerPost: number;
    idlePerSec: number;
    /** After this many posts in one night, every post adds `lateExtra` more */
    lateAfterPosts: number;
    lateExtra: number;
    /** Late Coffee upgrade: −x sleep gain per level */
    coffeePerLevel: number;
    /**
     * Real-time pressure: idle drift grows by this much per second for every minute
     * the night has lasted (0 = off). Used by the hardest difficulty.
     */
    timeRampPerMinute: number;
    /** Late Coffee can't cut sleep gain below this multiplier */
    coffeeMinMult: number;
    /** Sleepiness a post adds never goes below this (so calming posts don't lower it) */
    minPerPost: number;
    /** A post shows its sleepiness effect when its category adds/removes at least this much */
    showEffectAt: number;
    /** Drowsy pulse thresholds (sleepiness %) */
    drowsyAt: number;
    veryDrowsyAt: number;
  };

  /** A run = weeks × 7 nights (Mon–Sun); every Sunday is a boss night, one boss per week */
  run: { weeks: number };

  /** Items: bag size and what each one does (see items.ts; every item runs as event actions) */
  items: {
    slots: number;
    /** How often an item of each rarity shows up in item offers / packs / skip rewards / gifts (per item) */
    rarityWeights: { common: number; uncommon: number; rare: number; legend: number };
    /** Battery: Power Bank / Fast Charger, +% of max battery */
    powerBankBatteryPct: number;
    fastChargerBatteryPct: number;
    /** Sleepiness: Espresso Shot / Energy Drink, − sleepiness points */
    espressoSleep: number;
    energyDrinkSleep: number;
    /** Charges, tonight: Like Coupon / Like Bundle / Like Storm, Share Pass / Share Spree, Bookmark */
    likeCouponLikes: number;
    likeBundleLikes: number;
    likeStormLikes: number;
    sharePassShares: number;
    shareSpreeShares: number;
    bookmarkSaves: number;
    /** Dopamine Hit: + this share of tonight's target */
    dopamineHitPct: number;
    /** Double Down / Big Double Down: doubles tonight's 🧠 so far, adding at most this (All In: no max) */
    doubleDownMax: number;
    bigDoubleDownMax: number;
    /** Friend Request / Two Requests / Group Invite: random friends you don't have (if you have room) */
    friendsUncommon: number;
    friendsRare: number;
    friendsLegend: number;
    /** Upgrade Token / Upgrade ×2 / Upgrade ×3: random account upgrade levels */
    upgradesUncommon: number;
    upgradesRare: number;
    upgradesLegend: number;
    /** Peek / Sneak Preview / Spoiler Alert / Crystal Ball: reveal this many more upcoming posts tonight, 1 less each scroll */
    revealCommon: number;
    revealUncommon: number;
    revealRare: number;
    revealLegend: number;
    /** (retired) Tune In items: offer weight × this each */
    tuneInWeight: number;
    /** Rebrand items (one per deck suit, uncommon): offer weight × this each, so the 4 together are about as likely as 2 other uncommons */
    rebrandWeight: number;
  };

  /** Skipping a (non-boss) night gives one of these */
  skip: {
    /** Clout reward: base + perWeek × (week − 1) */
    cloutBase: number;
    cloutPerWeek: number;
    /** Odds of each reward kind (relative weights) */
    kindWeights: { clout: number; item: number; category: number; buff: number };
    /** "Next night" buff options (one is picked at random) */
    buffSeenAdd: [number, number];
    buffLikes: number;
    buffReports: number;
    buffBatteryPct: number;
  };

  /** Weekend bosses (Saturday minor, Sunday major) */
  bosses: {
    /** Low Power Mode: battery per swipe × this */
    lowPowerBatteryMult: number;
    /** Sunday Burnout: every 🧠 gain × this (rounded down) */
    burnoutMult: number;
    /** Algorithm Fatigue: −x per post of that category seen this week, down to floor */
    fatiguePerSeen: number;
    fatigueFloor: number;
    /** Overexposed: −x per post of that category liked this week, down to floor */
    overexposedPerLike: number;
    overexposedFloor: number;
    /** Group Chat Muted: only this many friends (from the left) work tonight */
    mutedActive: number;
    /** Saturday (minor) bosses */
    adBreakMult: number;
    lateShiftSleep: number;
    slumpMult: number;
    dimBatteryMult: number;
  };

  /**
   * Packs: base price and how often each kind shows up (weight 0 = hidden), and the three tiers:
   * basic (no prefix), trending (more cards), viral (keep 2).
   */
  packs: {
    kinds: Record<'friends' | 'phone' | 'feed' | 'category' | 'items', { price: number; weight: number }>;
    tiers: Record<'basic' | 'trending' | 'viral', { size: number; picks: number; priceMult: number; weightMult: number }>;
  };

  /** Event triggers (apps / friends / items reacting to what you do): safety caps */
  events: {
    /** Actions one event can cause in total (all apps + friends together) */
    maxActionsPerEvent: number;
    /** Actions a whole night can cause */
    maxActionsPerNight: number;
    /** Entries kept in the night's event log */
    logSize: number;
  };

  /**
   * Per-category rewards: base Seen and Like 🧠 (random in [min, max]), sleepiness added per
   * post (on top of sleep.basePerPost; negative wakes you up) and how often it shows up.
   */
  categories: Record<
    'pets' | 'memes' | 'food' | 'travel' | 'friends' | 'drama' | 'news' | 'ads' | 'crypto' | 'asmr' | 'ex' | 'fitness',
    { view: [number, number]; like: [number, number]; sleep: number; weight: number }
  >;

  /**
   * Friend effects, by role (see friends.ts: the roster is generated from roles): the number each one uses.
   * Friends don't level up: you can have each friend once.
   *   catAdd   common: [see] / [like] / [share] +N on one category
   *   pairAdd  uncommon: +N on a pair of categories      pairMult  uncommon: ×N on a pair
   *   charge   +N likes / shares / reports every night   perFriend +N per friend you have
   *   anyAdd   uncommon: [see] / [like] / [share] any post +N                 anyMult   legend (your dad): [see] every post ×N
   *   remove   rare: a bad category never shows up
   * Most friends have one role each, named after the friend; their other fixed numbers are in friendRules.
   */
  friendFx: Record<FriendFxId, number>;
  /** More fixed numbers of some friends (their main number is in friendFx) */
  friendRules: {
    /** The Gambler: every Nth post */
    gamblerEvery: number;
    /** The Regular: every Nth like */
    regularEvery: number;
    /** The Psychic: the post of the night to like and share */
    psychicSlot: number;
    /** The Stunt Kid: likes it costs every night */
    stuntLikes: number;
    /** The Hacker: posts first..last count their Seen twice */
    hackerSlots: [number, number];
    /** The Situationship: chance to leave after each like */
    situationshipLeave: number;
    /** The Ramen Guy: his × drops this much per post seen since he came; leaves at ×1 */
    ramenDecay: number;
    /** The Party Animal: × on Seen and Like of the posts he lasts */
    partyMult: number;
    /** The Ride-or-Die: covers for you with at least this share of the target; next night starts at this sleepiness */
    bonesMinPct: number;
    bonesSleep: number;
    /** The Ghost: nights before unfriending him clones a friend */
    ghostNights: number;
  };

  /**
   * App effects, by app id (see apps.ts for what each one does), like friends: value at level L is
   * base + perLevel × (L − 1); the same app from another promoted post levels it up (to apps.maxLevel).
   * Apps not listed here (Ex-Blocker, Lofi Radio, Mirror) don't level. Fractions: −15% = 0.15.
   */
  appFx: Record<
    | 'snappy' | 'threadly' | 'memedex' | 'pawprint' | 'doomshield' | 'foodiecam' | 'nightmode' | 'batterysaver'
    | 'raredar' | 'streaks' | 'likefarm' | 'hypehouse' | 'hodl' | 'snitch' | 'combocoach' | 'doubletap' | 'repost' | 'wishlist',
    { base: number; perLevel: number }
  >;
  /** Streaks: +1 more every this many posts tonight */
  streaksEvery: number;

  /** Dopamine you must earn each night or the run ends: base + perNight·n + accel·n² (n = night − 1), × mult */
  target: { base: number; perNight: number; accel: number; mult: number };

  /** Morning shop */
  shop: {
    /** TESTING: everything in the shop costs 0 (the Test difficulty turns it on) */
    free: boolean;
    /** Every price is rounded to a multiple of this (5 → 5, 10, 15…) */
    priceStep: number;
    /** Feed offers: weight of "Show more <good>", "Show less <bad>", "Show less <good>" */
    feedOfferWeights: { more: number; lessBad: number; lessGood: number };
    /** Random single offers of any kind (account / feed / category / friend / item) */
    offers: number;
    /** How likely each kind is to fill an offer slot */
    offerKindWeights: { phone: number; feed: number; category: number; friends: number; items: number };
    /** Random packs (any kind, any tier) */
    packOffers: number;
    /** Price of single friend / item offers by rarity */
    friendPrice: { common: number; uncommon: number; rare: number };
    itemPrice: { common: number; uncommon: number; rare: number; legend: number };
    rerollBase: number;
    rerollStep: number;
    /** Refreshes allowed per morning (friends/apps can add more) */
    maxRefreshes: number;
    /** Pack prices grow this much per night */
    packPriceGrowthPerNight: number;
  };

  /** sellValue is per level (like unfriending). maxLevel: the same app again levels it up to this. */
  apps: { slots: number; maxLevel: number; rarityWeights: { common: number; uncommon: number; rare: number }; sellValue: { common: number; uncommon: number; rare: number } };

  /**
   * unfriendValue: clout back when you remove a friend, by rarity (legends like rares). You can have each friend once.
   * rarityWeights: the share of friend offers (packs, shop, grants) each rarity gets; within a rarity every friend has the same chance,
   * so adding friends to a rarity never changes how often that rarity shows up.
   */
  friends: { slots: number; rarityWeights: { common: number; uncommon: number; rare: number; legend: number }; unfriendValue: { common: number; uncommon: number; rare: number } };

  /**
   * Promoted-app posts in the feed. Installing one plays a real rewarded ad, then the app
   * lands in your dock. `chances[i]` is the chance of an (i+1)-th app ad that night.
   */
  appAds: { chances: number[]; slotMin: number; slotMax: number };

  /**
   * Playable ads: a minigame post (no Seen value). Playing it gives `play` (one rolled at random),
   * winning lets you pick `winPicks` of `winOffers` free shop offers, losing costs one rolled `lose`.
   * Dopamine amounts are a share of tonight's target (`targetPct`).
   */
  /** Saved posts: each one comes back the next night as a fresh copy, on a random slot (if you're still awake) */
  comebacks: { slotMin: number; slotMax: number };
  playables: {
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
    /** reward: every effect applies; gift: chance of a random item, else (chance) a free pack */
    events: Record<string, { seconds: number; taps: number; reward: PlayableEffect[]; gift: { item: number; pack: number }; penalty: PlayableEffect }>;
  };

  /** Real (monetization) ads. See src/ads */
  monetization: {
    /** Rewarded "stay awake" per night (offered only if the target isn't met) */
    revivesPerNight: number;
    reviveSleep: number;
    reviveBatteryPct: number;
  };

  /** Battery only drains when you swipe to the next post. */
  battery: { perSwipe: number };

  /** Ads: always bad, can't be interacted with. Ad Blocker multiplies their frequency per level. */
  ads: { blockFactorPerLevel: number; maxBlockLevel: number };

  /** Repeat-category fatigue. decay 1 = off (default); kept for friends/bosses that may want it */
  tolerance: { decay: number; floor: number };

  /**
   * Editions (Balatro style) on a post's 🧠 = Points × Mult, Seen and Like alike:
   *   rare      (Foil)        +rarePoints Points, first (before upgrades, combos, friends)
   *   trending  (Holographic) +trendingMult Mult, added to the other +Mult (streaks) before combos' ×Mult
   *   viral     (Polychrome)  ×viralXMult, last (after friends, combos, bosses, retriggers)
   */
  editions: { rarePoints: number; trendingMult: number; viralXMult: number };

  rarity: {
    rare: number;
    viral: number;
    rareMult: number;
    viralMult: number;
    rarePerAlgoLevel: number;
    viralPerAlgoLevel: number;
  };

  /** recharge: % of battery the phone gains between nights (battery carries over) */
  /**
   * Between nights: recharge = battery % gained after falling asleep (the phone wasn't on the charger),
   * sleepRecharge = battery % after Go sleep (you put it on the charger), deadSleepRecover = sleepiness
   * points you recover when the phone died (it charges to deadRecharge but you slept badly).
   * goSleepBonus: going to sleep on purpose gives +pct of tonight's 🧠, MORE the sleepier you are
   * (sleepiness below `below`): push your luck. Falling asleep or a dead phone gives no bonus.
   */
  night: {
    goSleepBonus: { below: number; pct: number }[]; forgotChargeChance: number; forgotChargeLevel: number; recharge: number; sleepRecharge: number; deadSleepRecover: number;
    /** Battery % after the phone died (it charged all night) */
    deadRecharge: number;
    /** Sleepiness carried into a night is capped here */
    maxCarrySleep: number;
  };

  combo: {
    /** Chance a (positive-type) post carries a combo */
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

  /** Followed accounts: chance that a post of their category comes from one of them */
  follow: { chance: number };
  /**
   * Sharing a post with a friend of its category (one share per friend per night). Every post has one
   * share bonus, rolled with `weights`: 🧠, less sleepiness, "the next [X] post", a free item or a free pack.
   */
  share: {
    weights: Record<'dopamine' | 'sleep' | 'next' | 'item' | 'pack', number>;
    /** 🧠 = post's base like × this (at least `dopamineMin`) */
    dopamineMult: number;
    dopamineMin: number;
    /** The "next" share also gives a little 🧠 now: base like × this (at least `nextBrainsMin`) */
    nextBrainsMult: number;
    nextBrainsMin: number;
    /** Sleepiness removed */
    sleep: number;
  };
  /**
   * Likes can carry an extra too (same kinds as shares, the good ones rarer): `chance` of a good post
   * (never one with a combo). A like with an item / pack / next extra gives `combo.likeFactor` of its 🧠.
   */
  likeBonus: { chance: number; weights: Record<'sleep' | 'next' | 'item' | 'pack', number>; sleep: number };
  /**
   * Rare / viral posts give better bonuses: next / item / pack weigh × `goodMult` on their share and like
   * extra, their like carries an extra more often (`likeChance`), and `double` is the chance of a second bonus.
   */
  rareBonus: { goodMult: { rare: number; trending: number; viral: number }; likeChance: { rare: number; trending: number; viral: number }; double: { rare: number; trending: number; viral: number } };
  /** "The next [X] post" effects (shares, likes): a Mult or a flat 🧠, on the post's own category or another good one */
  next: { mults: number[]; adds: number[]; addChance: number; sameTypeChance: number };
  /** Free packs (shares, likes, events): how likely each tier is (kinds use packs.kinds weights) */
  giftPacks: { tierWeights: { basic: number; trending: number; viral: number } };

  /** Reports only last for the current night */
  report: { factor: number; min: number };

  /** "Show more / less <type>": each level is ±stepPct frequency (linear, e.g. 5% per level) */
  typeBias: { stepPct: number; maxLevel: number; /** a category is never rarer than this × normal */ minWeight: number };

  /** Category upgrades: flat 🧠 per level on posts of that category, when SEEN or when LIKED (good categories only) */
  /** Post upgrades (Boost pack): per level of a category, on its posts */
  categoryPerk: { seenPerLevel: number; likePerLevel: number; sharePerLevel: number; maxLevel: number; goingViralWeight: number };

  costs: {
    growth: number;
    battery: number;
    likes: number;
    reports: number;
    follows: number;
    saves: number;
    coffee: number;
    algorithm: number;
    adblock: number;
    foresee: number;
    typeBias: number;
    /** Feed tweaks get pricier more gently than other upgrades */
    typeBiasGrowth: number;
    categoryPerk: number;
  };
}

/** A slot count at or above this means "no limit" (the UI hides it) */
export const UNLIMITED_SLOTS = 99;

export type Difficulty = 'easy' | 'normal' | 'hard' | 'test';

export const BASE: Balance = {
  // deck redesign (Nov 2026): off for now, the code stays
  features: { share: false, report: false, follow: false, save: false, likeBonus: false, goSleep: false, battery: false },
  // Balatro-like: $4 to start, $3 / $4 / $5 per night, $1 per like left, $1 interest per $5 (max $5)
  clout: { start: 4, perNight: { normal: 3, minor: 4, major: 5 }, perUnusedLike: 1, interestPer: 5, interestMax: 5 },
  // 4 × 13 + 12 ads = 64 posts
  // seal items pick 1 of the 6 (seals are stronger than editions)
  deck: { perSuit: 13, ads: 12, choices: 6, picks: 3, sealPicks: 1 },
  // #motivation: +1 clout per like (Gold seal)
  seals: { motivationBank: 1, chaosChance: 0.5 },
  streak: { seen: { perPost: 1, maxMult: 5 }, like: { perPost: 1, maxMult: 5 } },
  // Balatro's Bonus +30 / Mult +4 / Glass ×2 (1 in 4) / Steel ×1.5 / Stone +50 / Gold $3 / Lucky 1 in 5 +20 Mult, 1 in 15 $20, scaled to our Points
  filters: {
    sharpenPoints: 5, bwPoints: 8, saturateMult: 1, flashXMult: 2, flashDelete: 0.25,
    spotlightXMult: 1.5, spotlightWindow: 3, goldHourClout: 3,
    sparkleMultChance: 0.2, sparkleMult: 4, sparkleCloutChance: 1 / 15, sparkleClout: 20,
  },
  start: { likes: 5, reports: 1, follows: 0, saves: 0, shares: 1, battery: 100, foresee: 0 },
  perLevel: { likes: 1, reports: 1, follows: 1, saves: 1, battery: 15, foresee: 1 },
  foresee: { max: 18, maxLevel: 6 },
  maxUpgradeLevel: 10,

  tags: { min: 0, max: 3, weights: { own: 3, shared: 2, universal: 1 }, signatureBonus: 2 },

  rewards: { positiveMult: 1, negativeMult: 1, minPositive: 1 },

  sleep: { basePerPost: 2.2, idlePerSec: 0, lateAfterPosts: 35, lateExtra: 1, coffeePerLevel: 0.08, coffeeMinMult: 0.2, minPerPost: 0, timeRampPerMinute: 0, showEffectAt: 3, drowsyAt: 90, veryDrowsyAt: 95 },

  run: { weeks: 3 },

  items: {
    // 3 at most (Balatro-like); the items bar shows the empty slots dashed
    slots: 3, // Balatro-like: 3 items at most (a full bag takes no more)
    // per item, by rarity: about 54% common, 34% uncommon, 11% rare, 1.6% legend (5 / 8 / 8 / 4 items)
    rarityWeights: { common: 8, uncommon: 4, rare: 1.5, legend: 0.4 },
    powerBankBatteryPct: 15,
    fastChargerBatteryPct: 30,
    espressoSleep: 15,
    energyDrinkSleep: 30,
    likeCouponLikes: 1,
    likeBundleLikes: 2,
    likeStormLikes: 3,
    sharePassShares: 1,
    shareSpreeShares: 2,
    bookmarkSaves: 1,
    dopamineHitPct: 0.1,
    doubleDownMax: 50,
    bigDoubleDownMax: 100,
    friendsUncommon: 1,
    friendsRare: 2,
    friendsLegend: 3,
    upgradesUncommon: 1,
    upgradesRare: 2,
    upgradesLegend: 3,
    revealCommon: 4,
    revealUncommon: 8,
    revealRare: 12,
    revealLegend: 18,
    tuneInWeight: 0.25,
    rebrandWeight: 0.5,
  },

  skip: {
    cloutBase: 4,
    cloutPerWeek: 1,
    // category upgrades are off for now (weight 0)
    kindWeights: { clout: 25, item: 25, category: 0, buff: 30 },
    buffSeenAdd: [4, 8],
    buffLikes: 2,
    buffReports: 1,
    buffBatteryPct: 20,
  },

  bosses: { lowPowerBatteryMult: 2, burnoutMult: 0.5, fatiguePerSeen: 0.03, fatigueFloor: 0.5, overexposedPerLike: 0.05, overexposedFloor: 0.5, mutedActive: 2, adBreakMult: 2, lateShiftSleep: 1, slumpMult: 0.75, dimBatteryMult: 1.5 },

  packs: {
    kinds: {
      // prices in clout (Balatro-like: packs 4 / 6 / 8)
      friends: { price: 4, weight: 2 },
      phone: { price: 4, weight: 1 }, // (off in the vouchers system: account upgrades come as weekly vouchers)
      feed: { price: 4, weight: 0 }, // feed tweaks are off for now
      category: { price: 4, weight: 1 }, // the Boost pack: post upgrades
      items: { price: 4, weight: 1 },
    },
    tiers: {
      basic: { size: 3, picks: 1, priceMult: 1, weightMult: 3 },
      trending: { size: 5, picks: 1, priceMult: 1.5, weightMult: 1.5 },
      viral: { size: 5, picks: 2, priceMult: 2, weightMult: 0.6 },
    },
  },

  events: { maxActionsPerEvent: 8, maxActionsPerNight: 400, logSize: 40 },

  categories: {
    // every good category is the same for now (their own identities come later); the bad ones stay bad
    pets: { view: [2, 5], like: [5, 11], sleep: 1, weight: 0.95 },
    memes: { view: [2, 5], like: [5, 11], sleep: 1, weight: 0.95 },
    food: { view: [2, 5], like: [5, 11], sleep: 1, weight: 0.95 },
    travel: { view: [2, 5], like: [5, 11], sleep: 1, weight: 0.95 },
    friends: { view: [2, 5], like: [5, 11], sleep: 1, weight: 0.95 },
    drama: { view: [2, 5], like: [5, 11], sleep: 1, weight: 0.95 },
    news: { view: [-6, -2], like: [0, 2], sleep: -4, weight: 0.9 },
    ads: { view: [-4, -2], like: [0, 0], sleep: 3.5, weight: 1 },
    crypto: { view: [2, 5], like: [5, 11], sleep: 1, weight: 0.95 },
    asmr: { view: [2, 5], like: [5, 11], sleep: 1, weight: 0.95 },
    ex: { view: [-8, -4], like: [-10, -6], sleep: -5, weight: 0.35 },
    fitness: { view: [2, 5], like: [5, 11], sleep: 1, weight: 0.95 },
  },

  friendFx: {
    // toned down: friends were too strong
    catAdd: 2,
    pairAdd: 3,
    pairMult: 1.5,
    charge: 1,
    // The Networker / Clout Chaser / Connector: +N per friend you have (themselves included)
    perFriend: 3,
    anyAdd: 6,
    // Your dad: ×3 on every good post
    anyMult: 3,
    remove: 0,
    // Reveal friends (The Snoop / The Insider / The Oracle / Your grandpa): reveal +N upcoming posts
    foresee: 2,
    foreseeBig: 5,
    foreseeRare: 9,
    foreseeLegend: 18,
    // ---- friends with their own role (friends.ts) ----
    gambler: 0.5, // chance of an item on every 8th post
    icecream: 5, // [see] +N on the first post, 1 less each post
    simp: 1, // +1 like per report you'd have, no reports
    mathnerd: 5, // [like] +N on Fibonacci posts
    regular: 2, // every 6th like ×N
    stargazer: 0.25, // chance a like levels its category
    glowguru: 0, // rare posts go viral
    doomer: 1, // [see] +N per bad post seen tonight
    tarot: 1, // items every night
    psychic: 1, // legend item for the 6th post liked + shared
    loner: 0.35, // ×(1 + N per empty friend slot)
    stuntkid: 6, // [see] +N, −2 likes
    hater: 2, // first report: +N like level to the most-liked category
    screenshotter: 1, // first like saves the post
    grandma: 0, // no bosses
    minimalist: 1, // [like] +N per like left
    likesaver: 10, // +N 🧠 per like left at night end
    reportsaver: 10, // per report left
    sharesaver: 10, // per share left
    sponsor: 8, // +N 🧠 at night end
    planner: 10, // [like] +N on the category of the night
    trendsetter: 1.5, // ×N on the category of the night
    earlybird: 1, // the first post counts its Seen N more times
    hacker: 1, // posts 2–5 count their Seen N more times
    stan: 1, // [like] +N per like of that category this run
    witch: 1, // [like] +N per item used this run
    picky: 5, // [like] +N per pack closed without picking
    shopaholic: 2, // [like] +N per shop refresh
    nostalgic: 0.5, // ×(1 + N per skipped night)
    dreamer: 1, // chance of an item when you open a pack
    coach: 0, // Boost packs free
    littlebro: 0, // copies an item every morning
    situationship: 8, // [like] +N, may leave
    ramen: 1.3, // [see] ×N, drops per post
    partyanimal: 4, // the next N posts count ×2
    bookworm: 5, // +N saves, 1 fewer each night
    rideordie: 0, // covers a missed target once
    wrestler: 0, // unfriend on a boss night: no boss
    ghost: 0, // unfriend after 2 nights: clone a friend
  },

  friendRules: { gamblerEvery: 8, regularEvery: 6, psychicSlot: 6, stuntLikes: 2, hackerSlots: [2, 5], situationshipLeave: 1 / 6, ramenDecay: 0.01, partyMult: 2, bonesMinPct: 0.75, bonesSleep: 0.5, ghostNights: 2 },

  appFx: {
    snappy: { base: 3, perLevel: 2 }, // +🧠 Seen on travel
    threadly: { base: 3, perLevel: 2 }, // +🧠 Seen on drama
    memedex: { base: 1.5, perLevel: 0.25 }, // Seen Mult on memes
    pawprint: { base: 4, perLevel: 2 }, // +🧠 Seen on pets
    doomshield: { base: 3, perLevel: 1 }, // + on bad posts (never above 0)
    foodiecam: { base: 2, perLevel: 0.5 }, // Like Mult on food
    nightmode: { base: 0.15, perLevel: 0.05 }, // −sleepiness per post
    batterysaver: { base: 0.25, perLevel: 0.05 }, // −battery per swipe
    raredar: { base: 1.5, perLevel: 0.25 }, // Mult on rare/viral
    streaks: { base: 1, perLevel: 1 }, // +🧠 per post (+1 every streaksEvery)
    likefarm: { base: 2, perLevel: 1 }, // +likes per night
    hypehouse: { base: 4, perLevel: 2 }, // +🧠 per like
    hodl: { base: 1.5, perLevel: 0.25 }, // crypto like Mult
    snitch: { base: 1, perLevel: 1 }, // +reports per night
    combocoach: { base: 1, perLevel: 1 }, // +combo Mult
    doubletap: { base: 1.25, perLevel: 0.1 }, // Seen Mult on good posts
    repost: { base: 1.5, perLevel: 0.25 }, // Seen Mult on posts you make with items
    wishlist: { base: 0.25, perLevel: 0.1 }, // chance a share also gives a random item
  },
  streaksEvery: 10,

  target: { base: 30, perNight: 20, accel: 0.75, mult: 1 },

  shop: {
    free: false,
    priceStep: 1,
    feedOfferWeights: { more: 3, lessBad: 3, lessGood: 1 },
    offers: 3,
    // category upgrades are off for now (weight 0)
    // feed tweaks are off for now too (weight 0)
    // feed = [Category] Trend offers: retired (weight 0; Tune In items do the job). The +% code stays for old saves / events.
    offerKindWeights: { phone: 2, feed: 0, category: 0, friends: 3, items: 2.5 },
    packOffers: 3,
    friendPrice: { common: 4, uncommon: 6, rare: 8 },
    itemPrice: { common: 2, uncommon: 3, rare: 5, legend: 8 },
    // unlimited refreshes, each one +5 more (friends can make the first ones free)
    rerollBase: 3, rerollStep: 1, maxRefreshes: UNLIMITED_SLOTS, packPriceGrowthPerNight: 0.03 },

  // no max apps/friends by default (99 = unlimited; the UI hides the limit)
  apps: { slots: UNLIMITED_SLOTS, maxLevel: 5, rarityWeights: { common: 0.6, uncommon: 0.3, rare: 0.1 }, sellValue: { common: 2, uncommon: 3, rare: 5 } },

  // 6 friends at most: they all sit in the story bar on top of the feed
  // rarity shares kept from the old per-friend weights (24 commons ×0.6, 18 uncommons ×0.3, 18 rares ×0.1, your dad as a rare)
  friends: { slots: 6, rarityWeights: { common: 0.66, uncommon: 0.25, rare: 0.08, legend: 0.01 }, unfriendValue: { common: 2, uncommon: 3, rare: 5 } },

  appAds: { chances: [0.6, 0.25], slotMin: 6, slotMax: 30 },

  comebacks: { slotMin: 2, slotMax: 15 },
  playables: {
    // feature flag: off for now (tried and not liked); true brings the hold-on-a-game lock back
    swipeLock: false,
    fastSwipeMs: 600,
    swipeLockMs: 1000,
    chances: [0.55, 0.2],
    slotMin: 4,
    slotMax: 28,
    play: [{ kind: 'sleep', amount: -6 }, { kind: 'battery', pct: 6 }, { kind: 'likes', amount: 1 }],
    lose: [{ kind: 'dopamine', targetPct: 0.1 }, { kind: 'battery', pct: -12 }, { kind: 'sleep', amount: 12 }],
    winOffers: 5,
    winPicks: 2,
    // not timed: like 25 good posts; a bomb or a post that gets away is a strike (3 = lost); it speeds up as you go
    likeRush: { good: 25, maxStrikes: 3, gapStart: 0.62, gapEnd: 0.34, gapJitter: 0.6, burstChance: 0.25, riseStart: 2.9, riseEnd: 1.8, riseJitter: 0.2, bombStart: 0.3, bombEnd: 0.42 },
    // easier (Nov 2026: players failed it a lot): fewer to slice, slower and floatier, smaller waves, fewer bombs, bigger balls
    feedNinja: { good: 20, maxStrikes: 3, waveStart: 1.3, waveEnd: 0.85, perWaveStart: 2, perWaveEnd: 3, bombStart: 0.12, bombEnd: 0.24, gravity: 1.75, speedEnd: 1.2, radius: 0.115 },
    // a small board (7 × 9): about 15–20 s to beat
    frogHop: { cols: 7, goods: 4, gaps: 2, carsPerLane: 2, speedMin: 1.3, speedMax: 2.6 },
    swipeRight: { goal: 15, maxStrikes: 3, timeStart: 2.4, timeEnd: 1.1, bombChance: 0.4 },
    whackPost: { good: 20, maxStrikes: 3, cols: 3, rows: 3, gapStart: 0.85, gapEnd: 0.42, upStart: 1.5, upEnd: 0.8, maxUp: 3, bombStart: 0.25, bombEnd: 0.4 },
    // timed puzzles, ~20 s each (good posts only in Feed Sort and Post Crush)
    feedSort: { seconds: 20, kinds: 3, depth: 4, empty: 2, minMoves: 6, maxMoves: 8 },
    postCrush: { seconds: 20, goal: 50, cols: 6, rows: 7, kinds: 5, badStart: 3, badChance: 0.06, badMax: 4 },
    postJam: { seconds: 20, size: 6, blocks: 8, minMoves: 4, maxMoves: 6, minDistinct: 4 },
  },

  // any night can have one (about every other night); set bossNightsOnly to keep them to Saturday / Sunday
  locationEvents: {
    chance: 0.5,
    bossNightsOnly: false,
    slotMin: 5,
    slotMax: 14,
    events: {
      'bathroom.knock': { seconds: 7, taps: 1, reward: [{ kind: 'dopamine', targetPct: 0.12 }], gift: { item: 0.75, pack: 0.25 }, penalty: { kind: 'dopamine', targetPct: -0.1 } },
      'bathroom.legs': { seconds: 6, taps: 12, reward: [{ kind: 'sleep', amount: -12 }, { kind: 'dopamine', targetPct: 0.06 }], gift: { item: 0.75, pack: 0.25 }, penalty: { kind: 'battery', pct: -15 } },
      'bus.stop': { seconds: 6, taps: 1, reward: [{ kind: 'dopamine', targetPct: 0.1 }], gift: { item: 0.75, pack: 0.25 }, penalty: { kind: 'battery', pct: -12 } },
      'bus.ticket': { seconds: 7, taps: 1, reward: [{ kind: 'dopamine', targetPct: 0.12 }], gift: { item: 0.75, pack: 0.25 }, penalty: { kind: 'dopamine', targetPct: -0.12 } },
      // taps = scratches (changes of direction without lifting the finger)
      'couch.pet': { seconds: 7, taps: 16, reward: [{ kind: 'dopamine', targetPct: 0.1 }], gift: { item: 0.75, pack: 0.25 }, penalty: { kind: 'dopamine', targetPct: -0.08 } },
      'couch.fight': { seconds: 6, taps: 6, reward: [{ kind: 'sleep', amount: -8 }, { kind: 'dopamine', targetPct: 0.08 }], gift: { item: 0.75, pack: 0.25 }, penalty: { kind: 'dopamine', targetPct: -0.1 } },
      'couch.still': { seconds: 5, taps: 1, reward: [{ kind: 'dopamine', targetPct: 0.1 }], gift: { item: 0.75, pack: 0.25 }, penalty: { kind: 'sleep', amount: 12 } },
      'office.boss': { seconds: 6, taps: 1, reward: [{ kind: 'dopamine', targetPct: 0.12 }], gift: { item: 0.75, pack: 0.25 }, penalty: { kind: 'dopamine', targetPct: -0.12 } },
    },
  },

  // revivesPerNight 0: running out of sleep or battery never offers an ad to keep going (the revive code stays, off)
  monetization: { revivesPerNight: 0, reviveSleep: 10, reviveBatteryPct: 10 },

  battery: { perSwipe: 2.2 },

  ads: { blockFactorPerLevel: 0.7, maxBlockLevel: 5 },

  tolerance: { decay: 1, floor: 0.25 },

  editions: { rarePoints: 8, trendingMult: 2, viralXMult: 1.5 },

  // (rareMult / viralMult: the old flat ×2 / ×5, unused since editions)
  rarity: { rare: 0.04, viral: 0.006, rareMult: 2, viralMult: 5, rarePerAlgoLevel: 0.008, viralPerAlgoLevel: 0.0025 },

  night: {
    goSleepBonus: [{ below: 25, pct: 0.05 }, { below: 50, pct: 0.1 }, { below: 75, pct: 0.15 }, { below: 101, pct: 0.2 }],
    forgotChargeChance: 0, forgotChargeLevel: 0.4, recharge: 10, sleepRecharge: 100, deadSleepRecover: 50, deadRecharge: 100, maxCarrySleep: 95 },

  combo: { chance: 0.3, likeFactor: 0.6, mults: [2, 2, 2, 3], addChance: 0.5, adds: [5, 8, 10, 12, 15], windows: [1, 1, 2, 3], sameTypeChance: 0.6 },

  follow: { chance: 0.08 },
  share: { weights: { dopamine: 4, sleep: 1.5, next: 2.5, item: 1.5, pack: 0.6 }, dopamineMult: 2, dopamineMin: 10, nextBrainsMult: 0.5, nextBrainsMin: 2, sleep: 15 },
  // about 1 like in 4 on a good post carries an extra (items and packs much rarer than on shares)
  likeBonus: { chance: 0.25, weights: { sleep: 3, next: 2.5, item: 1, pack: 0.2 }, sleep: 8 },
  rareBonus: { goodMult: { rare: 2, trending: 3, viral: 4 }, likeChance: { rare: 0.5, trending: 0.65, viral: 0.85 }, double: { rare: 0.2, trending: 0.35, viral: 0.5 } },
  next: { mults: [2, 2, 3], adds: [8, 10, 12, 15], addChance: 0.5, sameTypeChance: 0.6 },
  giftPacks: { tierWeights: { basic: 6, trending: 2, viral: 0.6 } },

  report: { factor: 0.5, min: 0.1 },

  // [Category] Trend offers: +10% of that category per one used, up to 10 (+100%)
  typeBias: { stepPct: 0.1, maxLevel: 10, minWeight: 0.05 },

  categoryPerk: { seenPerLevel: 2, likePerLevel: 3, sharePerLevel: 3, maxLevel: 10, goingViralWeight: 0.25 },

  // in clout (Balatro vouchers are $10)
  costs: {
    growth: 1.5,
    battery: 7,
    likes: 9,
    reports: 7,
    follows: 15,
    saves: 18,
    coffee: 12,
    algorithm: 18,
    adblock: 10,
    foresee: 8,
    typeBias: 4,
    typeBiasGrowth: 1.25,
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
      sleep: { basePerPost: 1.8, idlePerSec: 0 },
      costs: { growth: 1.4 },
      target: { mult: 0.8 },
    },
  },
  normal: { label: 'Normal', description: 'The intended experience.', overrides: {} },
  hard: {
    label: 'Doomscroller',
    description: 'Harsher bad posts, hungrier battery, pricier upgrades, and sleepiness that speeds up the longer you stay awake.',
    overrides: {
      rewards: { positiveMult: 0.85, negativeMult: 1.5 },
      // Sleep also builds with real time, faster the longer the night goes on.
      sleep: { basePerPost: 2.5, idlePerSec: 0.3, timeRampPerMinute: 0.12 },
      target: { mult: 1 },
      battery: { perSwipe: 2.5 },
      combo: { chance: 0.25 },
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
      start: { likes: BASE.start.likes + 1, reports: BASE.start.reports + 1, follows: BASE.start.follows + 1, saves: BASE.start.saves + 1, shares: BASE.start.shares + 1 },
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

const cache: Partial<Record<Difficulty, Balance>> = {};
export function getBalance(difficulty: Difficulty = 'normal'): Balance {
  return (cache[difficulty] ??= deepMerge(BASE, DIFFICULTIES[difficulty].overrides));
}
