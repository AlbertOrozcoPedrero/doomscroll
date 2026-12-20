import { FriendDef, friendsOf, giftFriends } from './friends';
import { giveTo, givesText, OBJECT_MAP, objectLabel, postHas } from './objects';
import { Hooks, HookState, product, sleepFlat, sum } from './hooks';
import { locationHooks, locationOf, runBalance } from './locations';
import { bossFor, bossTier, totalNights, weekOf } from './run';
import { bossEffect } from './bosses';
import { Balance, PlayableEffect } from './balance';
import { MINIGAME_MAP, pickMinigame } from './minigames';
import { LOCATION_EVENT_MAP, rollLocationEvent } from './locationEvents';
import { channelsOfType, KINDS, makeCaption, tagsForType, TYPE_MAP, TYPES } from './content';
import { sleepMultiplier } from './economy';
import { Action, applyActions, describeAction, applyRunDelta, catLevel, dispatch, GameEvent } from './events';
import { BAD_COLORS, BAD_POSTS, BadKind, badOf, deckCardAt, deckPosition, filterLabel, FILTERS, isWild, postIs, SEALS } from './deck';
import { rollGiftPack } from './shop';
import { chainPostId, clickbaitPot, duetId, HandScore, likeInPot, Pot, potAdd, scorePot } from './hands';
import { retriggerOps, runStages, ScoreOp, streakOps } from './scoring';
import { artSlot, badPic, keepPic, keptPics, picPost, pickPic, pinDeckArt, planNightArt, restickDeck } from './postArt';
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
  /** Your friends, in bar order (friends.ts): they add score ops to good posts */
  friends: FriendDef[];
}

/** Tonight's boss, if any */
export const activeBoss = (save: SaveData): BossId | null => bossFor(save, save.day);
/** Tonight's boss effect (bosses.ts): its hooks */
export const tonightBoss = (save: SaveData) => bossEffect(activeBoss(save), runBalance(save), save);

export const ctxFromSave = (save: SaveData): Ctx => {
  const boss = tonightBoss(save);
  return {
    b: runBalance(save),
    upgrades: save.upgrades,
    catSeen: save.catSeen,
    catLike: save.catLike,
    // the location's always-on effects (none yet) run first, then tonight's boss
    hooks: [...locationHooks(save), ...(boss.hooks ? [boss.hooks] : [])],
    boss: activeBoss(save),
    // your friends, then tonight's gifts (a friend's effect for this night only)
    friends: [...friendsOf(save), ...giftFriends(save.nextNightBuffs ?? [])],
  };
};

