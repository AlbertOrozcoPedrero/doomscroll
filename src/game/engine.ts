import { FriendDef, friendSellValue, friendsOf, giftFriends, HandFacts, friendHandle, friendOf, badPays, friendPays, hasRule, grownAt, handHas, runFacts, withCopies, withRules, join } from './friends';
import { giveTo, giveCard, givesText, needsNoPost, OBJECT_MAP, objectLabel, ObjectGives, postHas, resolveGives, addObject, LOOSE_OBJECTS, objectOdds } from './objects';
import { copyCard, findRare } from './objectUse';
import { Hooks, HookState, product, sleepFlat, sum } from './hooks';
import { locationHooks, locationOf, runBalance } from './locations';
import { bossFor, bossTier, roundOf, totalNights } from './run';
import { bossEffect } from './bosses';
import { Balance, PlayableEffect } from './balance';
import { MINIGAME_MAP, pickMinigame } from './minigames';
import { LOCATION_EVENT_MAP, rollLocationEvent } from './locationEvents';
import { channelsOfType, KINDS, makeCaption, tagsForType, TYPE_MAP, TYPES } from './content';
import { sleepMultiplier } from './economy';
import { Action, applyActions, describeAction, applyRunDelta, catLevel, dispatch } from './events';
import { ADDED_SLOT, BAD_COLORS, BAD_POSTS, BadKind, badOf, deckCardAt, deckPosition, filterLabel, FILTERS, isWild, postIs, SEALS, isTonightBad, tonightBad } from './deck';
import { rollGiftPack } from './shop';
import { ChainPost, handCats, handFull, HandId, HandScore, potAdd, scorePot, withHandLevels } from './hands';
import { retriggerOps, runStages, ScoreOp, streakOps } from './scoring';
import { feedPic, girlPic } from './characters';
import { artSlot, badPic, boyCaption, keepPic, keptPics, picPost, pickPic, pinDeckArt, planNightArt, restickDeck } from './postArt';
import { nightSeed, pick, randInt, Rng, rngFor, weightedPick } from './rng';
import {
  ActiveCombo,
  Combo,
  ComboMatch,
  DeckCard,
  NightEnd,
  NightResult,
  RunCounts,
  NightState,
  Post,
  PostSpec,
  PlayableRoll,
  BossId,
  FriendNews,
  Rarity,
  SaveData,
  Step,
  TagId,
  TypeId,
  Upgrades,
} from './types';

/** Everything the engine needs from the save, frozen for the night. */
export interface Ctx {
  b: Balance;
  upgrades: Upgrades;
  /** Category upgrade levels (Seen / Like) */
  catSeen: Record<TypeId, number>;
  catLike: Record<TypeId, number>;
  /** The location's hooks, then tonight's boss. They also listen to events (`on`). */
  hooks: Hooks[];
  /** Tonight's boss, if any (its effect is already in `hooks`) */
  boss: BossId | null;
  /** Your friends, in bar order (friends.ts), a copy being the friend it copies */
  friends: FriendDef[];
  /** What the run is like, for the friends that look at it */
  run: ReturnType<typeof runFacts>;
}

/** Tonight's boss, if any */
export const activeBoss = (save: SaveData): BossId | null => bossFor(save, save.day);
/** Tonight's boss effect (bosses.ts): its hooks */
export const tonightBoss = (save: SaveData) => bossEffect(activeBoss(save), runBalance(save), save);

export const ctxFromSave = (save: SaveData): Ctx => {
  const own = withCopies(friendsOf(save));
  // (a friend that keeps bosses away: nothing happens tonight)
  const boss = hasRule(own, 'noboss') ? {} as ReturnType<typeof tonightBoss> : tonightBoss(save);
  const base = runBalance(save);
  const b = withHandLevels(withRules(base, own), boss.noLevels ? undefined : save.handLevels);
  return {
    // (your friends' rules and your hands' levels are in the balance: everything that asks it follows)
    // (tonight's boss last: it has the last word)
    b: boss.balance ? boss.balance(b) : b,
    upgrades: save.upgrades,
    catSeen: save.catSeen,
    catLike: save.catLike,
    // the location's always-on effects (none yet) run first, then tonight's boss
    hooks: [...locationHooks(save), ...(boss.hooks ? [boss.hooks] : [])],
    boss: activeBoss(save),
    // your friends, then tonight's gifts (a friend's effect for this night only)
    friends: [...own, ...giftFriends(save.nextNightBuffs ?? [])],
    run: runFacts(save, base),
  };
};