/** Dopamine needed to survive night `day`. */
export function targetFor(b: Balance, day: number): number {
  const n = day - 1;
  return Math.round((b.target.base + b.target.perNight * n + b.target.accel * n * n) * b.target.mult);
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Tonight's target for a save */
export const nightTarget = (save: Pick<SaveData, 'difficulty' | 'location'>, day: number) => targetFor(runBalance(save), day);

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

/**
 * Sends an event to the hooks and applies what they do; if it filled the sleep bar, the night ends.
 */
function fire(ctx: Ctx, n: NightState, event: GameEvent): NightState {
  const out = dispatch(ctx, ctx.hooks, n, event);
  return settle(ctx, n, out);
}
/** After actions ran: check the end. */
function settle(_ctx: Ctx, _before: NightState, out: NightState): NightState {
  return checkEnd(out);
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
  if (r.kind === 'likes') return `${r.amount >= 0 ? '+' : '−'}${Math.abs(r.amount)} [icon:heart] tonight`;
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
  return checkEnd(applyActions(ctx, n, actions, LOCATION_EVENT_MAP[ev.id]?.name ?? 'Event', { log: false }));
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
  return checkEnd(n);
}

// (tag combos are no longer created; old saved posts may still carry one)
export const comboMatches = (match: ComboMatch, post: Pick<Post, 'type' | 'tags'> & Partial<Pick<Post, 'filter'>>) =>
  match.kind === 'type' ? postIs(post, match.id) : post.tags.includes(match.id);

function checkEnd(n: NightState): NightState {
  // always keep the sleep bar in range
  const clamped = n.sleepiness > 100 ? { ...n, sleepiness: 100 } : n;
  if (clamped.ended) return clamped;
  if (clamped.sleepiness >= 100) return { ...clamped, sleepiness: 100, ended: 'asleep' };
  // your last like used or lost: the night is over
  if (clamped.likesLeft <= 0) return { ...clamped, likesLeft: 0, ended: 'likes' };
  return clamped;
}

function trackBest(n: NightState, post: Post, amount: number): NightState['bestPost'] {
  if (amount <= 0) return n.bestPost;
  if (!n.bestPost || amount > n.bestPost.amount) return { caption: post.caption, emoji: post.emoji, amount };
  return n.bestPost;
}

/** Applies the "seen" effects of posts[i] and pre-generates posts[i + 1]. */
function seePost(ctx: Ctx, night: NightState, i: number): NightState {
  const { b } = ctx;
  const post = night.posts[i];
  if (!post) return night;
  if (post.seen) {
    // (safety) a post already seen is never scored twice; linked effects still count it
    const counted = night.activeCombos.filter((c) => c.untilHit || c.remaining > 1).map((c) => (c.untilHit ? c : { ...c, remaining: c.remaining - 1 }));
    let again: NightState = checkEnd({ ...night, index: i, activeCombos: counted });
    if (!again.ended && !again.posts[i + 1]) again = { ...again, posts: [...again.posts, feedPost(ctx, again, i + 1)] };
    return again;
  }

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
  const luck = fdef?.luck?.(b);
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
    { stage: 'points', side: 'both', kind: 'x', value: tol, label: `😑 ${catLabel} seen ${seenBefore}× tonight` },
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
  const late = night.seenCount >= b.sleep.lateAfterPosts ? b.sleep.lateExtra : 0;
  const sleepGain = isSponsored(post)
    ? 0
    : Math.max(b.sleep.minPerPost, b.sleep.basePerPost + late + post.sleepDelta + sleepFlat(ctx.hooks, post)) *
      sleepMultiplier(ctx.upgrades.coffee, b) *
      product(ctx.hooks, 'sleepMult');
  // shown on the post ("Sleepiness +5.7%") for categories that change it a lot
  seen.sleepGain = Math.round(sleepGain * 10) / 10;

  // keep anything queued after it (posts pushed down by an inserted one)
  const posts = night.posts.slice();
  posts[i] = seen;
  let next: NightState = {
    ...night,
    // the night as it was before this post was scored: an object re-scores the post from here (applyObject)
    beforeSeen: withoutSnapshot(night),
    posts,
    index: i,
    sleepiness: clamp(night.sleepiness + sleepGain, 0, 100),
    // (a post's Seen pays only through the pot; a negative Seen costs right away)
    earned: night.earned + (viewReward < 0 ? viewReward : 0),
    seenCount: night.seenCount + 1,
    comboHits: night.comboHits + hits,
    typeSeen: isSponsored(post) ? night.typeSeen : { ...night.typeSeen, [post.type]: seenBefore + 1 },
    ...(streak ? { streak } : {}),
    ...(sparkleClout ? { filterClout: (night.filterClout ?? 0) + sparkleClout } : {}),
    activeCombos: post.seenCombo ? [...stillActive, { ...post.seenCombo, remaining: post.seenCombo.window, sourceEmoji: post.emoji, key: `${post.id}-seen` }] : stillActive,
    bestPost: trackBest(night, seen, viewReward),
  };
  // The pot: a good post goes in (#duet twice, its copy: duetId; a wild one: Black & White); a bad post hits it
  // (promos and playable ads are skipped over)
  let cashed: Cashed | null = null;
  if (next.potLost) next = { ...next, potLost: undefined };
  if (!isSponsored(post)) {
    if (post.type === 'ads') {
      const hit = badPost(ctx, next, post);
      next = hit.night;
      cashed = hit.cashed;
    } else {
      const times = (post.seal ? SEALS[post.seal].potTimes : undefined) ?? 1;
      let pot = next.pot;
      for (let t = 0; t < times; t++) pot = potAdd(pot, { id: t ? duetId(post.id) : post.id, type: post.type, seen: viewReward, ...layersOf(post), ...(sparkleMult ? { sparkle: true } : {}), ...(isWild(filt) ? { wild: true } : {}) });
      next = { ...next, pot };
    }
  }
  // Events (before the next post is generated, so feed changes already apply to it).
  if (!isSponsored(post)) {
    const before = next;
    if (hits > 0) next = dispatch(ctx, ctx.hooks, next, { type: 'combo', post: seen, hits });
    next = dispatch(ctx, ctx.hooks, next, { type: 'seen', post: seen, firstOfType: seenBefore === 0 });
    if (cashed) next = cashOut(ctx, next, cashed.pot, cashed.by, cashed.clickbait);
    // an upcoming post that already exists follows the new feed rules
    next = settle(ctx, before, next);
  }
  next = checkEnd(next);
  if (!next.ended && !next.posts[i + 1]) next = { ...next, posts: [...next.posts, feedPost(ctx, next, i + 1)] };
  return next;
}

const runEmoji = (t: TypeId) => TYPE_MAP[t].icon;

/** A night without its `beforeSeen` copy (a snapshot never holds another one) */
function withoutSnapshot(n: NightState): NightState {
  if (!n.beforeSeen) return n;
  const { beforeSeen: _, ...rest } = n;
  return rest;
}

/**
 * Why an object can't be used on the post on screen right now (null = it can): only a good post (not an ad, not a
 * minigame) that doesn't have it yet, before anything else happened on it (a hand it closed, an event on it).
 */
export function applyObjectWhy(ctx: Ctx, night: NightState, objectId: string): string | null {
  const o = OBJECT_MAP[objectId];
  if (!o) return 'Unknown object';
  if (night.ended) return 'The night is over';
  const post = current(night);
  if (!post || !post.seen || isSponsored(post)) return 'Not on this post';
  // a bad post: only deleting it (it can't be turned into a good one)
  if (!isInteractive(post) && o.gives.kind !== 'delete') return o.gives.kind === 'type' ? 'Not on a bad post' : 'Not on this post';
  if (postHas(o.gives, post)) return 'It has that already';
  if (o.gives.kind === 'delete') {
    // (it leaves after tonight: no score changes, so nothing to replay)
    if (!post.card || !night.deck) return 'Not on this post';
    if (night.deleted?.includes(post.card)) return 'Deleted already';
    if (night.deck.length - (night.deleted?.length ?? 0) <= 1) return 'Your feed needs a post';
    return null;
  }
  // a new category: the post is dealt again from its deck card (a night without a deck has none)
  if (o.gives.kind === 'type' && !post.card) return 'Not on this post';
  const replayed = replaySeen(ctx, night, (p) => p);
  if (!replayed) return 'Too late for this post';
  return null;
}

/**
 * The post on screen, scored again from the night just before it was seen (`beforeSeen`), with `change` made to
 * it (its like replayed too). Null when that can't be done honestly: no snapshot, or something else happened
 * since (a hand it closed, a location event on it, a minigame…).
 */
function replaySeen(ctx: Ctx, night: NightState, change: (p: Post) => Post, card?: (c: DeckCard) => DeckCard): NightState | null {
  const snap = night.beforeSeen;
  const i = night.index;
  const was = snap?.posts[i];
  const post = night.posts[i];
  if (!snap || !was || was.seen || !post || was.id !== post.id) return null;
  const replay = (s: NightState) => {
    let n = seePost(ctx, s, i);
    if (post.liked) n = likeCurrent(n, ctx);
    return n;
  };
  // the night as seeing (and liking) it made it: anything else since means we can't replay it
  const orig = replay(snap);
  const same = (a: NightState, b: NightState) =>
    a.index === b.index && a.seenCount === b.seenCount && a.likedCount === b.likedCount && a.likesLeft === b.likesLeft && a.posts.length === b.posts.length &&
    (a.hands?.length ?? 0) === (b.hands?.length ?? 0) && (a.pendingPacks?.length ?? 0) === (b.pendingPacks?.length ?? 0) && JSON.stringify(a.locEvent ?? null) === JSON.stringify(b.locEvent ?? null);
  if (!same(orig, night)) return null;
  // a hand that scored when it arrived has already played: the post can't change under it
  if ((orig.hands?.length ?? 0) > (snap.hands?.length ?? 0)) return null;
  const posts = snap.posts.slice();
  posts[i] = change(was);
  let deck = card && snap.deck && post.card ? snap.deck.map((c) => (c.id === post.card ? card(c) : c)) : snap.deck;
  // its card changed category: it gets a picture of its new category (postArt.ts restickDeck) and the post is dealt
  // again as one of that category (her account, her caption), so the Seen hand counts it as its new category
  const typeOf = (d: DeckCard[] | undefined) => d?.find((c) => c.id === post.card)?.type;
  if (deck && snap.deck && typeOf(deck) !== typeOf(snap.deck)) {
    deck = restickDeck(snap.deck, deck, snap.art ?? planNightArt(snap.seed));
    posts[i] = feedPost(ctx, { ...snap, deck }, i);
  }
  const next = replay({ ...snap, posts, ...(deck ? { deck } : {}) });
  // time kept passing since it was seen: keep the clock and the idle drowsiness it added
  return checkEnd({ ...next, elapsed: night.elapsed, sleepiness: clamp(next.sleepiness + (night.sleepiness - orig.sleepiness), 0, 100) });
}

/**
 * Use an object on the post on screen: it gets the object's rarity, hashtag, filter or category (its deck card too,
 * so it keeps it), and is scored again, with the Seen hand it's in (a new category can turn 🐾🐾 + 🍜 into a
 * Triple). The caller takes the object out of your bar. Unchanged if it can't be used.
 * If this is its first layer, the post keeps the picture it's showing for the rest of the run.
 */
export function applyObject(ctx: Ctx, night: NightState, objectId: string): NightState {
  if (applyObjectWhy(ctx, night, objectId)) return night;
  const o = OBJECT_MAP[objectId];
  if (o.gives.kind === 'delete') {
    const post = night.posts[night.index];
    const log = { source: `${o.emoji} ${objectLabel(o)}`, text: `${post.emoji} leaves your feed after tonight`, at: night.seenCount };
    return { ...night, deleted: [...(night.deleted ?? []), post.card!], eventLog: [...(night.eventLog ?? []), log].slice(-ctx.b.events.logSize) };
  }
  const pic = night.posts[night.index]?.pic;
  let kept: string | undefined;
  const card = (c: DeckCard) => {
    const next = keepPic(c, giveTo(o.gives, c), pic);
    kept = next.pic;
    return next;
  };
  let next = replaySeen(ctx, night, (p) => giveTo(o.gives, p), card);
  if (!next) return night;
  // the post on screen shows the picture its card now keeps
  // (a post that changed category has its new category's picture already: never its old one)
  if (o.gives.kind !== 'type' && kept !== undefined && next.posts[next.index].pic === undefined) {
    const posts = next.posts.slice();
    posts[next.index] = withPic(posts[next.index], kept);
    next = { ...next, posts };
  }
  const post = next.posts[next.index];
  const log = { source: `${o.emoji} ${objectLabel(o)}`, text: `gave ${givesText(o.gives)} to ${post.emoji}`, at: next.seenCount };
  return { ...next, eventLog: [...(next.eventLog ?? []), log].slice(-ctx.b.events.logSize) };
}

/** A bad post hits (deck.ts → BAD_POSTS): what it does to the night, and a pot it cashes out (Clickbait) */
function badPost(ctx: Ctx, night: NightState, post: Post): { night: NightState; cashed: Cashed | null } {
  const kind: BadKind = post.bad ?? 'ad';
  const def = BAD_POSTS[kind];
  const log = (n: NightState, text: string): NightState => ({ ...n, eventLog: [...(n.eventLog ?? []), { source: `${post.emoji} ${def.name}`, text, at: n.seenCount }].slice(-ctx.b.events.logSize) });
  const pot = night.pot?.posts.length ? night.pot : undefined;
  switch (kind) {
    case 'ad':
      return { night: pot ? log({ ...night, pot: undefined, potLost: pot }, 'broke the pot: lost') : night, cashed: null };
    case 'ex':
      return { night: night.likesLeft > 0 ? log({ ...night, likesLeft: night.likesLeft - 1 }, 'took a like') : night, cashed: null };
    case 'clickbait': {
      if (!pot) return { night, cashed: null };
      const cb = clickbaitPot(pot, rngFor(night.seed, 'clickbait', post.id));
      const clickbait = { before: pot.posts.map((p) => ({ id: p.id, type: p.type })), shuffled: cb.shuffled, removed: cb.removed };
      return { night: log({ ...night, pot: undefined }, `shuffled the pot, burnt ${cb.removed.length}, cashed out the rest`), cashed: { pot: cb.pot, by: 'clickbait', clickbait } };
    }
    case 'ragebait': {
      const k = ctx.b.badPosts.rageBaitPosts;
      return { night: log({ ...night, rageUntil: night.seenCount + k }, `no likes for the next ${k} posts`), cashed: null };
    }
  }
}

/** A pot about to cash out: what cashes it, and Clickbait's shuffle and burn */
type Cashed = { pot: Pot; by: HandScore['by']; clickbait?: HandScore['clickbait'] };

/** Likes are blocked right now (Rage bait) */
export const likesBlocked = (night: Pick<NightState, 'rageUntil' | 'seenCount'>) => night.rageUntil !== undefined && night.seenCount <= night.rageUntil;

/** A pot cashes out: it scores (added to the night's 🧠, listed, an event) and empties */
function cashOut(ctx: Ctx, night: NightState, pot: Pot, by: HandScore['by'], clickbait?: HandScore['clickbait']): NightState {
  const h = { ...scorePot(ctx.b, pot, night.seenCount, by, runEmoji, ctx.friends), ...(clickbait ? { clickbait } : {}) };
  let n: NightState = { ...night, pot: undefined, earned: night.earned + h.extra, hands: [...(night.hands ?? []), h] };
  // clout its cards pay as it cashes out (#motivation; paid with the night's clout)
  if (h.clout) {
    n.sealBank = (n.sealBank ?? 0) + h.clout;
    const tags = [...new Set((h.postLayers ?? []).flatMap((l) => (l.seal && SEALS[l.seal].streakClout ? [`[tag:${l.seal}]`] : [])))];
    n.eventLog = [...(n.eventLog ?? []), { source: tags.join(' '), text: `+${h.clout} 👑 clout`, at: n.seenCount }].slice(-ctx.b.events.logSize);
  }
  // a filter that may wear off (Gold Hour): each card that cashed out rolls once; its deck card loses it after tonight
  for (const id of h.postIds) {
    if (chainPostId(id) !== id) continue;
    const post = n.posts.find((p) => p.id === id);
    const chance = post?.filter ? FILTERS[post.filter].fadeChance?.(ctx.b) ?? 0 : 0;
    if (!post?.card || !chance || n.faded?.includes(post.card)) continue;
    if (rngFor(n.seed, 'fade', id, h.at)() < chance) {
      n = { ...n, faded: [...(n.faded ?? []), post.card], eventLog: [...(n.eventLog ?? []), { source: filterLabel(post.filter!), text: 'wore off: gone after tonight', at: n.seenCount }].slice(-ctx.b.events.logSize) };
    }
  }
  return dispatch(ctx, ctx.hooks, n, { type: 'hand', types: h.types, postIds: h.postIds, liked: h.liked, points: h.points, mult: h.mult, total: h.total, extra: h.extra });
}

/** The night ends: an unbanked pot is lost */
export function closeNightPot(_ctx: Ctx, night: NightState): NightState {
  return night.pot ? { ...night, pot: undefined } : night;
}

/** What the pot would pay if you cashed it out now (dopamine × Rush), or null */
export function potNow(ctx: Ctx, night: NightState): HandScore | null {
  return night.pot?.posts.length ? scorePot(ctx.b, night.pot, night.seenCount, 'like', runEmoji, ctx.friends) : null;
}

/** `ctx` defaults to ctxFromSave(save); pass one to add listeners (tests, fuzz). */
export function startNight(save: SaveData, seed = nightSeed(save.seed, save.day), ctx: Ctx = ctxFromSave(save)): NightState {
  const { b } = ctx;
  const lvl = save.upgrades;
  const base: NightState = {
    seed,
    day: save.day,
    sleepiness: clamp(save.sleepPct ?? 0, 0, b.night.maxCarrySleep),
    likesLeft: b.start.likes + lvl.likes * b.perLevel.likes + sum(ctx.hooks, 'extraLikes'),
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
    typeLiked: {},
    runDelta: {},
    eventLog: [],
    eventActions: 0,
    eventSeq: 0,
    // tonight's copy of the deck (an empty / missing deck = the old random feed)
    ...(save.deck?.length ? { deck: save.deck.map((c) => ({ ...c })) } : {}),
    // tonight's pictures, decided now: the screen preloads them, and each post is the post of the girl in it
    art: planNightArt(seed),
  };
  // Buffs carried over from a skip reward.
  for (const bf of save.nextNightBuffs) {
    if (bf.likes) base.likesLeft += bf.likes;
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

/** Swipe: move to the next post. Only ever one step forward. */
export function nextPost(ctx: Ctx, night: NightState): NightState {
  if (night.ended) return night;
  return seePost(ctx, night, night.index + 1);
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
function feedPost(ctx: Ctx, n: NightState, j: number): Post {
  const card = deckCardAt(n, j);
  if (!card) return generatePost(ctx, n, j);
  // the card is what the post is (category, edition, seal: its only tag); the rest is rolled when it's shown
  const post = generatePost(ctx, n, j, { type: card.type, rarity: card.rarity, tags: card.seal ? [card.seal] : [], ...(card.seal ? { seal: card.seal } : {}), ...(card.filter ? { filter: card.filter } : {}), card: card.id });
  if (post.type !== card.type) return post;
  // a bad post: its kind (Ad, Your ex, Clickbait, Rage bait) shows on it
  const bad = badOf(card);
  if (bad) {
    const def = BAD_POSTS[bad];
    const r = rngFor(n.seed, 'bad', j);
    // her picture, and the caption she wrote for it (no pictures yet: a random caption)
    const art = badPic(def.who, card.id, n.seed);
    const caption = art ? def.captions[art.n - 1] ?? pick(r, def.captions) : pick(r, def.captions);
    return { ...post, bad, user: def.user, avatar: def.emojis[0], emoji: pick(r, def.emojis), caption, colors: BAD_COLORS, ...(art ? { pic: art.pic } : {}) };
  }
  // a post that kept its picture (it has layers) shows it; the others: the card's slot in tonight's pile for its category (no repeats within a pass)
  const slot = artSlot(n.deck!, card, Math.floor(deckPosition(n, j) / n.deck!.length));
  const pic = card.pic ?? (slot === null ? undefined : pickPic(n.art ?? planNightArt(n.seed), card.type, slot, keptPics(n.deck!, card.type)));
  return pic ? withPic(post, pic) : post;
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
  return !night.ended && !!post && isInteractive(post) && !isSponsored(post) && !post.liked && night.likesLeft > 0 && !likesBlocked(night);
};

/** Like the post on screen: it cashes the pot out (hooks can react to it through events). Your last like ends the night. */
export function likeCurrent(night: NightState, ctx: Ctx): NightState {
  const post = current(night);
  if (!canLike(night)) return night;
  const posts = night.posts.slice();
  posts[night.index] = { ...post, liked: true };
  let n: NightState = {
    ...night,
    posts,
    likesLeft: night.likesLeft - 1,
    likedCount: night.likedCount + 1,
    typeLiked: { ...night.typeLiked, [post.type]: (night.typeLiked[post.type] ?? 0) + 1 },
    likeStreak: { type: post.type, count: night.likeStreak?.type === post.type ? night.likeStreak.count + 1 : 1 },
    activeCombos: activate(night, post.combo, post.emoji, post.id),
    bestPost: trackBest(night, post, post.likeReward + post.viewReward),
  };
  if (night.pot?.posts.length) n = cashOut(ctx, n, likeInPot(night.pot, post.id), 'like');
  return checkEnd(fire(ctx, n, { type: 'like', post: posts[night.index], firstOfType: !night.typeLiked[post.type] }));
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
  return checkEnd({ ...night, elapsed: night.elapsed + seconds, sleepiness: clamp(night.sleepiness + gain, 0, 100) });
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

export function finishNight(ctx: Ctx, ended: NightState): NightResult {
  const night = closeNightPot(ctx, ended);
  const reason = night.ended ?? 'asleep';
  const ends = endBonus(ctx, night);
  // hooks' night-end 🧠 is part of what you earned tonight
  const earned = night.earned + ends.reduce((a, e) => a + e.amount, 0);
  const total = earned;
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
    likesLeft: night.likesLeft,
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
  };
}

/** The deck as the night leaves it: deleted cards gone, worn-off filters (Gold Hour) dropped */
function deckAfter(night: Pick<NightState, 'deleted' | 'faded'>, deck: DeckCard[]): DeckCard[] {
  if (!night.deleted?.length && !night.faded?.length) return deck;
  return deck
    .filter((c) => !night.deleted?.includes(c.id))
    .map((c) => {
      if (!night.faded?.includes(c.id)) return c;
      const { filter: _, ...rest } = c;
      return rest;
    });
}

export function applyResult(save: SaveData, r: NightResult): SaveData {
  const b = runBalance(save);
  const s = save.stats;
  const gained = Math.max(0, r.total);
  return {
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
    // clout: tonight's pay (only if you passed), interest on what you held, #motivation likes
    clout: Math.max(0, save.clout + nightPayout(save.clout, r, b).total),
    lastPayout: nightPayout(save.clout, r, b),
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
    stats: {
      nights: s.nights + 1,
      postsSeen: s.postsSeen + r.postsSeen,
      likes: s.likes + r.liked,
      combos: s.combos + r.comboHits,
      hands: (s.hands ?? 0) + (r.hands?.length ?? 0),
      fellAsleep: s.fellAsleep + (r.reason === 'asleep' ? 1 : 0),
      bestNight: Math.max(s.bestNight, r.total),
    },
  };
}

/**
 * Clout a night pays (Balatro's cash-out): nothing if you missed the target; otherwise the night's pay
 * (weekday / Saturday / Sunday boss), + per like left, + interest on the clout you held, + #motivation's hands.
 */
export interface Payout {
  night: number;
  likes: number;
  interest: number;
  seals: number;
  /** Sparkle's luck, Gold Hour posts you didn't reach */
  filters: number;
  total: number;
}
export function nightPayout(held: number, r: Pick<NightResult, 'day' | 'passed' | 'likesLeft' | 'sealBank' | 'filterClout'>, b: Balance): Payout {
  if (!r.passed) return { night: 0, likes: 0, interest: 0, seals: 0, filters: 0, total: 0 };
  const tier = bossTier(r.day);
  const night = tier === 'major' ? b.clout.perNight.major : tier === 'minor' ? b.clout.perNight.minor : b.clout.perNight.normal;
  const likes = Math.max(0, r.likesLeft ?? 0) * b.clout.perUnusedLike;
  const interest = Math.min(b.clout.interestMax, Math.floor(Math.max(0, held) / b.clout.interestPer));
  const seals = r.sealBank ?? 0;
  const filters = r.filterClout ?? 0;
  return { night, likes, interest, seals, filters, total: night + likes + interest + seals + filters };
}

const addCounts = <K extends string>(a: Partial<Record<K, number>>, b: Partial<Record<K, number>>) => {
  const out: Partial<Record<K, number>> = { ...a };
  (Object.keys(b) as K[]).forEach((k) => (out[k] = (out[k] ?? 0) + (b[k] ?? 0)));
  return out;
};

/** Adds tonight's seen / liked by category to the run's. */
export function addRunCounts(c: RunCounts | undefined, r: Pick<NightResult, 'typeSeen' | 'typeLiked'>): RunCounts {
  return {
    seen: addCounts(c?.seen ?? {}, r.typeSeen ?? {}),
    liked: addCounts(c?.liked ?? {}, r.typeLiked ?? {}),
  };
}

/** Adds tonight's counts to the week's; clears them when the next night starts a new week. */
export function rollWeekMemory(
  save: Pick<SaveData, 'weekSeen' | 'weekLiked'>,
  nextDay: number,
  seen: Partial<Record<TypeId, number>> = {},
  liked: Partial<Record<TypeId, number>> = {},
): Pick<SaveData, 'weekSeen' | 'weekLiked'> {
  if (weekOf(nextDay) !== weekOf(nextDay - 1)) return { weekSeen: {}, weekLiked: {} };
  return { weekSeen: addCounts(save.weekSeen ?? {}, seen), weekLiked: addCounts(save.weekLiked ?? {}, liked) };
}