/** Dopamine needed to survive night `day`. */
export function targetFor(b: Balance, day: number): number {
  const n = day - 1;
  return Math.round((b.target.base + b.target.perNight * n + b.target.accel * n * n + b.target.late * n ** 3) * b.target.mult);
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Tonight's target for a save */
export const nightTarget = (save: Pick<SaveData, 'difficulty' | 'location' | 'character'>, day: number) => targetFor(runBalance(save), day);

/** What the feed needs from tonight to pick a category */
export type FeedState = Partial<Pick<NightState, 'buffs' | 'runDelta'>>;

/** How often a category shows up in a post rolled without a deck card (balance → categories weight) */
export function typeWeight(_ctx: Ctx, _feed: FeedState, type: TypeId): number {
  return TYPE_MAP[type].baseWeight;
}

/** Ads can't be liked. */
export const isInteractive = (post: Pick<Post, 'type'>) => post.type !== 'ads';
/** App promos and playable ads: no Seen value, no sleepiness, nothing reacts to them */
export const isSponsored = (post: Pick<Post, 'playable'>) => !!post.playable;
/** A post's layers, for a card of the pot (their icons in its cash out) */
const layersOf = (p: Pick<Post, 'rarity' | 'filter' | 'seal'>) => ({ ...(p.rarity !== 'common' ? { rarity: p.rarity } : {}), ...(p.filter ? { filter: p.filter } : {}), ...(p.seal ? { seal: p.seal } : {}) });

/**
 * Deterministic: the same (seed, index, bias) always
 * gives the same post.
 */
export function generatePost(
  ctx: Ctx,
  feed: Pick<NightState, 'seed'> & Partial<Pick<NightState, 'playableSlots' | 'target'>> & FeedState,
  index: number,
  /** Force some of it (a deck card: category, edition, seal, filter) */
  forced?: PostSpec,
): Post {
  const { b } = ctx;
  const rng = rngFor(feed.seed, 'post', index);
  const spec: PostSpec | undefined = forced;
  if (spec?.playable || (!spec && index > 0 && feed.playableSlots?.includes(index))) {
    return playablePost(ctx, feed.seed, index, feed.target ?? 100, spec?.playable);
  }

  // 1. Which channel?
  rng(); // (two spare rolls, kept so existing feeds don't shift)
  rng();
  const rolledType = weightedPick(
    rng,
    TYPES.map((t) => t.id),
    TYPES.map((t) => (index === 0 && t.id === 'ads' ? 0 : typeWeight(ctx, feed, t.id))),
  );
  const type = spec?.type ?? rolledType;
  const channel = pick(rng, channelsOfType(type));
  const def = TYPE_MAP[channel.type];

  // 2. Format and rarity
  const kind = weightedPick(rng, KINDS, def.kinds);
  const odds = b.rarity;
  const rRoll = rng();
  const rarity: Rarity = spec?.rarity ?? (!def.positive ? 'common' : rRoll < odds.viral ? 'viral' : rRoll < odds.viral + odds.rare ? 'rare' : 'common');
  // rarities (rare / trending / viral) work on the hand the post scores in (hands.ts)
  const rMult = 1;

  // 3. Tags (0..max, configurable)
  // Ads never carry tags.
  const tagCount = def.id === 'ads' ? 0 : randInt(rng, b.tags.min, b.tags.max);
  // Only tags this category can carry: its exclusive tag, its 2 shared tags, universal ones.
  const pool = tagsForType(def.id);
  const tw = b.tags.weights;
  const weights = pool.map(
    (t) =>
      (t === def.ownTag ? tw.own : def.sharedTags.includes(t) ? tw.shared : tw.universal) +
      (channel.signatureTags.includes(t) ? b.tags.signatureBonus : 0),
  );
  let tags: TagId[] = [];
  for (let i = 0; i < tagCount * 4 && tags.length < tagCount; i++) {
    const t = weightedPick(rng, pool, weights);
    if (!tags.includes(t)) tags.push(t);
  }
  // A deck card brings its own tags: its seal, or none.
  if (spec?.tags) tags = [...spec.tags];

  // 4. Rewards
  const rolledView = randInt(rng, def.view[0], def.view[1]);
  const rolledLike = randInt(rng, def.like[0], def.like[1]);
  const baseView = spec?.view ?? rolledView;
  const baseLike = spec?.like ?? rolledLike;
  // Rarity and difficulty are the first steps of the breakdown.
  const scaleTraced = (v: number) => {
    const steps: Step[] = [];
    let cur = v;
    if (v > 0 && rMult !== 1) {
      const next = Math.round(cur * rMult);
      steps.push({ source: rarity === 'viral' ? '[icon:flame] Viral' : '[icon:sparkle] Hyped', delta: next - cur, mult: rMult });
      cur = next;
    }
    const dm = v > 0 ? b.rewards.positiveMult : b.rewards.negativeMult;
    if (v !== 0 && dm !== 1) {
      const next = Math.round(cur * dm);
      if (next !== cur) steps.push({ source: 'Difficulty', delta: next - cur, mult: dm });
      cur = next;
    }
    return { value: cur, steps };
  };
  const sv = scaleTraced(baseView);
  const sl = scaleTraced(baseLike);
  const viewReward = sv.value;


  // 5. Combo (on the like). A like that carries a combo gives less 🧠.
  const rollCombo = (r: () => number): Combo => {
    let match: ComboMatch;
    const m = r();
    // tags are flavour only: combos always target a category. Deck redesign: always the post's own
    // (the old pair partners left the deck). The roll stays so the rest of the post doesn't shift.
    void m;
    match = { kind: 'type', id: def.id };
    const isAdd = r() < b.combo.addChance;
    return isAdd ? { match, mult: 1, add: pick(r, b.combo.adds), window: pick(r, b.combo.windows) } : { match, mult: pick(r, b.combo.mults), window: pick(r, b.combo.windows) };
  };
  let combo: Combo | null = null;
  if (def.positive && rng() < b.combo.chance) combo = rollCombo(rng);
  if (spec && 'combo' in spec) combo = spec.combo ?? null;
  let likeBase = baseLike;
  let sl2 = sl;
  if (combo && baseLike > 0) {
    likeBase = Math.max(1, Math.round(baseLike * b.combo.likeFactor));
    sl2 = scaleTraced(likeBase);
  }
  // Seen-combo: off by default; effects with seenComboChance give good posts a small chance of one.
  const seenChance = def.positive ? sum(ctx.hooks, 'seenComboChance') : 0;
  const sr = rngFor(feed.seed, 'seencombo', index);
  const seenCombo = (!spec || !!spec.card) && seenChance > 0 && sr() < seenChance ? rollCombo(sr) : null;

  return {
    id: `n${feed.seed}-p${index}`,
    index,
    channelId: channel.id,
    user: channel.handle,
    avatar: channel.avatar,
    type: def.id,
    kind,
    tags,
    caption: makeCaption(rng, def),
    emoji: pick(rng, def.emojis),
    colors: pick(rng, def.colors),
    rarity,
    viewReward,
    likeReward: sl2.value,
    baseView,
    baseLike: likeBase,
    viewSteps: sv.steps,
    likeSteps: sl2.steps,
    sleepDelta: def.sleep,
    combo,
    seenCombo,
    boost: 1,
    ...(spec?.card ? { card: spec.card } : {}),
    ...(spec?.seal ? { seal: spec.seal } : {}),
    ...(spec?.filter ? { filter: spec.filter } : {}),
    seen: false,
    liked: false,
  };
}

/** Rolls one Play / Lose effect (dopamine ones are a share of tonight's target). */
function rollPlayable(rng: Rng, all: PlayableEffect[], target: number): PlayableRoll {
  const e = pick(rng, all);
  if (e.kind === 'dopamine') return { kind: 'dopamine', amount: -Math.max(1, Math.round(target * e.targetPct)) };
  return { kind: e.kind, amount: e.amount };
}

/** The action a Play / Lose roll applies. */
export function playableAction(r: PlayableRoll): Action {
  if (r.kind === 'dopamine') return { kind: 'dopamine', amount: r.amount };
  if (r.kind === 'sleep') return { kind: 'sleep', amount: r.amount };
  return { kind: 'charges', charge: 'likes', amount: r.amount };
}

/** Chip text for a Play / Lose roll ("−6% sleepiness", "[-12] …"). */
export function describePlayable(r: PlayableRoll): string {
  if (r.kind === 'dopamine') return `[${r.amount >= 0 ? '+' : ''}${r.amount}]`;
  if (r.kind === 'likes') return `${r.amount >= 0 ? '+' : '−'}${Math.abs(r.amount)} [icon:heart] on this target`;
  return describeAction(playableAction(r));
}

/** A playable ad: a minigame. Play gives a small reward, winning a free pick of offers, losing a penalty. */
function playablePost(ctx: Ctx, seed: number, index: number, target: number, forced?: string): Post {
  const rng = rngFor(seed, 'playable', index);
  const game = (forced && MINIGAME_MAP[forced]) || pickMinigame(rng);
  const pb = ctx.b.playables;
  return {
    id: `n${seed}-p${index}`,
    index,
    channelId: 'playable-ad',
    user: 'Sponsored · Game',
    avatar: '🎮',
    type: 'ads',
    kind: 'photo',
    tags: [],
    caption: `Play ${game.name}`,
    emoji: game.icon,
    colors: game.colors,
    rarity: 'common',
    viewReward: 0,
    likeReward: 0,
    baseView: 0,
    baseLike: 0,
    viewSteps: [],
    likeSteps: [],
    sleepDelta: 0,
    combo: null,
    boost: 1,
    playable: { game: game.id, play: rollPlayable(rng, pb.play, target), lose: rollPlayable(rng, pb.lose, target) },
    seen: false,
    liked: false,
  };
}

/** A reward / penalty as a roll (dopamine: a share of tonight's target, keeping its sign: + gives, − takes) */
export function eventRoll(e: PlayableEffect, target: number): PlayableRoll {
  if (e.kind === 'dopamine') return { kind: 'dopamine', amount: Math.sign(e.targetPct) * Math.max(1, Math.round(target * Math.abs(e.targetPct))) };
  return { kind: e.kind, amount: e.amount };
}

/** A location event's gift when won: a free pack (by chance), or nothing. Deterministic. */
export function locationGift(ctx: Pick<Ctx, 'b'>, seed: number, id: string): { pack?: string } {
  const t = ctx.b.locationEvents.events[id];
  if (!t) return {};
  const r = rngFor(seed, 'locgift', id);
  if (r() < t.gift.pack) return { pack: rollGiftPack(ctx.b, r) };
  return {};
}

/** What winning an event gives, as token text: "[+12] + a free pack (25%)" */
export function describeEventReward(b: Balance, id: string, target: number): string {
  const t = b.locationEvents.events[id];
  if (!t) return '';
  const parts = t.reward.map((e) => describePlayable(eventRoll(e, target)));
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const gift = t.gift.pack > 0 ? `a free pack (${pct(t.gift.pack)})` : '';
  return [parts.join(', '), gift].filter(Boolean).join(' + ');
}

/** Tonight's location event ended: apply its reward + gift (won) or penalty (lost). Once. Can end the night. */
export function resolveLocationEvent(ctx: Ctx, night: NightState, won: boolean): NightState {
  const ev = night.locEvent;
  if (!ev || ev.result || night.ended) return night;
  const t = ctx.b.locationEvents.events[ev.id];
  if (!t) return { ...night, locEvent: { ...ev, result: won ? 'won' : 'lost' } };
  const gift = won ? locationGift(ctx, night.seed, ev.id) : {};
  const n: NightState = { ...night, locEvent: { ...ev, result: won ? 'won' : 'lost', ...(won ? { gift } : {}) } };
  const actions: Action[] = won
    ? [...t.reward.map((e) => playableAction(eventRoll(e, night.target))), ...(gift.pack ? [{ kind: 'pack', packId: gift.pack } as Action] : [])]
    : [playableAction(eventRoll(t.penalty, night.target))];
  return checkEnd(applyActions(ctx, n, actions, LOCATION_EVENT_MAP[ev.id]?.name ?? 'Event', { log: false }), ctx.b.hand.endAtTarget);
}

/** Can the post on screen be played (a playable ad not played yet)? */
export function canPlay(night: NightState): boolean {
  const post = night.posts[night.index];
  return !!post?.playable && !post.playable.result && !night.ended;
}

/**
 * The minigame of the post on screen ended: Play's reward always applies, Lose's penalty too when lost
 * (that can end the night). Winning's prize (free offers) is handed out by the caller.
 */
export function finishMinigame(ctx: Ctx, night: NightState, won: boolean): NightState {
  if (!canPlay(night)) return night;
  const post = night.posts[night.index];
  const pa = post.playable!;
  const posts = night.posts.slice();
  posts[night.index] = { ...post, playable: { ...pa, result: won ? 'won' : 'lost' } };
  const actions = won ? [playableAction(pa.play)] : [playableAction(pa.play), playableAction(pa.lose)];
  const n = applyActions(ctx, { ...night, posts }, actions, `🎮 ${MINIGAME_MAP[pa.game]?.name ?? 'Playable ad'}`, { log: false });
  return checkEnd(n, ctx.b.hand.endAtTarget);
}

// (tag combos are no longer created; old saved posts may still carry one)
export const comboMatches = (match: ComboMatch, post: Pick<Post, 'type' | 'tags'> & Partial<Pick<Post, 'filter'>>) =>
  match.kind === 'type' ? postIs(post, match.id) : post.tags.includes(match.id);

function checkEnd(n: NightState, endAtTarget: boolean): NightState {
  // always keep the sleep bar in range
  const clamped = n.sleepiness > 100 ? { ...n, sleepiness: 100 } : n;
  if (clamped.ended) return clamped;
  // (a full sleep bar doesn't end the night: you just can't skip any more, see mustLike)
  // the target is reached: the night is over (your likes left pay clout)
  if (endAtTarget && clamped.earned >= clamped.target) return { ...clamped, ended: 'target' };
  // your last hand scored: the night is over
  if (clamped.handsLeft <= 0) return { ...clamped, handsLeft: 0, ended: 'hands' };
  return clamped;
}

function trackBest(n: NightState, post: Post, amount: number): NightState['bestPost'] {
  if (amount <= 0) return n.bestPost;
  if (!n.bestPost || amount > n.bestPost.amount) return { caption: post.caption, emoji: post.emoji, amount };
  return n.bestPost;
}

/** Is this a good post you haven't decided on yet (not liked, saved or skipped)? */
export const undecided = (p: Post | undefined): p is Post => !!p && isInteractive(p) && !isSponsored(p) && !p.liked && !p.saved && !p.skipped;

/** posts[i + 1] is always there */
const withNext = (ctx: Ctx, n: NightState): NightState => (n.ended || n.posts[n.index + 1] ? n : { ...n, posts: [...n.posts, feedPost(ctx, n, n.index + 1)] });

/** What scrolling past this post costs in sleepiness (a bad one: nothing) */
export function skipCost(ctx: Ctx, post: Post): number {
  if (isSponsored(post) || !isInteractive(post)) return 0;
  return Math.max(0, 100 / ctx.b.sleep.skips + post.sleepDelta + sleepFlat(ctx.hooks, post)) * sleepMultiplier(ctx.upgrades.coffee, ctx.b) * product(ctx.hooks, 'sleepMult');
}


/** The night's sleep bar is full (a rounding hair under 100 counts) */
export const tooSleepy = (night: Pick<NightState, 'sleepiness'>) => night.sleepiness > 100 - 1e-6;
/** You can't skip a post now: too sleepy (unless Rage bait keeps you from liking it) */
export const mustLike = (night: Pick<NightState, 'sleepiness' | 'noLikes'>) => tooSleepy(night) && !night.noLikes;
/** No scrolling on from the post on screen: no skips left, so like it or save it first */
export const mustStay = (night: NightState) => !night.ended && mustLike(night) && undecided(current(night));
/** How many good posts you can still scroll past tonight (by what skipping the post on screen costs) */
export function skipsLeft(ctx: Ctx, night: NightState): number {
  const post = night.posts[night.index];
  const cost = (post && skipCost(ctx, post)) || skipCost(ctx, { type: 'pets', sleepDelta: TYPE_MAP.pets.sleep } as Post);
  return tooSleepy(night) ? 0 : cost > 0 ? Math.ceil((100 - night.sleepiness) / cost - 1e-6) : 99;
}

/** Applies the "seen" effects of posts[i] and pre-generates posts[i + 1]. */
function seePost(ctx: Ctx, night: NightState, i: number): NightState {
  const post = night.posts[i];
  if (!post) return night;
  // a post you've seen comes back (put back from your saves, or pushed down by one): it's never counted twice
  if (post.seen) return withNext(ctx, checkEnd({ ...night, index: i }, ctx.b.hand.endAtTarget));

  const v = valuePost(ctx, night, post);
  const { seen, seenBefore } = v;
  const posts = night.posts.slice();
  posts[i] = seen;
  let next: NightState = {
    ...night,
    posts,
    index: i,
    // (a post's Seen pays only through its hand; a negative Seen costs right away)
    earned: night.earned + (seen.viewReward < 0 ? seen.viewReward : 0),
    seenCount: night.seenCount + 1,
    comboHits: night.comboHits + v.hits,
    typeSeen: isSponsored(post) ? night.typeSeen : { ...night.typeSeen, [post.type]: seenBefore + 1 },
    ...(v.streak ? { streak: v.streak } : {}),
    ...(seen.sparkled?.clout ? { filterClout: (night.filterClout ?? 0) + seen.sparkled.clout } : {}),
    activeCombos: post.seenCombo ? [...v.stillActive, { ...post.seenCombo, remaining: post.seenCombo.window, sourceEmoji: post.emoji, key: `${post.id}-seen` }] : v.stillActive,
    bestPost: trackBest(night, seen, seen.viewReward),
  };
  if (!isSponsored(post)) {
    if (post.type === 'ads') next = badPost(ctx, payBad(ctx, next), post);
    // Events (before the next post is generated, so feed changes already apply to it).
    if (v.hits > 0) next = dispatch(ctx, ctx.hooks, next, { type: 'combo', post: seen, hits: v.hits });
    next = dispatch(ctx, ctx.hooks, next, { type: 'seen', post: seen, firstOfType: seenBefore === 0 });
  }
  return withNext(ctx, checkEnd(next, ctx.b.hand.endAtTarget));
}

/**
 * What a post gives tonight, worked out as it's seen (`night`: before it counts): its Seen and Like after every
 * effect, its filter's luck, the combos that land on it.
 */
function valuePost(ctx: Ctx, night: NightState, post: Post) {
  const { b } = ctx;
  // A post's Seen (its chips) and Like (its Mult), scored in stages (scoring.ts): every source below says what it
  // does as ScoreOps. Its rarity, filter, hashtag and your friends work on the hand it scores in (hands.ts).
  const edited = !isSponsored(post) && isInteractive(post);
  const filt = edited ? post.filter : undefined;
  const fdef = filt ? FILTERS[filt] : undefined;
  // Streak: the Nth post of the same category in a row (an ad resets it; promos / playable ads are skipped over)
  const streak = isSponsored(post)
    ? night.streak
    : post.type === 'ads'
      ? { type: post.type, count: 0 }
      : { type: post.type, count: night.streak && night.streak.count > 0 && postIs({ type: post.type, filter: filt }, night.streak.type) ? night.streak.count + 1 : 1 };
  const streakMult = b.streak.on && edited && streak && streak.count > 1 ? Math.min(b.streak.seen.maxMult, (streak.count - 1) * b.streak.seen.perPost) : 0;
  // Like streak: liking this post would make it the Nth like of its category in a row. Only the post on screen
  // can be liked, so this is known now and already goes in its Like value (the night's count moves on the like).
  const likeCount = !edited ? 0 : night.likeStreak && night.likeStreak.type === post.type ? night.likeStreak.count + 1 : 1;
  const likeStreakMult = b.streak.on && likeCount > 1 ? Math.min(b.streak.like.maxMult, (likeCount - 1) * b.streak.like.perPost) : 0;
  // A filter's luck (Sparkle), rolled once when it's seen: its own dice (its +Mult scores in its hand)
  const luck = b.tonight?.noLayers ? undefined : fdef?.luck?.(b);
  const sr = luck ? rngFor(night.seed, filt!, post.id) : null;
  const sparkleMult = sr && luck && sr() < luck.multChance ? luck.mult : 0;
  const sparkleClout = sr && luck && sr() < luck.cloutChance ? luck.clout : 0;
  const seenBefore = night.typeSeen[post.type] ?? 0;

  // Combos waiting for this post.
  const comboBonus = sum(ctx.hooks, 'comboBonus');
  let boost = 1;
  let comboAdd = 0;
  let hits = 0;
  const hitCombos: Combo[] = [];
  const stillActive: ActiveCombo[] = [];
  for (const c of night.activeCombos) {
    // "the next [X] post": waits, however long, for a post of that category; used up when it lands
    if (c.untilHit && !comboMatches(c.match, post)) {
      stillActive.push(c);
      continue;
    }
    if (comboMatches(c.match, post)) {
      // record the multiplier actually applied (comboBonus hooks add to it), so "tap to see why" matches
      hitCombos.push({ match: c.match, mult: c.add ? c.mult : c.mult + comboBonus, add: c.add, window: c.window, ...(c.untilHit ? { untilHit: true } : {}) });
      if (c.add) comboAdd += c.add;
      else boost *= c.mult + comboBonus;
      hits++;
    }
    // ×N = the next N posts: hit or miss, the combo keeps going until its window runs out
    if (!c.untilHit && c.remaining > 1) stillActive.push({ ...c, remaining: c.remaining - 1 });
  }

  const st: HookState = { seenCount: night.seenCount, likedCount: night.likedCount, activeCombos: stillActive, firstOfType: seenBefore === 0, night };
  // Tolerance: repeated types lose punch (positive values only). Off by default (decay 1).
  const tol = isSponsored(post) ? 1 : Math.max(b.tolerance.floor, Math.pow(b.tolerance.decay, seenBefore));
  // Category upgrades (incl. levels earned tonight)
  const upgraded = !isSponsored(post);
  const catLabel = TYPE_MAP[post.type].label;
  const ops: ScoreOp[] = [
    // +Points
    ...night.buffs.filter((bf) => bf.seenAdd && bf.type && bf.type === post.type).map((bf): ScoreOp => ({ stage: 'points', side: 'seen', kind: 'add', value: bf.seenAdd!, label: bf.source })),
    { stage: 'points', side: 'both', kind: 'x', value: tol, label: `😑 ${catLabel} seen ${seenBefore}× on this target` },
    ...(upgraded
      ? ([
          { stage: 'points', side: 'seen', kind: 'add', value: catLevel(ctx, night.runDelta, 'see', post.type) * b.categoryPerk.seenPerLevel, label: `[icon:eye] ${catLabel} upgrade`, own: true },
          { stage: 'points', side: 'like', kind: 'add', value: isInteractive(post) ? catLevel(ctx, night.runDelta, 'like', post.type) * b.categoryPerk.likePerLevel : 0, label: `[icon:heart] ${catLabel} upgrade`, own: true },
        ] as ScoreOp[])
      : []),
    { stage: 'points', side: 'seen', kind: 'add', value: comboAdd, label: '🔗 Combo' },
    // +Mult pool (streaks)
    ...streakOps(streakMult, streak?.count ?? 0, likeStreakMult, likeCount),
    // ×Mult: combos
    ...(boost > 1 ? [{ stage: 'xmult', side: 'both', kind: 'x', value: boost, label: '🔗 Combo' } as ScoreOp] : []),
    // retriggers (hooks)
    ...(isSponsored(post) ? [] : retriggerOps(ctx.hooks, post, st)),
  ];
  // the location, then tonight's boss (bosses.ts): between ×Mult and retriggers
  const start = { view: post.viewReward, like: post.likeReward, viewSteps: post.viewSteps, likeSteps: post.likeSteps };
  const hookOn = isSponsored(post) ? undefined : { hooks: ctx.hooks, post, state: st };
  const scored = runStages(b, start, ops, hookOn);
  const viewReward = scored.view;
  const likeReward = scored.like;
  const viewSteps = scored.viewSteps;
  const likeSteps = scored.likeSteps;
  const ownView = scored.ownView;
  const ownLike = scored.ownLike;

  const seen: Post = { ...post, seen: true, ...(sparkleMult || sparkleClout ? { sparkled: { ...(sparkleMult ? { mult: true } : {}), ...(sparkleClout ? { clout: sparkleClout } : {}) } } : {}), ...(b.streak.on && streak && streak.count > 1 ? { streak: streak.count } : {}), ...(b.streak.on && likeCount > 1 ? { likeStreak: likeCount } : {}), viewReward, likeReward, ownView, ownLike, boost: comboAdd > 0 && boost === 1 ? 1 : boost, viewSteps, likeSteps, hitCombos };
  // what scrolling past it costs
  seen.sleepGain = Math.round(skipCost(ctx, post) * 10) / 10;
  return { seen, seenBefore, streak, hits, stillActive };
}

const runEmoji = (t: TypeId) => TYPE_MAP[t].icon;

/**
 * Why an object can't be used on the post on screen right now (null = it can): only a good post (not an ad, not a
 * minigame) that doesn't have it yet, before you like it (deleting: any post).
 */
export function applyObjectWhy(_ctx: Ctx, night: NightState, objectId: string): string | null {
  const o = OBJECT_MAP[objectId];
  if (!o) return 'Unknown object';
  if (night.ended) return 'This target is over';
  const post = current(night);
  // (it works on your run, not on a post: objectUse.ts says if it can)
  if (o.gives.kind === 'level' || o.gives.kind === 'run') return null;
  if (!post || !post.seen || isSponsored(post) || needsNoPost(o.gives)) return 'Not on this post';
  // a bad post: only deleting it (it can't be turned into a good one)
  if (!isInteractive(post) && o.gives.kind !== 'delete') return o.gives.kind === 'type' ? 'Not on a bad post' : 'Not on this post';
  if (postHas(o.gives, post)) return 'It has that already';
  if (o.gives.kind === 'delete') {
    if (!post.card || !night.deck) return 'Not on this post';
    if (night.deleted?.includes(post.card)) return 'Deleted already';
    if (night.deck.length - (night.deleted?.length ?? 0) <= 1) return 'Your feed needs a post';
    return null;
  }
  // (the copy comes next; the post itself stays as it is)
  if (o.gives.kind === 'copy') return post.card && night.deck ? null : 'Not on this post';
  if (o.gives.kind === 'bonus' && !post.card) return 'Not on this post';
  // a new category: the post is dealt again from its deck card (a night without a deck has none)
  if (o.gives.kind === 'type' && !post.card) return 'Not on this post';
  if (post.liked) return 'You liked it already';
  return null;
}

/** The night with this post changed everywhere it is: on screen, in the feed, in your saves */
const setPost = (n: NightState, post: Post): NightState => ({
  ...n,
  posts: n.posts.map((p) => (p.id === post.id ? { ...post, index: p.index } : p)),
  ...(n.saved ? { saved: n.saved.map((p) => (p.id === post.id ? post : p)) } : {}),
});

/** Tonight's cards: the deck, then the ones objects made; and the night with them changed (the same ones, in the same order) */
const cardsOf = (n: NightState): DeckCard[] | undefined => n.deck && [...n.deck, ...(n.added ?? [])];
const withCards = (n: NightState, cards: DeckCard[] | undefined): NightState =>
  cards && n.deck ? { ...n, deck: cards.slice(0, n.deck.length), ...(n.added ? { added: cards.slice(n.deck.length) } : {}) } : n;

/** One more like, or scroll away, on the post's own card */
const countOn = (n: NightState, post: Post, what: 'likes' | 'scrolls'): NightState =>
  post.card ? withCards(n, cardsOf(n)?.map((c) => (c.id === post.card ? { ...c, [what]: (c[what] ?? 0) + 1 } : c))) : n;

/** What an object gives the post on screen: itself, or what a random layer turns out to be */
export function nightGives(night: NightState, objectId: string): ObjectGives {
  const post = night.posts[night.index];
  return resolveGives(OBJECT_MAP[objectId].gives, post, rngFor(night.seed, 'layer', post.id));
}

/**
 * Use an object on the post on screen: it gets the object's rarity, hashtag, filter or category (its deck card too,
 * so it keeps it), and what it gives is worked out again. The caller takes the object out of your bar. Unchanged if it
 * can't be used. Delete goes on to the next post, for free; a copy is put in right after this one. A category, a filter and more dopamine go on the next good posts too (giveAhead). If this is its first layer, the post keeps the picture it's showing for the rest of the run.
 */
export function applyObject(ctx: Ctx, night: NightState, objectId: string): NightState {
  if (applyObjectWhy(ctx, night, objectId)) return night;
  const o = { ...OBJECT_MAP[objectId], gives: nightGives(night, objectId) };
  if (o.gives.kind === 'delete') {
    const post = night.posts[night.index];
    const log = { source: `${o.emoji} ${objectLabel(o)}`, text: `${post.emoji} left your feed`, at: night.seenCount };
    // (a saved one is no longer saved)
    const saved = night.saved?.some((p) => p.id === post.id) ? { saved: night.saved.filter((p) => p.id !== post.id) } : {};
    return seePost(ctx, { ...night, ...saved, deleted: [...(night.deleted ?? []), post.card!], eventLog: [...(night.eventLog ?? []), log].slice(-ctx.b.events.logSize) }, night.index + 1);
  }
  const was = night.posts[night.index];
  if (needsNoPost(o.gives)) return night;
  if (o.gives.kind === 'copy') {
    const cards = cardsOf(night)!;
    const card = cards.find((c) => c.id === was.card);
    if (!card) return night;
    const before = night.added?.length ?? 0;
    const more: DeckCard[] = [];
    for (let k = 0; k < o.gives.id; k++) more.push(copyCard(cards, card, more));
    // (each gets a picture of its own)
    let n: NightState = { ...night, added: restickDeck(cards, [...cards, ...more], night.art ?? planNightArt(night.seed)).slice(night.deck!.length) };
    more.forEach((_, k) => (n = insertPost(ctx, n, feedPost(ctx, n, n.index + 1 + k, ADDED_SLOT + before + k), n.index + 1 + k)));
    const log = { source: `${o.emoji} ${objectLabel(o)}`, text: `${o.gives.id === 1 ? 'a copy' : `${o.gives.id} copies`} of ${was.emoji} ${o.gives.id === 1 ? 'comes' : 'come'} next`, at: night.seenCount };
    return { ...n, eventLog: [...(night.eventLog ?? []), log].slice(-ctx.b.events.logSize) };
  }
  if (o.gives.kind === 'bonus') night = withCards(night, cardsOf(night)?.map((c) => (c.id === was.card ? { ...c, bonus: (c.bonus ?? 0) + ctx.b.objects.bonus } : c)));
  // (a random layer that turns out a filter: only on this one)
  night = giveAhead(ctx, night, OBJECT_MAP[objectId].gives);
  let raw: Post = giveTo(o.gives, was);
  let deck = cardsOf(night);
  const old = deck?.find((c) => c.id === was.card);
  if (deck && old) {
    const card = keepPic(old, giveCard(o.gives, old, ctx.b), was.pic && girlPic(was.pic));
    deck = deck.map((c) => (c.id === old.id ? card : c));
    if (card.type !== old.type) {
      // a new category: it gets a picture of it (postArt.ts restickDeck), and it's dealt again as one of that category
      // (her account, her caption)
      deck = restickDeck(cardsOf(night)!, deck, night.art ?? planNightArt(night.seed));
      raw = { ...feedPost(ctx, withCards(night, deck), was.index, was.slot), rarity: raw.rarity };
    } else if (card.pic !== undefined && was.pic === undefined) raw = withPic(raw, card.pic);
  }
  // what it gives, from its own values (before tonight's effects), as if it had just been seen
  const seenOf = { ...night.typeSeen, [was.type]: Math.max(0, (night.typeSeen[was.type] ?? 0) - 1) };
  const { viewReward, likeReward, viewSteps, likeSteps } = feedPost(ctx, withCards(night, deck), was.index, was.slot);
  const fresh: Post = { ...raw, viewReward, likeReward, viewSteps, likeSteps };
  delete fresh.sparkled;
  const v = valuePost(ctx, { ...night, typeSeen: seenOf, activeCombos: [] }, fresh);
  const luck = (v.seen.sparkled?.clout ?? 0) - (was.sparkled?.clout ?? 0);
  const next = setPost(
    {
      ...withCards(night, deck),
      typeSeen: { ...seenOf, [v.seen.type]: (seenOf[v.seen.type] ?? 0) + 1 },
      ...(luck ? { filterClout: (night.filterClout ?? 0) + luck } : {}),
    },
    { ...v.seen, ...(was.saved ? { saved: true } : {}) },
  );
  const post = next.posts[next.index];
  const log = { source: `${o.emoji} ${objectLabel(o)}`, text: `gave ${givesText(o.gives)} to ${post.emoji}`, at: next.seenCount };
  return { ...next, eventLog: [...(next.eventLog ?? []), log].slice(-ctx.b.events.logSize) };
}

/** A category, a filter or more dopamine goes on the next good posts too (balance objects.maxPosts in all, the one on screen included, as in a pack) */
function giveAhead(ctx: Ctx, night: NightState, g: ObjectGives): NightState {
  if (g.kind !== 'type' && g.kind !== 'filter' && g.kind !== 'bonus') return night;
  let n = night;
  let left = ctx.b.objects.maxPosts[g.kind] - 1;
  for (let j = n.index + 1; left > 0 && j <= n.index + 12; j++) {
    // (made now: the feed is the same whenever it's made)
    while (n.posts.length <= j) n = { ...n, posts: [...n.posts, feedPost(ctx, n, n.posts.length)] };
    const p = n.posts[j];
    const card = p.seen || p.type === 'ads' ? undefined : cardsOf(n)?.find((c) => c.id === p.card);
    // (one that has the filter already: the one after it)
    if (!card || postHas(g, card)) continue;
    left--;
    const before = cardsOf(n)!;
    const given = g.kind === 'bonus' ? { ...card, bonus: (card.bonus ?? 0) + ctx.b.objects.bonus } : keepPic(card, giveCard(g, card, ctx.b), g.kind === 'filter' && p.pic ? girlPic(p.pic) : undefined);
    const deck = restickDeck(before, before.map((c) => (c.id === card.id ? given : c)), n.art ?? planNightArt(n.seed));
    n = withCards(n, deck);
    n = { ...n, posts: n.posts.map((x, i) => (i === j ? feedPost(ctx, n, x.index, x.slot) : x)) };
  }
  return n;
}

/** The night as a hand scores, for the friends that look at it */
export const handFacts = (ctx: Ctx, night: NightState): HandFacts => ({
  ...ctx.run,
  skips: skipsLeft(ctx, night),
  skipped: night.skipped ?? 0,
  bad: night.typeSeen.ads ?? 0,
  last: night.handsLeft <= 1,
  made: addCounts(ctx.run.made, countKinds(night)),
  tonight: kindsMade(night),
  grown: addCounts(ctx.run.grown, night.grown ?? {}),
});

/** A bad post hits (deck.ts → BAD_POSTS): what it does to your hand, your saves or your skips */
/** Your friends that pay for a bad post do, as it's seen (into your clout right then: paySeals) */
function payBad(ctx: Ctx, night: NightState): NightState {
  const pays = badPays(friendsNow(ctx, night));
  if (!pays.length) return night;
  return {
    ...night,
    sealBank: (night.sealBank ?? 0) + pays.reduce((a, p) => a + p.clout, 0),
    eventLog: [...(night.eventLog ?? []), ...pays.map((p) => ({ source: friendHandle(friendOf(p.id)), text: `+${p.clout} 👑 clout`, at: night.seenCount }))].slice(-ctx.b.events.logSize),
  };
}

function badPost(ctx: Ctx, night: NightState, post: Post): NightState {
  const kind: BadKind = post.bad ?? 'ad';
  const def = BAD_POSTS[kind];
  const log = (n: NightState, text: string): NightState => ({ ...n, eventLog: [...(n.eventLog ?? []), { source: `${post.emoji} ${def.name}`, text, at: n.seenCount }].slice(-ctx.b.events.logSize) });
  switch (kind) {
    case 'ad':
      return scoreIfFull(ctx, log({ ...night, pot: potAdd(night.pot, { id: post.id, type: 'ads', seen: 0, dead: true }) }, 'took a place in your hand'));
    case 'ex': {
      const liked = night.pot?.posts.filter((p) => !p.dead) ?? [];
      if (!liked.length) return night;
      const gone = pick(rngFor(night.seed, 'ex', post.id), liked);
      return log({ ...night, pot: { ...night.pot!, posts: night.pot!.posts.filter((p) => p.id !== gone.id) } }, `took ${night.posts.find((p) => p.id === gone.id)?.emoji ?? 'a post'} out of your hand`);
    }
    case 'clickbait': {
      if (!night.saved?.length) return night;
      // each goes in somewhere among the next posts
      const rng = rngFor(night.seed, 'clickbait', post.id);
      let n: NightState = { ...night, saved: [] };
      for (const p of night.saved) n = insertPost(ctx, n, p, n.index + 1 + Math.floor(rng() * ctx.b.badPosts.clickbaitSpread));
      return log(n, 'threw your saved posts back into the feed');
    }
    case 'ragebait': {
      const k = ctx.b.badPosts.rageBaitPosts;
      return log({ ...night, noLikes: k }, `no liking the next ${k} good posts`);
    }
  }
}

/** Puts a post into the feed at place `at` (the ones from there on move down one) */
function insertPost(ctx: Ctx, night: NightState, post: Post, at: number): NightState {
  let n = night;
  while (n.posts.length < at) n = { ...n, posts: [...n.posts, feedPost(ctx, n, n.posts.length)] };
  const { saved: _, ...back } = post;
  const posts = [...n.posts.slice(0, at), { ...back, index: at }, ...n.posts.slice(at).map((p) => ({ ...p, index: p.index + 1 }))];
  return { ...n, posts, putBack: (n.putBack ?? 0) + 1 };
}

/** The kinds of hand you made tonight, in order */
const kindsMade = (night: Pick<NightState, 'hands'>): HandId[] => (night.hands ?? []).map((h) => h.id);

const countKinds = (night: Pick<NightState, 'hands'>): Partial<Record<HandId, number>> => {
  const out: Partial<Record<HandId, number>> = {};
  for (const id of kindsMade(night)) out[id] = (out[id] ?? 0) + 1;
  return out;
};

/** How many of your friends (from the end of your bar) tonight's boss has switched off for this hand */
export const friendsOff = (ctx: Pick<Ctx, 'b'>, night: Pick<NightState, 'hands'>): number => (ctx.b.tonight?.friendsOff === undefined ? 0 : ctx.b.tonight.friendsOff + (night.hands?.length ?? 0));
/** The friends that score in this hand: all of them, but the ones a boss has switched off (tonight's gifts stay) */
export function friendsNow(ctx: Pick<Ctx, 'b' | 'friends'>, night: Pick<NightState, 'hands'>): FriendDef[] {
  const off = friendsOff(ctx, night);
  if (!off) return ctx.friends;
  const own = ctx.friends.filter((f) => !f.label);
  const on = new Set(own.slice(0, Math.max(0, own.length - off)));
  return ctx.friends.filter((f) => f.label || on.has(f));
}

/** A full hand scores: it's added to the night's 🧠, listed, an event; it uses up one of your hands */
function scoreIfFull(ctx: Ctx, night: NightState): NightState {
  const pot = night.pot;
  if (!pot || !handFull(ctx.b, pot)) return night;
  const facts = handFacts(ctx, night);
  const friends = friendsNow(ctx, night);
  const h = scorePot(ctx.b, pot, night.seenCount, runEmoji, friends, facts, kindsMade(night));
  // the friends that grow with this kind of hand (it has counted already)
  const grew = friends.filter((f) => f.grows && !f.of && !f.label && handHas(f.grows, h.id, handCats(pot.posts), facts));
  if (grew.length) night = { ...night, grown: addCounts(night.grown ?? {}, Object.fromEntries(grew.map((f) => [f.id, 1]))) };
  let n: NightState = { ...night, pot: undefined, handsLeft: Math.max(0, night.handsLeft - 1), earned: night.earned + h.extra, hands: [...(night.hands ?? []), h] };
  // (tonight's first hand: rule.clone copies its 5th post)
  if (!night.hands?.length) {
    const id = pot.posts[ctx.b.hand.size - 1]?.id;
    const card = night.posts.find((p) => p.id === id && isInteractive(p))?.card;
    if (card) n.fifth = card;
  }
  // clout it pays as it scores (#motivation, a friend for a Full; into your clout right then: paySeals)
  if (h.clout) {
    n.sealBank = (n.sealBank ?? 0) + h.clout;
    const tags = [...new Set((h.postLayers ?? []).flatMap((l) => (l.seal && SEALS[l.seal].handClout ? [`[tag:${l.seal}]`] : [])))];
    const payers = [...new Set((h.pays ?? []).flatMap((p) => (p.friend ? [friendHandle(friendOf(p.friend))] : [])))];
    n.eventLog = [...(n.eventLog ?? []), { source: [...tags, ...payers].join(' '), text: `+${h.clout} 👑 clout`, at: n.seenCount }].slice(-ctx.b.events.logSize);
  }
  // a filter that may wear off (Gold Hour): each card that scored rolls once; its deck card loses it after tonight
  for (const id of ctx.b.tonight?.noLayers ? [] : h.postIds.filter((_, i) => h.scored[i])) {
    const post = n.posts.find((p) => p.id === id);
    const chance = post?.filter ? FILTERS[post.filter].fadeChance?.(ctx.b) ?? 0 : 0;
    if (!post?.card || !chance || n.faded?.includes(post.card)) continue;
    if (rngFor(n.seed, 'fade', id, h.at)() < chance) {
      n = { ...n, faded: [...(n.faded ?? []), post.card], eventLog: [...(n.eventLog ?? []), { source: filterLabel(post.filter!), text: 'wore off: gone after this target', at: n.seenCount }].slice(-ctx.b.events.logSize) };
    }
  }
  return dispatch(ctx, ctx.hooks, n, { type: 'hand', id: h.id, types: h.types, postIds: h.postIds, liked: h.liked, points: h.points, mult: h.mult, total: h.total, extra: h.extra });
}

/** The clout a hand pays (#motivation, a friend for a Full) or a bad post (a friend) goes into your clout right then: what tonight's hands have paid that isn't in yet (nothing new: the same save) */
export function paySeals(save: SaveData, night: Pick<NightState, 'sealBank'>): SaveData {
  const paid = sealsPaid(save);
  const total = night.sealBank ?? 0;
  return total > paid ? { ...save, clout: save.clout + total - paid, sealPaid: { day: save.day, clout: total } } : save;
}
/** What it has paid into your clout today */
export const sealsPaid = (save: Pick<SaveData, 'day' | 'sealPaid'>) => (save.sealPaid?.day === save.day ? save.sealPaid.clout : 0);

/** The night ends: a hand that isn't full is lost */
export function closeNightPot(_ctx: Ctx, night: NightState): NightState {
  return night.pot ? { ...night, pot: undefined } : night;
}

/** What your hand is worth as it is now (dopamine × Rush), or null */
export function potNow(ctx: Ctx, night: NightState): HandScore | null {
  return night.pot?.posts.length ? scorePot(ctx.b, night.pot, night.seenCount, runEmoji, friendsNow(ctx, night), handFacts(ctx, night), kindsMade(night)) : null;
}

/** `ctx` defaults to ctxFromSave(save); pass one to add listeners (tests, fuzz). */
export function startNight(save: SaveData, seed = nightSeed(save.seed, save.day), ctx: Ctx = ctxFromSave(save)): NightState {
  const { b } = ctx;
  const lvl = save.upgrades;
  const base: NightState = {
    seed,
    day: save.day,
    sleepiness: clamp(save.sleepPct ?? 0, 0, b.night.maxCarrySleep),
    handsLeft: b.start.hands + lvl.likes * b.perLevel.likes + sum(ctx.hooks, 'extraLikes'),
    earned: 0,
    posts: [],
    index: 0,
    seenCount: 0,
    likedCount: 0,
    comboHits: 0,
    typeSeen: {},
    activeCombos: [],
    bestPost: null,
    ended: null,
    target: nightTarget(save, save.day),
    revivesLeft: b.monetization.revivesPerNight,
    playableSlots: [],
    elapsed: 0,
    buffs: [...save.nextNightBuffs],
    boss: ctx.boss,
    ...(ctx.b.tonight?.banned ? { banned: ctx.b.tonight.banned } : {}),
    typeLiked: {},
    runDelta: {},
    eventLog: [],
    eventActions: 0,
    eventSeq: 0,
    // tonight's copy of the deck (an empty / missing deck = the old random feed)
    ...(save.deck?.length ? { deck: [...save.deck.map((c) => ({ ...c })), ...tonightBad(ctx.b)] } : {}),
    // tonight's pictures, decided now: the screen preloads them, and each post is the post of the girl in it
    art: planNightArt(seed),
    ...(save.feed ? { feed: save.feed } : {}),
  };
  // Buffs carried over from a skip reward.
  for (const bf of save.nextNightBuffs) {
    if (bf.likes) base.handsLeft += bf.likes;
  }
  // Boss nights: something happens where you are (practice: on the very first post)
  const ev = save.practiceEvent ? { id: save.practiceEvent, at: 0 } : rollLocationEvent(b, seed, locationOf(save).id, !!ctx.boss);
  if (ev) base.locEvent = ev;
  // Playable ads: their own slots (none while the minigames are switched off)
  if (b.playables.on) {
    const r = rngFor(seed, 'playables');
    const { chances, slotMin, slotMax } = b.playables;
    for (const c of chances) {
      if (r() >= c) break;
      const at = randInt(r, slotMin, slotMax);
      if (!base.playableSlots!.includes(at)) base.playableSlots!.push(at);
    }
  }
  // nightStart can't end the night before it begins: the first post's checks do that
  const started = dispatch(ctx, ctx.hooks, base, { type: 'nightStart' });
  const first = { ...started, posts: [feedPost(ctx, started, 0)] };
  return seePost(ctx, first, 0);
}

/**
 * Swipe: on to the next post. Scrolling past a good post you didn't like or save is a skip: it makes you sleepier. With
 * no skips left you stay on it until you like or save it (Rage bait: you can't like it, so you still scroll past). Only ever one step forward.
 */
export function nextPost(ctx: Ctx, night: NightState): NightState {
  if (night.ended || mustStay(night)) return night;
  const post = current(night);
  let n = night;
  if (undecided(post)) {
    n = countOn(n, post, 'scrolls');
    const posts = n.posts.slice();
    posts[n.index] = { ...post, skipped: true };
    // (rule.clean: tonight's first skips leave your feed, one per friend that does it)
    const cleans = ctx.friends.filter((f) => f.target.kind === 'rule' && f.target.id === 'clean').length;
    if ((n.skipped ?? 0) < cleans && post.card && n.deck && !n.deleted?.includes(post.card) && n.deck.length - (n.deleted?.length ?? 0) > 1) n = { ...n, deleted: [...(n.deleted ?? []), post.card] };
    n = { ...n, posts, skipped: (n.skipped ?? 0) + 1, sleepiness: clamp(n.sleepiness + skipCost(ctx, post), 0, 100) };
  }
  // (Rage bait counts the good posts you leave behind)
  if (n.noLikes && post && isInteractive(post) && !isSponsored(post) && !post.liked) n = { ...n, noLikes: n.noLikes - 1 };
  return seePost(ctx, n, n.index + 1);
}

/** Can the post on screen be saved now (null = yes), or why not */
export function saveWhy(ctx: Ctx, night: NightState): string | null {
  if (night.ended) return 'This target is over';
  if (!undecided(current(night))) return 'Not on this post';
  return savesLeft(ctx, night) > 0 ? null : 'No saves left on this target';
}
/** How many more posts you can save tonight */
export const savesLeft = (ctx: Pick<Ctx, 'b'>, night: Pick<NightState, 'savesUsed'>) => Math.max(0, ctx.b.start.saves - (night.savesUsed ?? 0));

/** Save the post on screen for later (scrolling on from it is free), or take it out of your saves again */
export function toggleSave(ctx: Ctx, night: NightState): NightState {
  const post = current(night);
  if (!night.ended && post?.saved) return unsave(night, post);
  if (saveWhy(ctx, night)) return night;
  const saved = { ...post, saved: true };
  return { ...setPost(night, saved), saved: [...(night.saved ?? []), saved], savesUsed: (night.savesUsed ?? 0) + 1 };
}
/** Not saved after all, while it's still on screen: that save wasn't used */
const unsave = (n: NightState, post: Post): NightState => {
  const { saved: _, ...rest } = post;
  return setPost({ ...n, saved: (n.saved ?? []).filter((p) => p.id !== post.id), savesUsed: Math.max(0, (n.savesUsed ?? 0) - 1) }, rest);
};

/**
 * Put a saved post back into the feed: it's on screen now, and the post you were looking at comes right after it (liked or
 * bad ones too: they don't count twice; not one you've just saved).
 */
export function putBack(ctx: Ctx, night: NightState, i: number): NightState {
  const p = night.saved?.[i];
  if (night.ended || !p) return night;
  const on = current(night);
  if (on.id === p.id) return unsave(night, on);
  const n = { ...night, saved: night.saved!.filter((_, k) => k !== i) };
  // (one you've just saved stays behind: it's in your saves, it would come twice)
  const at = n.saved!.some((x) => x.id === on.id) ? n.index + 1 : n.index;
  return withNext(ctx, { ...insertPost(ctx, n, { ...p, fromSaves: true }, at), index: at });
}

/**
 * How many upcoming posts are revealed: none by default; the Reveal upgrade and foresee hooks add to it.
 * Capped at balance.foresee.max.
 */
export const foreseeCount = (ctx: Pick<Ctx, 'b' | 'upgrades' | 'hooks'>): number =>
  Math.max(0, Math.min(ctx.b.foresee.max, ctx.b.start.foresee + (ctx.upgrades.foresee ?? 0) * ctx.b.perLevel.foresee + sum(ctx.hooks, 'foresee')));

/**
 * The next `count` posts after the one on screen, as the feed would make them right now. The feed is
 * deterministic (seed + slot + the feed rules), so this is exactly what's coming.
 * Already-made posts (the next one) are used as they are.
 */
export function upcomingPosts(ctx: Ctx, night: NightState, count = foreseeCount(ctx)): Post[] {
  const out: Post[] = [];
  for (let j = night.index + 1; out.length < count; j++) out.push(night.posts[j] ?? feedPost(ctx, night, j));
  return out;
}

/**
 * The post for feed slot `j`: a random interruption (playable ad), or the next card of tonight's shuffled deck (deck.ts). Without a deck: a random post.
 */
function feedPost(ctx: Ctx, n: NightState, place: number, slot = place - (n.putBack ?? 0)): Post {
  // `place`: where it is in tonight's feed; `slot`: which deal it is (posts put back into the feed aren't deals)
  return { ...dealPost(ctx, n, slot), index: place, slot };
}
function dealPost(ctx: Ctx, n: NightState, j: number): Post {
  const card = deckCardAt(n, j);
  if (!card) return generatePost(ctx, n, j);
  const post = dealCard(ctx, n, j, card);
  // a glow-up: it gives more
  return card.bonus ? { ...post, viewReward: post.viewReward + card.bonus, viewSteps: [...(post.viewSteps ?? []), { source: 'Glow-up', delta: card.bonus }] } : post;
}
function dealCard(ctx: Ctx, n: NightState, j: number, card: DeckCard): Post {
  // the card is what the post is (category, edition, seal: its only tag); the rest is rolled when it's shown
  const post = generatePost(ctx, n, j, { type: card.type, rarity: card.rarity, tags: card.seal ? [card.seal] : [], ...(card.seal ? { seal: card.seal } : {}), ...(card.filter ? { filter: card.filter } : {}), card: card.id });
  if (post.type !== card.type) return post;
  // a bad post: its kind (Ad, Your ex, Clickbait, Rage bait) shows on it
  const bad = badOf(card);
  if (bad) {
    const def = BAD_POSTS[bad];
    const r = rngFor(n.seed, 'bad', j);
    // her picture, and the caption she wrote for it (no pictures yet: a random caption)
    const art = badPic(bad, card.id, n.seed);
    const shown = art && feedPic(art.pic, n.feed);
    const caption = (shown && boyCaption(shown)) ?? (art ? def.captions[art.n - 1] ?? pick(r, def.captions) : pick(r, def.captions));
    return { ...post, bad, user: def.user, avatar: def.emojis[0], emoji: pick(r, def.emojis), caption, colors: BAD_COLORS, ...(shown ? { pic: shown } : {}) };
  }
  // a post that kept its picture (it has layers) shows it; the others: the card's slot in tonight's pile for its category (no repeats within a pass)
  const slot = artSlot(n.deck!, card, Math.floor(deckPosition(n, j) / n.deck!.length));
  const pic = card.pic ?? (slot === null ? undefined : pickPic(n.art ?? planNightArt(n.seed), card.type, slot, keptPics(n.deck!, card.type)));
  return pic ? withPic(post, feedPic(pic, n.feed)) : post;
}

/** The post shows this picture: it's her post (her account, her caption for it) */
export function withPic(post: Post, pic: string): Post {
  const who = picPost(pic);
  if (!who) return { ...post, pic };
  return { ...post, pic, girl: who.girl, user: who.user, ...(who.caption ? { caption: who.caption } : {}) };
}

function activate(n: NightState, combo: Combo | null, sourceEmoji: string, key: string): ActiveCombo[] {
  if (!combo) return n.activeCombos;
  return [...n.activeCombos, { ...combo, remaining: combo.window, sourceEmoji, key }];
}

const current = (n: NightState) => n.posts[n.index];

/** Can the post on screen be liked now */
export const canLike = (night: NightState) => {
  const post = current(night);
  return !night.ended && !!post && isInteractive(post) && !isSponsored(post) && !post.liked && !post.skipped && !night.noLikes && night.handsLeft > 0;
};

/** Like the post on screen: it goes into your hand. A full hand scores. */
export function likeCurrent(night: NightState, ctx: Ctx): NightState {
  if (!canLike(night)) return night;
  const on = current(night);
  const base = on.saved ? unsave(night, on) : night;
  const { saved: _, ...was } = on;
  const post: Post = { ...was, liked: true };
  const card: ChainPost = { id: post.id, type: post.type, seen: post.viewReward, liked: true, ...layersOf(post), ...(post.sparkled?.mult ? { sparkle: true } : {}), ...(isWild(post.filter) && !ctx.b.tonight?.noLayers ? { wild: true } : {}), ...(post.fromSaves ? { saved: true } : {}) };
  let n: NightState = {
    ...setPost(base, post),
    pot: potAdd(base.pot, card),
    likedCount: night.likedCount + 1,
    typeLiked: { ...night.typeLiked, [post.type]: (night.typeLiked[post.type] ?? 0) + 1 },
    likeStreak: { type: post.type, count: night.likeStreak?.type === post.type ? night.likeStreak.count + 1 : 1 },
    activeCombos: activate(night, post.combo, post.emoji, post.id),
    bestPost: trackBest(night, post, post.likeReward + post.viewReward),
  };
  n = countOn(n, post, 'likes');
  n = dispatch(ctx, ctx.hooks, n, { type: 'like', post, firstOfType: !night.typeLiked[post.type] });
  return checkEnd(scoreIfFull(ctx, n), ctx.b.hand.endAtTarget);
}

/** What happens once a night has ended: offer "stay awake" (rewarded ad) or go straight to the outro. */
export type EndOutcome = { kind: 'prompt'; reason: NightEnd } | { kind: 'outro'; reason: NightEnd };
export function endOutcome(ctx: Ctx, night: NightState, adReady: boolean): EndOutcome | null {
  if (!night.ended) return null;
  const short = projectedTotal(ctx, night) < night.target;
  // (staying awake only helps when you fell asleep, not when your likes ran out)
  if (short && night.ended === 'asleep' && night.revivesLeft > 0 && adReady) return { kind: 'prompt', reason: night.ended };
  return { kind: 'outro', reason: night.ended };
}

/** Idle drowsiness while the app is open. */
export function tick(ctx: Ctx, night: NightState, seconds: number): NightState {
  if (night.ended) return night;
  const { idlePerSec, timeRampPerMinute } = ctx.b.sleep;
  const rate = idlePerSec + timeRampPerMinute * (night.elapsed / 60);
  const gain = rate * seconds * sleepMultiplier(ctx.upgrades.coffee, ctx.b) * product(ctx.hooks, 'sleepMult');
  return checkEnd({ ...night, elapsed: night.elapsed + seconds, sleepiness: clamp(night.sleepiness + gain, 0, 100) }, ctx.b.hand.endAtTarget);
}

/** 🧠 hooks add when the night ends (from the night as it is now), by source */
export function endBonus(ctx: Ctx, night: NightState): { source: string; amount: number }[] {
  const out: { source: string; amount: number }[] = [];
  for (const h of ctx.hooks) {
    const v = h.endBrains ? Math.round(h.endBrains(night)) : 0;
    if (v) out.push({ source: h.label ?? 'Effect', amount: v });
  }
  return out;
}
const endBonusTotal = (ctx: Ctx, night: NightState) => endBonus(ctx, night).reduce((a, e) => a + e.amount, 0);

/** Total the night would score right now (incl. hooks' night-end 🧠). */
export function projectedTotal(ctx: Ctx, night: NightState): number {
  return night.earned + endBonusTotal(ctx, night);
}

/** Rewarded ad "stay awake": undo the ending a little. */
export function revive(ctx: Ctx, night: NightState): NightState {
  if (!night.ended || night.revivesLeft <= 0) return night;
  const m = ctx.b.monetization;
  return { ...night, ended: null, revivesLeft: night.revivesLeft - 1, sleepiness: 100 - m.reviveSleep };
}

/** The clout your friends pay for this night, if you pass it */
export const nightPays = (ctx: Ctx, night: NightState) => friendPays(ctx.friends, ctx.run.grown);

export function finishNight(ctx: Ctx, ended: NightState): NightResult {
  const night = closeNightPot(ctx, ended);
  const reason = night.ended ?? 'hands';
  const ends = endBonus(ctx, night);
  // hooks' night-end 🧠 is part of what you earned tonight
  const earned = night.earned + ends.reduce((a, e) => a + e.amount, 0);
  const total = earned;
  const friendClout = nightPays(ctx, night).reduce((a, p) => a + p.clout, 0);
  return {
    ...(ends.length ? { endBonus: ends } : {}),
    day: night.day,
    reason,
    sleepiness: night.sleepiness,
    earned,
    total,
    // (the dopamine above tonight's target: no longer the shop's money since clout; kept for the sim / summary)
    banked: Math.max(0, total - night.target),
    postsSeen: night.seenCount,
    liked: night.likedCount,
    handsLeft: night.handsLeft,
    comboHits: night.comboHits,
    ...(night.hands?.length ? { hands: night.hands } : {}),
    bestPost: night.bestPost,
    target: night.target,
    passed: total >= night.target,
    boss: night.boss,
    typeSeen: night.typeSeen,
    typeLiked: night.typeLiked,
    runDelta: night.runDelta ?? {},
    ...(night.deck ? { deck: deckAfter(night, night.deck) } : {}),
    ...(night.sealBank ? { sealBank: night.sealBank } : {}),
    ...(night.filterClout ? { filterClout: night.filterClout } : {}),
    ...(friendClout ? { friendClout } : {}),
    ...(night.grown ? { grown: night.grown } : {}),
    ...(night.fifth ? { fifth: night.fifth } : {}),
  };
}

/** The deck as the night leaves it: deleted cards gone, worn-off filters (Gold Hour) dropped, copies in */
function deckAfter(night: Pick<NightState, 'deleted' | 'faded' | 'added' | 'art' | 'seed'>, deck: DeckCard[]): DeckCard[] {
  const all = night.added?.length ? restickDeck(deck, [...deck, ...night.added], night.art ?? planNightArt(night.seed)) : deck;
  return all
    // (a boss's bad posts were only for tonight)
    .filter((c) => !isTonightBad(c) && !night.deleted?.includes(c.id))
    .map((c) => {
      if (!night.faded?.includes(c.id)) return c;
      const { filter: _, ...rest } = c;
      return rest;
    });
}

/** A boss beaten, with a character that finds friends: a Rare one joins you (no room: you get what it sells for) */
function bossFind(save: SaveData, r: NightResult, b: Balance): { friend: string; clout: number } | null {
  if (!b.friends.bossFind || !r.passed || !bossTier(r.day) || r.day >= totalNights(save)) return null;
  const f = findRare(save, rngFor(save.seed, 'boss-find', r.day));
  return f ? { friend: f.id, clout: save.friends.length < b.friends.slots ? 0 : friendSellValue(f, b) } : null;
}

export function applyResult(run: SaveData, r: NightResult): SaveData {
  // (already in, when the night was played on screen)
  const save = r.passed ? paySeals(run, r) : run;
  const b = runBalance(save);
  const s = save.stats;
  const gained = Math.max(0, r.total);
  const found = bossFind(save, r, b);
  return friendsMorning(r, {
    ...save,
    day: save.day + 1,
    firstNightDone: true,
    runOver: !r.passed,
    runWon: r.passed && r.day >= totalNights(save),
    history: [...save.history, 'played'],
    ...rollWeekMemory(save, save.day + 1, r.typeSeen, r.typeLiked),
    runCounts: addRunCounts(save.runCounts, r),
    nextNightBuffs: [],
    // category levels earned tonight (events)
    ...(() => {
      const { catSeen, catLike } = applyRunDelta(save, r.runDelta, b);
      return { catSeen, catLike };
    })(),
    shop: null,
    // clout: tonight's pay (only if you passed), interest on what you held (#motivation's in)
    clout: Math.max(0, save.clout + nightPayout(save.clout, r, b).total) + (found?.clout ?? 0),
    lastPayout: { ...nightPayout(save.clout, r, b), ...(found ? { found } : {}) },
    ...(found && !found.clout ? (({ friends, buzz }) => ({ friends, buzz }))(join(save, found.friend)) : {}),
    lifetimeDopamine: save.lifetimeDopamine + gained,
    meta: {
      runs: save.meta.runs + (r.passed ? 0 : 1),
      bestDay: Math.max(save.meta.bestDay, r.passed ? r.day : r.day - 1),
      bestNight: Math.max(save.meta.bestNight, r.total),
      lifetimeDopamine: save.meta.lifetimeDopamine + gained,
    },
    // you slept: the next night starts rested
    sleepPct: 0,
    // (a post added tonight with no picture gets its own)
    deck: pinDeckArt(r.deck ?? save.deck, save.seed),
    ...(r.grown ? { grown: keepGrown(save, r.grown) } : {}),
    stats: {
      nights: s.nights + 1,
      postsSeen: s.postsSeen + r.postsSeen,
      likes: s.likes + r.liked,
      combos: s.combos + r.comboHits,
      hands: (s.hands ?? 0) + (r.hands?.length ?? 0),
      fellAsleep: s.fellAsleep + (r.reason === 'asleep' ? 1 : 0),
      bestNight: Math.max(s.bestNight, r.total),
    },
  }, b);
}

/** After a night you passed: your friends' own doings (one sells for more, brings an object, levels a hand, leaves…) */
function friendsMorning(r: NightResult, save: SaveData, b: Balance): SaveData {
  const made = addCounts(save.made ?? {}, countKinds(r));
  let s: SaveData = r.hands?.length ? { ...save, made } : save;
  if (!r.passed || s.runWon) return s;
  const rng = rngFor(save.seed, 'friends-morning', r.day);
  const news: FriendNews[] = [];
  for (const f of withCopies(friendsOf(s))) {
    const t = f.target;
    if (t.kind === 'rule' && t.id === 'levelup') {
      for (const { id } of r.hands ?? []) {
        if (id === 'none' || rng() >= b.friends.levelChance) continue;
        s = { ...s, handLevels: { ...s.handLevels, [id]: (s.handLevels?.[id] ?? 0) + 1 } };
        news.push({ friend: f.id, level: id });
      }
    }
    if (t.kind === 'rule' && t.id === 'object' && (s.objects ?? []).length < b.objects.slots) {
      const { id } = weightedPick(rng, LOOSE_OBJECTS, LOOSE_OBJECTS.map((o) => objectOdds(o, b)));
      s = addObject(s, id, b);
      news.push({ friend: f.id, object: id });
    }
    if (t.kind === 'rule' && t.id === 'encore' && s.lastObject && (s.objects ?? []).length < b.objects.slots) {
      s = addObject(s, s.lastObject, b);
      news.push({ friend: f.id, object: s.objects![s.objects!.length - 1] });
    }
    // (as the night left it: with what an object gave it, without a filter that wore off)
    const fifth = t.kind === 'rule' && t.id === 'clone' ? s.deck.find((c) => c.id === r.fifth) : undefined;
    if (fifth) {
      s = { ...s, deck: [...s.deck, copyCard(s.deck, fifth)] };
      news.push({ friend: f.id, post: fifth.type });
    }
    // (a copy has nothing of its own to grow or lose)
    if (f.of) continue;
    if (t.kind === 'rule' && (t.id === 'egg' || (t.id === 'growpay' && bossTier(r.day)))) s = { ...s, grown: addCounts(s.grown ?? {}, { [f.id]: 1 }) };
    if ((f.melts && !grownAt(f, s.grown?.[f.id] ?? 0)) || (f.leaves && rng() < b.friends.leaveChance)) {
      const { [f.id]: _, ...grown } = s.grown ?? {};
      s = { ...s, grown, friends: s.friends.filter((id) => id !== f.id) };
      news.push({ friend: f.id, left: true });
    }
  }
  return news.length ? { ...s, lastPayout: { ...s.lastPayout!, news } } : s;
}

/** Growth is kept for the friends you still have */
const keepGrown = (save: SaveData, tonight: Record<string, number>) => Object.fromEntries(Object.entries(addCounts(save.grown ?? {}, tonight)).filter(([id]) => save.friends.includes(id))) as Record<string, number>;

/**
 * Clout a night pays (Balatro's cash-out): nothing if you missed the target; otherwise the night's pay
 * (no boss / a minor one / a major one), + per 5 likes left, + interest on the clout you hold, + friends that pay. what hands and bad posts pay is in already (paySeals).
 */
export interface Payout {
  night: number;
  likes: number;
  interest: number;
  /** Sparkle's luck, Gold Hour posts you didn't reach */
  filters: number;
  /** Friends that pay for a night (none: missing) */
  friends?: number;
  total: number;
}
/** What the likes you didn't use pay, in words: "10 likes left (1 per 5)" (they come in fives, a hand each) */
export const likesLeftText = (r: Pick<NightResult, 'handsLeft'>, b: Balance): string =>
  `${r.handsLeft ? `${r.handsLeft * b.hand.size} likes` : 'Likes'} left (${b.clout.perUnusedHand} per ${b.hand.size})`;

export function nightPayout(held: number, r: Pick<NightResult, 'day' | 'passed' | 'handsLeft' | 'filterClout' | 'friendClout'>, b: Balance): Payout {
  if (!r.passed) return { night: 0, likes: 0, interest: 0, filters: 0, total: 0 };
  const tier = bossTier(r.day);
  const night = tier === 'major' ? b.clout.perNight.major : tier === 'minor' ? b.clout.perNight.minor : b.clout.perNight.normal;
  const likes = Math.max(0, r.handsLeft ?? 0) * b.clout.perUnusedHand;
  const interest = Math.min(b.clout.interestMax, Math.floor(Math.max(0, held) / b.clout.interestPer));
  const filters = r.filterClout ?? 0;
  const friends = r.friendClout ?? 0;
  return { night, likes, interest, filters, ...(friends ? { friends } : {}), total: night + likes + interest + filters + friends };
}

const addCounts = <R extends Partial<Record<string, number>>>(a: R, b: R): R => {
  const out: Partial<Record<string, number>> = { ...a };
  Object.keys(b).forEach((k) => (out[k] = (out[k] ?? 0) + (b[k] ?? 0)));
  return out as R;
};

/** Adds tonight's seen / liked by category to the run's. */
export function addRunCounts(c: RunCounts | undefined, r: Pick<NightResult, 'typeSeen' | 'typeLiked'>): RunCounts {
  return {
    seen: addCounts(c?.seen ?? {}, r.typeSeen ?? {}),
    liked: addCounts(c?.liked ?? {}, r.typeLiked ?? {}),
  };
}

/** Adds tonight's counts to the round's; clears them when the next night starts a new round (after a boss). */
export function rollWeekMemory(
  save: Pick<SaveData, 'weekSeen' | 'weekLiked'>,
  nextDay: number,
  seen: Partial<Record<TypeId, number>> = {},
  liked: Partial<Record<TypeId, number>> = {},
): Pick<SaveData, 'weekSeen' | 'weekLiked'> {
  if (roundOf(nextDay) !== roundOf(nextDay - 1)) return { weekSeen: {}, weekLiked: {} };
  return { weekSeen: addCounts(save.weekSeen ?? {}, seen), weekLiked: addCounts(save.weekLiked ?? {}, liked) };
}
