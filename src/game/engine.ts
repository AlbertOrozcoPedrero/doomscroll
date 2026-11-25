import { APPS, APPS_ENABLED, AppHooks, AppState, appLevel, appMaxLevel, applyTraced, product, resolveApps, sleepFlat, sum, typeWeightMult } from './apps';
import { locationHooks, locationOf, runBalance } from './locations';
import { FRIEND_MAP, pairPartner, takesShareOf, friendHooks } from './friends';
import { bossFor, bossTier, totalNights, weekOf } from './run';
import { Balance, getBalance, PlayableEffect } from './balance';
import { MINIGAME_MAP, pickMinigame } from './minigames';
import { LOCATION_EVENT_MAP, rollLocationEvent } from './locationEvents';
import { CHANNEL_MAP, channelsOfType, KINDS, makeCaption, tagsForType, TYPE_MAP, TYPES } from './content';
import { batteryMax, defaultTypeRecord, rarityOdds, sleepMultiplier, typeBiasWeight } from './economy';
import { Action, applyActions, describeAction, applyRunDelta, biasLevel, catLevel, dispatch, GameEvent } from './events';
import { itemActions, itemDeckChange, itemInfo, itemKeysWith, itemPost, itemWeight, randomDeckItemKey } from './items';
import { PACK_NAMES } from './packNames';
import { applyDeckChange, changes, dealtThisPass, deckCardAt, deckChoices, deckPicks, FILTERS, postIs } from './deck';
import { rollGiftPack } from './shop';
import { bumpCounter, nightPassed, runInfo } from './runInfo';
import { nightSeed, pick, randInt, Rng, rngFor, weightedPick } from './rng';
import {
  ActiveCombo,
  Combo,
  ComboMatch,
  FollowedAccount,
  NightEnd,
  NightResult,
  RunCounts,
  NightState,
  Post,
  PostSpec,
  PlayableRoll,
  BossId,
  Rarity,
  RunInfo,
  SaveData,
  BonusKind,
  ShareEffect,
  ShareKind,
  Step,
  TagId,
  TypeId,
  Upgrades,
} from './types';

/** Everything the engine needs from the save, frozen for the night. */
export interface Ctx {
  b: Balance;
  upgrades: Upgrades;
  typeBias: Record<TypeId, number>;
  /** Category upgrade levels (Seen / Like) */
  catSeen: Record<TypeId, number>;
  catLike: Record<TypeId, number>;
  /** Apps (in dock order) followed by friends. They also listen to events (`on`). */
  apps: AppHooks[];
  installedApps: string[];
  appLevels: Record<string, number>;
  /** Tonight's Sunday boss, if any */
  boss: BossId | null;
  weekSeen: Partial<Record<TypeId, number>>;
  weekLiked: Partial<Record<TypeId, number>>;
  /** Friends you can share with tonight (none on the Muted boss) */
  shareFriends: string[];
  /** Demo: scripted posts for the first slots of tonight's feed */
  script?: PostSpec[];
  /** The run as friends see it tonight (counters, empty slots, category of the night…) */
  run?: RunInfo;
}

/** Tonight's boss is off: a friend who stops bosses (Your grandma), or one unfriended tonight to do it (The Wrestler) */
export const bossOff = (save: SaveData): boolean => save.bossOffDay === save.day || friendHooks(save.friends).some((h) => h.noBoss);
/** Tonight's boss, if it's on */
export const activeBoss = (save: SaveData): BossId | null => (bossOff(save) ? null : bossFor(save, save.day));
/** Friends that work tonight: all of them, or only the leftmost few on Group Chat Muted */
export const activeFriends = (save: SaveData): string[] => (activeBoss(save) === 'muted' ? save.friends.slice(0, runBalance(save).bosses.mutedActive) : save.friends);

export const ctxFromSave = (save: SaveData): Ctx => {
  const run = runInfo(save, activeFriends(save));
  return {
  b: runBalance(save),
  upgrades: save.upgrades,
  typeBias: save.typeBias,
  catSeen: save.catSeen,
  catLike: save.catLike,
  // the location's always-on effects (none yet) run first, then apps in dock order, then friends
  apps: [...locationHooks(save), ...(APPS_ENABLED ? resolveApps(save.apps, save.appLevels) : []), ...friendHooks(activeFriends(save), run)],
  installedApps: save.apps,
  appLevels: save.appLevels ?? {},
  boss: activeBoss(save),
  weekSeen: save.weekSeen ?? {},
  weekLiked: save.weekLiked ?? {},
  shareFriends: activeBoss(save) === 'quietchat' ? [] : activeFriends(save).filter((id) => FRIEND_MAP[id]),
  script: save.demo && save.demo.scriptDay === save.day ? save.demo.script : undefined,
  run,
  };
};

/** Dopamine needed to survive night `day`. */
export function targetFor(b: Balance, day: number): number {
  const n = day - 1;
  return Math.round((b.target.base + b.target.perNight * n + b.target.accel * n * n) * b.target.mult);
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Tonight's target for a save (the demo can override it). */
export const nightTarget = (save: Pick<SaveData, 'demo' | 'difficulty' | 'location'>, day: number) => save.demo?.targets[day] ?? targetFor(runBalance(save), day);

/** What the feed needs from tonight to pick a category */
export type FeedState = Pick<NightState, 'reportWeights'> & Partial<Pick<NightState, 'buffs' | 'runDelta'>>;

export function typeWeight(ctx: Ctx, feed: FeedState, type: TypeId): number {
  const apps = typeWeightMult(ctx.apps, type);
  if (type === 'ads') return apps * TYPE_MAP.ads.baseWeight * Math.pow(ctx.b.ads.blockFactorPerLevel, ctx.upgrades.adblock) * (ctx.boss === 'adbreak' ? ctx.b.bosses.adBreakMult : 1);
  // tonight's Spotlight / Mute (items or event actions)
  const tonight = (feed.buffs ?? []).reduce((acc, bf) => (bf.type === type && bf.weightMult !== undefined ? acc * Math.max(0, bf.weightMult) : acc), 1);
  return apps * tonight * TYPE_MAP[type].baseWeight * feed.reportWeights[type] * typeBiasWeight(biasLevel(ctx, feed.runDelta, type), ctx.b);
}

/** Ads can't be liked, reported, saved or followed. */
export const isInteractive = (post: Pick<Post, 'type'>) => post.type !== 'ads';
/** App promos and playable ads: no Seen value, no sleepiness, nothing reacts to them */
export const isSponsored = (post: Pick<Post, 'appAd' | 'playable'>) => !!post.appAd || !!post.playable;

/** How many accounts you can follow at once (follows are slots: unfollowing frees one). */
export function followSlots(ctx: Ctx): number {
  return ctx.b.start.follows + ctx.upgrades.follows * ctx.b.perLevel.follows;
}

const sameTags = (a: TagId[], b: TagId[]) => a.length === b.length && a.every((t) => b.includes(t));

/**
 * Deterministic: the same (seed, index, report weights, follows, bias) always
 * gives the same post.
 */
export function generatePost(
  ctx: Ctx,
  feed: Pick<NightState, 'seed' | 'reportWeights' | 'followed' | 'appAdSlots'> & Partial<Pick<NightState, 'playableSlots' | 'target'>> & FeedState,
  index: number,
  /** Force some of it (post maker items); otherwise the demo's script for this slot, if any */
  forced?: PostSpec,
): Post {
  const { b } = ctx;
  const rng = rngFor(feed.seed, 'post', index);
  // Demo: a scripted slot forces what it says (the rest is rolled as usual)
  const spec: PostSpec | undefined = forced ?? ctx.script?.[index];
  if (spec?.appAd) {
    const ad = appAdPost(ctx, feed.seed, index, spec.appAd);
    if (ad) return ad;
  }
  // The first post of a night is never an ad (neither a regular ad nor an app promo).
  if (!spec && index > 0 && feed.appAdSlots.includes(index)) {
    const ad = appAdPost(ctx, feed.seed, index);
    if (ad) return ad;
  }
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
  let channel = pick(rng, channelsOfType(type));
  // A followed account of this category shows up now and then (own rng stream).
  const fr = rngFor(feed.seed, 'follow', index);
  const mine = b.features.follow ? feed.followed.filter((a) => a.type === type) : [];
  const account = spec
    ? spec.followed && mine.length ? mine[0] : null
    : mine.length && fr() < b.follow.chance ? mine[Math.floor(fr() * mine.length)] : null;
  if (account && CHANNEL_MAP[account.channelId]) channel = CHANNEL_MAP[account.channelId];
  const def = TYPE_MAP[channel.type];

  // 2. Format and rarity
  const kind = weightedPick(rng, KINDS, def.kinds);
  const odds = rarityOdds(ctx.upgrades.algorithm, b);
  const rRoll = rng();
  const rarity: Rarity = spec?.rarity ?? (!def.positive ? 'common' : rRoll < odds.viral ? 'viral' : rRoll < odds.viral + odds.rare ? 'rare' : 'common');
  // editions (rare / trending / viral) apply when the post is seen (seePost), in the Points × Mult order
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
  // A followed account always carries exactly the tags it had when you followed it.
  if (account) tags = [...account.tags];
  const followedAs = account ?? (!b.features.follow ? undefined : feed.followed.find((a) => a.channelId === channel.id && sameTags(a.tags, tags))) ?? null;
  if (followedAs) tags = [...followedAs.tags];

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
      steps.push({ source: rarity === 'viral' ? '[icon:flame] Viral' : '[icon:sparkle] Rare', delta: next - cur, mult: rMult });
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
  // 5b. A like's extra (some good posts, never with a combo; own rng stream). Rare / viral: more often, better, sometimes two.
  const lr = rngFor(feed.seed, 'likebonus', index);
  const likeChance = (rarity === 'common' ? b.likeBonus.chance : b.rareBonus.likeChance[rarity]) + sum(ctx.apps, 'likeBonusChance');
  const likeBonus = !b.features.likeBonus
    ? null // feature flag: likes carry no extra
    : spec && 'likeBonus' in spec
      ? spec.likeBonus ? bonusOf(ctx, spec.likeBonus, baseLike, lr, def.id, 'like') : null
      : spec && !forced
        ? null // the demo's scripted posts only carry what they say
        : def.positive && !combo && lr() < likeChance
        ? rollBonus(ctx, lr, baseLike, def.id, 'like', rarity)
        : null;
  let likeBase = baseLike;
  let sl2 = sl;
  if ((combo || (likeBonus && likeBonus.kind !== 'sleep')) && baseLike > 0) {
    likeBase = Math.max(1, Math.round(baseLike * b.combo.likeFactor));
    sl2 = scaleTraced(likeBase);
  }
  // Seen-combo: off by default; some friends give good posts a small chance of one.
  const seenChance = def.positive ? sum(ctx.apps, 'seenComboChance') : 0;
  const sr = rngFor(feed.seed, 'seencombo', index);
  const seenCombo = (!spec || !!spec.card) && seenChance > 0 && sr() < seenChance ? rollCombo(sr) : null;

  // 6. Share effect (own rng stream so it doesn't shift anything else)
  const shr = rngFor(feed.seed, 'share', index);
  const share =
    !b.features.share ? null // feature flag: no share bonus (and no Share button)
    : def.id === 'ads' ? null : spec && 'share' in spec ? (spec.share ? bonusOf(ctx, spec.share, baseLike, shr, def.id, 'share') : null) : rollBonus(ctx, shr, baseLike, def.id, 'share', rarity);

  return {
    id: `n${feed.seed}-p${index}`,
    index,
    channelId: channel.id,
    user: followedAs?.user ?? channel.handle,
    avatar: followedAs?.avatar ?? channel.avatar,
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
    gen: { viewReward, likeReward: sl2.value, viewSteps: sv.steps, likeSteps: sl2.steps },
    sleepDelta: def.sleep,
    combo,
    seenCombo,
    boost: 1,
    fromFollowed: followedAs?.id ?? null,
    share,
    ...(likeBonus ? { likeBonus } : {}),
    ...(spec?.card ? { card: spec.card } : {}),
    ...(spec?.seal ? { seal: spec.seal } : {}),
    ...(spec?.filter ? { filter: spec.filter } : {}),
    shared: false,
    seen: false,
    liked: false,
    reported: false,
    saved: false,
  };
}

const SHARE_KINDS = ['dopamine', 'sleep', 'next', 'item', 'pack'] as const;
const LIKE_KINDS = ['sleep', 'next', 'item', 'pack'] as const;
const GOOD = TYPES.filter((t) => t.positive).map((t) => t.id);

/**
 * Rolls a share's bonus or a like's extra. Rare / viral posts weigh the good kinds (next, item, pack) more
 * and sometimes give a second one (`also`).
 */
function rollBonus(ctx: Ctx, rng: Rng, baseLike: number, own: TypeId, forWhat: 'share' | 'like', rarity: Rarity): ShareEffect {
  const b = ctx.b;
  const kinds: readonly BonusKind[] = forWhat === 'share' ? SHARE_KINDS : LIKE_KINDS;
  const boost = rarity === 'common' ? 1 : b.rareBonus.goodMult[rarity];
  const weight = (k: BonusKind) => (forWhat === 'share' ? b.share.weights[k] : b.likeBonus.weights[k as (typeof LIKE_KINDS)[number]]) * (k === 'next' || k === 'item' || k === 'pack' ? boost : 1);
  const one = () => bonusOf(ctx, weightedPick(rng, kinds as BonusKind[], kinds.map(weight)), baseLike, rng, own, forWhat);
  const first = one();
  if (rarity === 'common' || rng() >= b.rareBonus.double[rarity]) return first;
  // the second one is never the same thing again (two "−8% sleepiness" would just be one bigger one)
  for (let i = 0; i < 8; i++) {
    const second = one();
    if (!sameBonus(first, second)) return { ...first, also: second };
  }
  return first;
}

/** Same reward? 🧠 / sleepiness: same kind; next post: same category; item / pack: the same one */
function sameBonus(a: ShareEffect, b: ShareEffect): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'next') return a.next?.type === b.next?.type;
  if (a.kind === 'item') return a.item === b.item;
  if (a.kind === 'pack') return a.pack === b.pack;
  return true;
}

/** A random item that would do something now (same odds as the shop's item offers) */
export function rollItemKey(ctx: Pick<Ctx, 'b' | 'catSeen'>, rng: Rng): string {
  const keys = itemKeysWith(ctx.catSeen, ctx.b.categoryPerk.maxLevel, ctx.b);
  return weightedPick(rng, keys, keys.map((k) => itemWeight(k, ctx.b)));
}

/** "The next [X] post": the post's own category or its pair partner (a bad post: any good category); a Mult or a flat 🧠 */
function rollNext(b: Balance, rng: Rng, own: TypeId): NonNullable<ShareEffect['next']> {
  const type = !GOOD.includes(own) ? pick(rng, GOOD) : rng() < b.next.sameTypeChance ? own : pairPartner(own);
  return rng() < b.next.addChance ? { type, add: pick(rng, b.next.adds) } : { type, mult: pick(rng, b.next.mults) };
}

/** A share's bonus, or a like's extra (`for`), of this kind. */
function bonusOf(ctx: Ctx, kind: BonusKind, baseLike: number, rng: Rng, own: TypeId, forWhat: 'share' | 'like'): ShareEffect {
  const b = ctx.b;
  switch (kind) {
    case 'dopamine': {
      const brains = Math.max(b.share.dopamineMin, Math.round(baseLike * b.share.dopamineMult));
      return { kind, amount: brains, brains };
    }
    case 'sleep':
      return { kind, amount: forWhat === 'share' ? b.share.sleep : b.likeBonus.sleep };
    case 'next':
      // a share's "next" also gives a little 🧠 now; a like's comes with the like's own 🧠
      return { kind, amount: 0, next: rollNext(b, rng, own), ...(forWhat === 'share' ? { brains: Math.max(b.share.nextBrainsMin, Math.round(baseLike * b.share.nextBrainsMult)) } : {}) };
    case 'item':
      return { kind, amount: 0, item: rollItemKey(ctx, rng) };
    case 'pack':
      return { kind, amount: 0, pack: rollGiftPack(b, rng) };
  }
}

/** What a bonus does, as event actions (shares and likes' extras). */
export function bonusActions(e: ShareEffect | null | undefined, emoji = '⚡'): Action[] {
  if (!e) return [];
  return [...oneBonusActions(e, emoji), ...(e.also ? oneBonusActions(e.also, emoji) : [])];
}
function oneBonusActions(e: ShareEffect, emoji: string): Action[] {
  switch (e.kind) {
    case 'dopamine':
      return [{ kind: 'dopamine', amount: e.amount }];
    case 'sleep':
      return [{ kind: 'sleep', amount: -e.amount }];
    case 'next':
      return [
        ...(e.brains ? [{ kind: 'dopamine', amount: e.brains } as Action] : []),
        ...(e.next ? [{ kind: 'combo', type: e.next.type, mult: e.next.mult, add: e.next.add, window: 1, untilHit: true, emoji } as Action] : []),
      ];
    case 'item':
      return e.item ? [{ kind: 'item', key: e.item }] : [];
    case 'pack':
      return e.pack ? [{ kind: 'pack', packId: e.pack }] : [];
    // retired kinds (old saved posts)
    case 'combo':
      return [...(e.brains ? [{ kind: 'dopamine', amount: e.brains } as Action] : [])];
    case 'battery':
      return [{ kind: 'battery', pct: e.amount }];
    case 'likes':
      return [{ kind: 'charges', charge: 'likes', amount: e.amount }];
  }
}

/** Short text of a bonus (token text): "+20 🧠", "−15 😴", "🔋 Power Bank", "📦 Free Item Pack"… (a second one after " + ") */
export function describeBonus(e: ShareEffect): string {
  return e.also ? `${describeOneBonus(e)} + ${describeOneBonus(e.also)}` : describeOneBonus(e);
}
function describeOneBonus(e: ShareEffect): string {
  switch (e.kind) {
    case 'dopamine':
      return `+${e.amount} 🧠`;
    case 'sleep':
      return `−${e.amount}% 😴`;
    case 'next':
      return e.brains ? `+${e.brains} 🧠` : 'Next post bonus';
    case 'item':
      return e.item ? `${itemInfo(e.item).icon} ${itemInfo(e.item).name}` : 'An item';
    case 'pack':
      return `📦 Free ${(e.pack && PACK_NAMES[e.pack]) || 'pack'}`;
    case 'combo':
      return `+${e.brains ?? 0} 🧠`;
    case 'battery':
      return `+${e.amount}% 🔋`;
    case 'likes':
      return `+${e.amount} [icon:heart]`;
  }
}

/** Friends who'd take this post: same category (your mum takes any), not shared with yet tonight. Any-category friends come last. */
export function shareTargets(ctx: Ctx, night: NightState, post: Post | undefined = night.posts[night.index]): string[] {
  // a reported post can't be shared (a save rules out nothing); nothing to share with the feature off
  if (!ctx.b.features.share || !post || !post.share || post.shared || post.reported || sharesLeft(ctx, night) <= 0) return [];
  // your mum (any category) only passes on the share's 🧠, so she can't take a share that has none
  const ok = ctx.shareFriends.filter((id) => takesShareOf(id, post.type) && !night.sharedTo.includes(id) && (!FRIEND_MAP[id].anyCategory || shareBrains(post) > 0));
  return [...ok.filter((id) => !FRIEND_MAP[id].anyCategory), ...ok.filter((id) => FRIEND_MAP[id].anyCategory)];
}

/** Share charges left tonight (1 by default). Each share also needs a friend of the post's category, one per friend per night. */
export function sharesLeft(ctx: Ctx, night: NightState): number {
  return night.shareCharges ?? ctx.b.start.shares ?? 0;
}

export function shareCurrent(ctx: Ctx, night: NightState, friendId?: string): NightState {
  const post = night.posts[night.index];
  if (night.ended || !post || !post.share) return night;
  const targets = shareTargets(ctx, night, post);
  const to = friendId && targets.includes(friendId) ? friendId : targets[0];
  if (!to) return night;
  const posts = night.posts.slice();
  posts[night.index] = { ...post, shared: true };
  const typeShared = { ...(night.typeShared ?? {}), [post.type]: (night.typeShared?.[post.type] ?? 0) + 1 };
  const n: NightState = { ...night, posts, sharedTo: [...night.sharedTo, to], shareCharges: sharesLeft(ctx, night) - 1, typeShared };
  const f = FRIEND_MAP[to];
  // any-category friends (your mum) only pass on the 🧠: no combo / chain, battery, sleep or likes
  const actions = shareActions(ctx, post, f.avatar).filter((a) => !f.anyCategory || a.kind === 'dopamine');
  // the share's own bonus: shown on the post, not in the "Triggered" list (that's for event triggers)
  const shared = applyActions(ctx, n, actions, `${f.avatar} ${f.title}`, { ...OPTS, log: false });
  return fire(ctx, shared, { type: 'share', post: shared.posts[shared.index], friend: to });
}

/** The 🧠 part of a post's share (0 if it gives none). */
const brainsOf = (e: ShareEffect | undefined): number => (!e ? 0 : (e.kind === 'dopamine' ? e.amount : e.kind === 'next' || e.kind === 'combo' ? e.brains ?? 0 : 0) + brainsOf(e.also));
export const shareBrains = (post: Post) => brainsOf(post.share ?? undefined);

/** What a share does, as event actions. */
export function shareActions(_ctx: Ctx, post: Post, emoji = '⚡'): Action[] {
  const up: Action[] = post.shareUp ? [{ kind: 'dopamine', amount: post.shareUp }] : [];
  return [...up, ...bonusActions(post.share, emoji)];
}

const OPTS = { itemName: (k: string) => itemInfo(k).name };

/**
 * Sends an event to apps and friends and applies what they do. If it changed the feed rules,
 * the pre-generated next post is re-rolled; if it drained the battery / sleep, the night ends.
 */
function fire(ctx: Ctx, n: NightState, event: GameEvent): NightState {
  const out = dispatch(ctx, ctx.apps, n, event, OPTS);
  return settle(ctx, n, out);
}
/** After actions ran: re-roll the upcoming post if the feed changed, then check the end. */
function settle(ctx: Ctx, before: NightState, out: NightState): NightState {
  const feedChanged = out.runDelta?.typeBias !== before.runDelta?.typeBias || out.tunedIn !== before.tunedIn || out.buffs.some((bf, k) => bf.weightMult !== undefined && before.buffs[k] !== bf);
  const next = checkEnd(out);
  return feedChanged && !next.ended && next.posts.length > next.index + 1 ? refreshUpcoming(ctx, next) : next;
}

/**
 * A deck item's choices tonight: `balance.deck.choices` random posts of tonight's deck (never ads).
 * Deterministic (the night, the item, how many items you've used): closing the pick and using it again shows the same ones.
 */
export function deckItemChoices(ctx: Ctx, night: NightState, index: number): string[] {
  const key = night.items[index];
  if (!key || !itemDeckChange(key) || !night.deck?.length) return [];
  return deckChoices(night.deck, rngFor(night.seed, 'deckpick', key, night.itemsUsed ?? 0), ctx.b.deck.choices);
}

/**
 * Use the deck item at `index` on the posts you picked (up to `balance.deck.picks`, among its choices; posts it
 * wouldn't change are ignored): they change in tonight's deck (saved with the night) and the item is used up.
 * The post on screen stays as it is; the upcoming one is dealt again from the new deck.
 */
export function useDeckItem(ctx: Ctx, night: NightState, index: number, picked: string[]): NightState {
  const key = night.items[index];
  const ch = key ? itemDeckChange(key) : null;
  if (!key || !ch || night.ended || !night.deck) return night;
  const allowed = deckItemChoices(ctx, night, index);
  const ids = [...new Set(picked)].filter((id) => allowed.includes(id) && night.deck!.some((c) => c.id === id && changes(c, ch))).slice(0, deckPicks(ch, ctx.b));
  if (!ids.length) return night;
  const info = itemInfo(key, ctx.b);
  const what = ch.kind === 'rarity' ? `[post:${ch.rarity}]` : ch.kind === 'seal' ? `[tag:${ch.seal}]` : ch.kind === 'filter' ? `${FILTERS[ch.filter].glyph} ${FILTERS[ch.filter].name}` : `[type:${ch.type}]`;
  const log = [...(night.eventLog ?? []), { source: `${info.icon} ${info.name}`, text: `${ids.length === 1 ? '1 post' : `${ids.length} posts`} of your feed: ${what}`, at: night.seenCount }];
  const n: NightState = {
    ...night,
    deck: applyDeckChange(night.deck, ids, ch, night.seed, ctx.b),
    items: night.items.filter((_, i) => i !== index),
    itemsUsed: (night.itemsUsed ?? 0) + 1,
    eventLog: log.slice(Math.max(0, log.length - ctx.b.events.logSize)),
  };
  const dealt = n.posts.length > n.index + 1 ? refreshUpcoming(ctx, n) : n;
  return fire(ctx, dealt, { type: 'item', key });
}

/** Use the item at `index` in your bag (tonight): runs its actions, then the "item" event. */
/** `got`: what a friend / upgrade grant gave (the night store applies those to the save), logged under Triggered */
export function useItem(ctx: Ctx, night: NightState, index: number, got: string[] = []): NightState {
  const key = night.items[index];
  if (!key || night.ended) return night;
  // a deck item used without the pick (bots, fuzz): the first choices it would change
  const ch = itemDeckChange(key);
  if (ch) {
    const auto = deckItemChoices(ctx, night, index).filter((id) => night.deck?.some((c) => c.id === id && changes(c, ch)));
    return useDeckItem(ctx, night, index, auto);
  }
  const info = itemInfo(key, ctx.b);
  const gotLog = got.map((text) => ({ source: info.name, text, at: night.seenCount }));
  const log = [...(night.eventLog ?? []), ...gotLog];
  const n = { ...night, items: night.items.filter((_, i) => i !== index), itemsUsed: (night.itemsUsed ?? 0) + 1, ...(got.length ? { eventLog: log.slice(Math.max(0, log.length - ctx.b.events.logSize)) } : {}) };
  const made = itemPost(key);
  if (made) {
    const log = [...(n.eventLog ?? []), { source: `${info.icon} ${info.name}`, text: `Made a [type:${made.type}] post`, at: n.seenCount }];
    const shown = makePost(ctx, { ...n, eventLog: log.slice(Math.max(0, log.length - ctx.b.events.logSize)) }, made.type, made.rarity);
    return shown.ended ? shown : fire(ctx, shown, { type: 'item', key });
  }
  const used = applyActions(ctx, n, itemActions(key, ctx.b), `${info.icon} ${info.name}`, OPTS);
  return fire(ctx, settle(ctx, n, used), { type: 'item', key });
}

/**
 * Post maker items: a new post of that category and rarity goes on screen now, like showing a saved
 * post (seen fresh, so active combos can land on it; the post you were on is pushed down). No battery.
 */
export function makePost(ctx: Ctx, night: NightState, type: TypeId, rarity: Rarity): NightState {
  if (night.ended) return night;
  const i = night.index;
  // its own dice: an index no feed post ever uses
  const made = generatePost(ctx, night, 10_000 + (night.eventSeq ?? 0) * 7 + night.seenCount, { type, rarity });
  const fresh: Post = { ...made, id: `${made.id}-made` };
  const posts = [...night.posts.slice(0, i), fresh, ...night.posts.slice(i)].map((q, k) => (q.index === k ? q : { ...q, index: k }));
  return seePost(ctx, { ...night, posts, index: i }, i);
}

/** A promoted app. Installing it (via a real rewarded ad) adds it to your dock. */
function appAdPost(ctx: Ctx, seed: number, index: number, forced?: string): Post | null {
  const rng = rngFor(seed, 'appad', index);
  // apps you don't have, and ones you have that can still level up
  const avail = APPS.filter((a) => !ctx.installedApps.includes(a.id) || appLevel(ctx.appLevels, a.id) < appMaxLevel(a.id));
  if (!avail.length) return null;
  const app = avail.find((a) => a.id === forced) ?? weightedPick(rng, avail, avail.map((a) => ctx.b.apps.rarityWeights[a.rarity]));
  return {
    id: `n${seed}-p${index}`,
    index,
    channelId: 'app-ad',
    user: 'Sponsored · App',
    avatar: '📲',
    type: 'ads',
    kind: 'photo',
    tags: [],
    share: null,
    shared: false,
    caption: `New app: ${app.name}`, // the effect itself is shown (with chips) in the post body
    emoji: app.icon,
    colors: ['#1f1c2c', app.color],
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
    fromFollowed: null,
    appAd: app.id,
    seen: false,
    liked: false,
    reported: false,
    saved: false,
  };
}

/** Rolls one Play / Lose effect (dopamine ones are a share of tonight's target). */
function rollPlayable(rng: Rng, all: PlayableEffect[], target: number, b?: Balance): PlayableRoll {
  // no battery (feature flag): battery rewards / penalties are left out
  const list = b && !b.features.battery && all.some((x) => x.kind !== 'battery') ? all.filter((x) => x.kind !== 'battery') : all;
  const e = pick(rng, list);
  if (e.kind === 'dopamine') return { kind: 'dopamine', amount: -Math.max(1, Math.round(target * e.targetPct)) };
  if (e.kind === 'battery') return { kind: 'battery', amount: e.pct };
  return { kind: e.kind, amount: e.amount };
}

/** The action a Play / Lose roll applies. */
export function playableAction(r: PlayableRoll): Action {
  if (r.kind === 'dopamine') return { kind: 'dopamine', amount: r.amount };
  if (r.kind === 'battery') return { kind: 'battery', pct: r.amount };
  if (r.kind === 'sleep') return { kind: 'sleep', amount: r.amount };
  return { kind: 'charges', charge: 'likes', amount: r.amount };
}

/** Chip text for a Play / Lose roll ("+6% battery", "[-12] …"). */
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
    share: null,
    shared: false,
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
    fromFollowed: null,
    playable: { game: game.id, play: rollPlayable(rng, pb.play, target, ctx.b), lose: rollPlayable(rng, pb.lose, target, ctx.b) },
    seen: false,
    liked: false,
    reported: false,
    saved: false,
  };
}

/** A reward / penalty as a roll (dopamine: a share of tonight's target, keeping its sign: + gives, − takes) */
export function eventRoll(e: PlayableEffect, target: number, b?: Balance): PlayableRoll {
  // no battery (feature flag): a battery reward / penalty becomes the same amount of sleepiness (−15% battery → +15 sleepiness)
  if (b && !b.features.battery && e.kind === 'battery') return { kind: 'sleep', amount: -e.pct };
  if (e.kind === 'dopamine') return { kind: 'dopamine', amount: Math.sign(e.targetPct) * Math.max(1, Math.round(target * Math.abs(e.targetPct))) };
  if (e.kind === 'battery') return { kind: 'battery', amount: e.pct };
  return { kind: e.kind, amount: e.amount };
}

/** A location event's gift when won: a random item, or (rarer) a free pack, or nothing. Deterministic. */
export function locationGift(ctx: Pick<Ctx, 'b' | 'catSeen'>, seed: number, id: string): { item?: string; pack?: string } {
  const t = ctx.b.locationEvents.events[id];
  if (!t) return {};
  const r = rngFor(seed, 'locgift', id);
  const roll = r();
  if (roll < t.gift.item) return { item: rollItemKey(ctx, r) };
  if (roll < t.gift.item + t.gift.pack) return { pack: rollGiftPack(ctx.b, r) };
  return {};
}

/** What winning an event gives, as token text: "[+12], a random item (75%) or a free pack (25%)" */
export function describeEventReward(b: Balance, id: string, target: number): string {
  const t = b.locationEvents.events[id];
  if (!t) return '';
  const parts = t.reward.map((e) => describePlayable(eventRoll(e, target, b)));
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const gift = [t.gift.item > 0 ? `a random item (${pct(t.gift.item)})` : '', t.gift.pack > 0 ? `a free pack (${pct(t.gift.pack)})` : ''].filter(Boolean).join(' or ');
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
    ? [...t.reward.map((e) => playableAction(eventRoll(e, night.target, ctx.b))), ...(gift.item ? [{ kind: 'item', key: gift.item } as Action] : []), ...(gift.pack ? [{ kind: 'pack', packId: gift.pack } as Action] : [])]
    : [playableAction(eventRoll(t.penalty, night.target, ctx.b))];
  return checkEnd(applyActions(ctx, n, actions, LOCATION_EVENT_MAP[ev.id]?.name ?? 'Event', { ...OPTS, log: false }));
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
  const n = applyActions(ctx, { ...night, posts }, actions, `🎮 ${MINIGAME_MAP[pa.game]?.name ?? 'Playable ad'}`, { ...OPTS, log: false });
  return checkEnd(n);
}

// (tag combos are no longer created; old saved posts may still carry one)
export const comboMatches = (match: ComboMatch, post: Pick<Post, 'type' | 'tags'> & Partial<Pick<Post, 'filter'>>) =>
  match.kind === 'type' ? postIs(post, match.id) : post.tags.includes(match.id);

function checkEnd(n: NightState): NightState {
  // always keep the meters in range (a swipe can drain the battery below 0 on the post that also puts you to sleep)
  const clamped = n.battery < 0 || n.sleepiness > 100 ? { ...n, battery: Math.max(0, n.battery), sleepiness: Math.min(100, n.sleepiness) } : n;
  if (clamped.ended) return clamped;
  if (clamped.sleepiness >= 100) return { ...clamped, sleepiness: 100, ended: 'asleep' };
  if (clamped.battery <= 0) return { ...clamped, battery: 0, ended: 'battery' };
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
  const drained = (n: NightState) =>
    // no battery (feature flag): it never drains
    !b.features.battery || i === 0 || i === night.index ? n.battery : Math.round((n.battery - b.battery.perSwipe * product(ctx.apps, 'batteryMult') * (ctx.boss === 'lowpower' ? b.bosses.lowPowerBatteryMult : ctx.boss === 'dimscreen' ? b.bosses.dimBatteryMult : 1)) * 10) / 10;
  if (post.seen) {
    // A post pushed down by a saved one: you scroll past it again (costs battery, no rewards twice).
    // linked effects still count this post (they just can't land on it)
    const counted = night.activeCombos.filter((c) => c.untilHit || c.remaining > 1).map((c) => (c.untilHit ? c : { ...c, remaining: c.remaining - 1 }));
    let again: NightState = checkEnd({ ...night, index: i, battery: drained(night), activeCombos: counted });
    if (!again.ended && !again.posts[i + 1]) again = { ...again, posts: [...again.posts, feedPost(ctx, again, i + 1)] };
    return again;
  }

  let viewReward = post.viewReward;
  let likeReward = post.likeReward;
  // what the post itself gives (shown on it): as generated, plus its category's upgrades below
  let ownView = viewReward;
  let ownLike = likeReward;
  let shareUp = 0;
  const viewSteps: Step[] = [...post.viewSteps];
  const likeSteps: Step[] = [...post.likeSteps];
  const multStep = (v: number, m: number, source: string, steps: Step[]) => {
    if (v <= 0 || m === 1) return v;
    const next = Math.max(ctx.b.rewards.minPositive, Math.round(v * m));
    if (next !== v) steps.push({ source, delta: next - v, mult: Math.round(m * 100) / 100 });
    return next;
  };
  const addStep = (v: number, add: number, source: string, steps: Step[]) => {
    if (!add) return v;
    steps.push({ source, delta: add });
    return v + add;
  };

  // 🧠 = Points × Mult. Editions (Balatro style), on good posts only:
  //   Rare: +Points first · Trending: +Mult (with the other +Mult) before combos' ×Mult · Viral: ×Mult last
  const ed = b.editions;
  const edited = !isSponsored(post) && isInteractive(post);
  // Filters (Balatro's Enhancements), on good posts only (deck.ts → FILTERS, numbers in balance.filters)
  const filt = edited ? post.filter : undefined;
  const fx = b.filters;
  // Streak: the Nth post of the same category in a row (an ad or a Black & White post resets it; a Crossover post
  // carries on any streak; promos / playable ads are skipped over)
  const streak = isSponsored(post)
    ? night.streak
    : post.type === 'ads' || filt === 'bw'
      ? { type: post.type, count: 0 }
      : filt === 'crossover' && night.streak && night.streak.count > 0
        ? { type: night.streak.type, count: night.streak.count + 1 }
        : { type: post.type, count: night.streak && night.streak.count > 0 && postIs({ type: post.type, filter: filt }, night.streak.type) ? night.streak.count + 1 : 1 };
  const streakMult = edited && streak && streak.count > 1 ? Math.min(b.streak.seen.maxMult, (streak.count - 1) * b.streak.seen.perPost) : 0;
  // Like streak: liking this post would make it the Nth like of its category in a row. Only the post on screen
  // can be liked, so this is known now and already goes in its Like value (the night's count moves on the like).
  const likeCount = !edited || filt === 'bw' ? 0 : night.likeStreak && (night.likeStreak.type === post.type || filt === 'crossover') ? night.likeStreak.count + 1 : 1;
  const likeStreakMult = likeCount > 1 ? Math.min(b.streak.like.maxMult, (likeCount - 1) * b.streak.like.perPost) : 0;
  if (edited && post.rarity === 'rare') {
    viewReward = addStep(viewReward, ed.rarePoints, '[icon:sparkle] Rare', viewSteps);
    likeReward = addStep(likeReward, ed.rarePoints, '[icon:sparkle] Rare', likeSteps);
    ownView += ed.rarePoints;
    ownLike += ed.rarePoints;
  }
  // +Points filters: Sharpen, Black & White
  const filterPoints = filt === 'sharpen' ? fx.sharpenPoints : filt === 'bw' ? fx.bwPoints : 0;
  if (filterPoints) {
    const label = `${FILTERS[filt!].glyph} ${FILTERS[filt!].name}`;
    viewReward = addStep(viewReward, filterPoints, label, viewSteps);
    likeReward = addStep(likeReward, filterPoints, label, likeSteps);
    ownView += filterPoints;
    ownLike += filterPoints;
  }
  // Sparkle's luck (rolled once, when it's seen: its own dice)
  const sr = filt === 'sparkle' ? rngFor(night.seed, 'sparkle', post.id) : null;
  const sparkleMult = sr && sr() < fx.sparkleMultChance ? fx.sparkleMult : 0;
  const sparkleClout = sr && sr() < fx.sparkleCloutChance ? fx.sparkleClout : 0;

  // Night buffs (items / skip rewards / events): flat bonus on the base Seen value.
  for (const bf of night.buffs) {
    if (!bf.seenAdd) continue;
    if (bf.type && bf.type === post.type) viewReward = addStep(viewReward, bf.seenAdd, bf.source, viewSteps);
  }

  // Tolerance: repeated types lose punch (positive values only). Off by default (decay 1).
  const seenBefore = night.typeSeen[post.type] ?? 0;
  const tol = isSponsored(post) ? 1 : Math.max(b.tolerance.floor, Math.pow(b.tolerance.decay, seenBefore));
  const tolLabel = `😑 ${TYPE_MAP[post.type].label} seen ${seenBefore}× tonight`;
  viewReward = multStep(viewReward, tol, tolLabel, viewSteps);
  likeReward = multStep(likeReward, tol, tolLabel, likeSteps);

  // Category upgrades (incl. levels earned tonight). A Black & White post has no category: none.
  if (!isSponsored(post) && filt !== 'bw') {
    const label = TYPE_MAP[post.type].label;
    const upSeen = catLevel(ctx, night.runDelta, 'see', post.type) * b.categoryPerk.seenPerLevel;
    const upLike = isInteractive(post) ? catLevel(ctx, night.runDelta, 'like', post.type) * b.categoryPerk.likePerLevel : 0;
    viewReward = addStep(viewReward, upSeen, `[icon:eye] ${label} upgrade`, viewSteps);
    likeReward = addStep(likeReward, upLike, `[icon:heart] ${label} upgrade`, likeSteps);
    ownView += upSeen;
    ownLike += upLike;
    // post upgrades also add to the Share (its 🧠), at the category's post level
    shareUp = isInteractive(post) && post.share ? Math.min(catLevel(ctx, night.runDelta, 'see', post.type), catLevel(ctx, night.runDelta, 'like', post.type)) * b.categoryPerk.sharePerLevel : 0;
  }
  const comboBonus = sum(ctx.apps, 'comboBonus');

  // Combos waiting for this post.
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
      // record the multiplier actually applied (Combo Coach / Combo Kid add +1), so "tap to see why" matches
      hitCombos.push({ match: c.match, mult: c.add ? c.mult : c.mult + comboBonus, add: c.add, window: c.window, ...(c.untilHit ? { untilHit: true } : {}) });
      if (c.add) comboAdd += c.add;
      else boost *= c.mult + comboBonus;
      hits++;
    }
    // ×N = the next N posts: hit or miss, the combo keeps going until its window runs out
    if (!c.untilHit && c.remaining > 1) stillActive.push({ ...c, remaining: c.remaining - 1 });
  }
  viewReward = addStep(viewReward, comboAdd, '🔗 Combo', viewSteps);
  // +Mult pool, before combos' ×Mult: Trending, Saturate, Sparkle's luck, plus the Seen streak on Seen and the Like streak on Like
  const trendMult = edited && post.rarity === 'trending' ? ed.trendingMult : 0;
  const satMult = filt === 'saturate' ? fx.saturateMult : 0;
  const shared = trendMult + satMult + sparkleMult;
  const pool = (streakLabel: string, streakAdd: number) =>
    [
      trendMult ? `[icon:bolt] Trending +${trendMult}` : '',
      satMult ? `${FILTERS.saturate.glyph} Saturate +${satMult}` : '',
      sparkleMult ? `${FILTERS.sparkle.glyph} Sparkle +${sparkleMult}` : '',
      streakAdd ? `${streakLabel} +${streakAdd}` : '',
    ].filter(Boolean).join(' · ') + ' Mult';
  if (shared + streakMult > 0) viewReward = multStep(viewReward, 1 + shared + streakMult, pool(`🔥 Seen streak ×${streak?.count}`, streakMult), viewSteps);
  if (shared + likeStreakMult > 0) likeReward = multStep(likeReward, 1 + shared + likeStreakMult, pool(`❤️ Like streak ×${likeCount}`, likeStreakMult), likeSteps);
  if (boost > 1) {
    viewReward = multStep(viewReward, boost, '🔗 Combo', viewSteps);
    likeReward = multStep(likeReward, boost, '🔗 Combo', likeSteps);
  }
  // ×Mult filters: Flash on itself; Spotlight on the posts just before it (each Spotlight post among the next few)
  if (filt === 'flash') {
    viewReward = multStep(viewReward, fx.flashXMult, `${FILTERS.flash.glyph} Flash`, viewSteps);
    likeReward = multStep(likeReward, fx.flashXMult, `${FILTERS.flash.glyph} Flash`, likeSteps);
  }
  if (edited && night.deck) {
    let spots = 0;
    for (let k = 1; k <= fx.spotlightWindow; k++) if (deckCardAt(night, i + k)?.filter === 'spotlight') spots++;
    if (spots) {
      const m = Math.pow(fx.spotlightXMult, spots);
      viewReward = multStep(viewReward, m, `${FILTERS.spotlight.glyph} Spotlight coming up`, viewSteps);
      likeReward = multStep(likeReward, m, `${FILTERS.spotlight.glyph} Spotlight coming up`, likeSteps);
    }
  }

  // Apps (in dock order), then friends.
  if (!isSponsored(post)) {
    const st: AppState = { seenCount: night.seenCount, likedCount: night.likedCount, activeCombos: stillActive, firstOfType: seenBefore === 0, night, run: ctx.run };
    const tv = applyTraced(ctx.apps, 'seen', viewReward, post, st);
    const tl = applyTraced(ctx.apps, 'like', likeReward, post, st);
    viewReward = tv.value;
    likeReward = tl.value;
    viewSteps.push(...tv.steps);
    likeSteps.push(...tl.steps);
  }

  // Bosses that remember your week.
  if (ctx.boss === 'fatigue') {
    const m = Math.max(ctx.b.bosses.fatigueFloor, 1 - ctx.b.bosses.fatiguePerSeen * ((ctx.weekSeen[post.type] ?? 0) + seenBefore));
    viewReward = multStep(viewReward, m, '🥱 Algorithm Fatigue', viewSteps);
    likeReward = multStep(likeReward, m, '🥱 Algorithm Fatigue', likeSteps);
  }
  if (ctx.boss === 'overexposed') {
    const m = Math.max(ctx.b.bosses.overexposedFloor, 1 - ctx.b.bosses.overexposedPerLike * ((ctx.weekLiked[post.type] ?? 0) + (night.typeLiked[post.type] ?? 0)));
    viewReward = multStep(viewReward, m, '📵 Overexposed', viewSteps);
    likeReward = multStep(likeReward, m, '📵 Overexposed', likeSteps);
  }

  // Boss: Sunday Burnout halves everything you gain, Saturday Slump takes a quarter (rounded down).
  if (ctx.boss === 'burnout' || ctx.boss === 'slump') {
    const m = ctx.boss === 'burnout' ? ctx.b.bosses.burnoutMult : ctx.b.bosses.slumpMult;
    const label = ctx.boss === 'burnout' ? '😵 Sunday Burnout' : '😑 Saturday Slump';
    const half = (v: number, steps: Step[]) => {
      if (v <= 0) return v;
      const next = Math.floor(v * m);
      steps.push({ source: label, delta: next - v, mult: m });
      return next;
    };
    viewReward = half(viewReward, viewSteps);
    likeReward = half(likeReward, likeSteps);
  }

  // Retriggers: a post that "counts twice" adds its final Seen / Like again (after every friend and boss)
  if (!isSponsored(post)) {
    const st: AppState = { seenCount: night.seenCount, likedCount: night.likedCount, activeCombos: stillActive, firstOfType: seenBefore === 0, night, run: ctx.run };
    for (const h of ctx.apps) {
      const rs = h.seenRepeat ? Math.max(0, Math.round(h.seenRepeat(post, st))) : 0;
      const rl = h.likeRepeat ? Math.max(0, Math.round(h.likeRepeat(post, st))) : 0;
      if (rs && viewReward > 0) viewReward = multStep(viewReward, 1 + rs, `${h.label ?? 'Friend'} (counts ${rs + 1}×)`, viewSteps);
      if (rl && likeReward > 0) likeReward = multStep(likeReward, 1 + rl, `${h.label ?? 'Friend'} (counts ${rl + 1}×)`, likeSteps);
    }
    // #relatable (Red seal): its Seen counts twice
    if (post.seal === 'relatable' && viewReward > 0) viewReward = multStep(viewReward, 2, '[tag:relatable] (counts 2×)', viewSteps);
  }

  // Viral: ×Mult, last of all (so it multiplies everything else)
  if (edited && post.rarity === 'viral') {
    viewReward = multStep(viewReward, ed.viralXMult, '[icon:flame] Viral', viewSteps);
    likeReward = multStep(likeReward, ed.viralXMult, '[icon:flame] Viral', likeSteps);
  }
  // what the post itself gives (shown on it): its Points × its own edition's Mult
  const ownM = !edited ? 1 : post.rarity === 'trending' ? 1 + ed.trendingMult : post.rarity === 'viral' ? ed.viralXMult : 1;
  if (ownM !== 1) {
    ownView = ownView > 0 ? Math.round(ownView * ownM) : ownView;
    ownLike = ownLike > 0 ? Math.round(ownLike * ownM) : ownLike;
  }

  // Flash (Balatro's Glass): a chance the post is deleted from your feed (when the night is banked)
  const flashGone = filt === 'flash' && !!post.card && rngFor(night.seed, 'flash', post.id)() < fx.flashDelete;
  const seen: Post = { ...post, seen: true, ...(sparkleMult || sparkleClout ? { sparkled: { ...(sparkleMult ? { mult: true } : {}), ...(sparkleClout ? { clout: sparkleClout } : {}) } } : {}), ...(flashGone ? { flashGone: true } : {}), ...(streak && streak.count > 1 ? { streak: streak.count } : {}), ...(likeCount > 1 ? { likeStreak: likeCount } : {}), viewReward, likeReward, ownView, ownLike, shareUp, boost: comboAdd > 0 && boost === 1 ? 1 : boost, viewSteps, likeSteps, hitCombos };
  const late = night.seenCount >= b.sleep.lateAfterPosts ? b.sleep.lateExtra : 0;
  const sleepGain = isSponsored(post)
    ? 0
    : Math.max(b.sleep.minPerPost, b.sleep.basePerPost + late + post.sleepDelta + sleepFlat(ctx.apps, post) + (ctx.boss === 'lateshift' ? b.bosses.lateShiftSleep : 0)) *
      sleepMultiplier(ctx.upgrades.coffee, b) *
      product(ctx.apps, 'sleepMult');
  // shown on the post ("Sleepiness +5.7%") for categories that change it a lot
  seen.sleepGain = Math.round(sleepGain * 10) / 10;

  // keep anything queued after it (posts pushed down by a saved post)
  const posts = night.posts.slice();
  posts[i] = seen;
  let next: NightState = {
    ...night,
    posts,
    index: i,
    // Battery only drains from scrolling (the first post is already on screen).
    battery: drained(night),
    sleepiness: clamp(night.sleepiness + sleepGain, 0, 100),
    earned: night.earned + viewReward,
    seenCount: night.seenCount + 1,
    comboHits: night.comboHits + hits,
    typeSeen: isSponsored(post) ? night.typeSeen : { ...night.typeSeen, [post.type]: seenBefore + 1 },
    ...(streak ? { streak } : {}),
    ...(sparkleClout ? { filterClout: (night.filterClout ?? 0) + sparkleClout } : {}),
    ...(flashGone && post.card ? { flashDeleted: [...(night.flashDeleted ?? []), post.card] } : {}),
    activeCombos: post.seenCombo ? [...stillActive, { ...post.seenCombo, remaining: post.seenCombo.window, sourceEmoji: post.emoji, key: `${post.id}-seen` }] : stillActive,
    bestPost: trackBest(night, seen, viewReward),
  };
  // Events (before the next post is generated, so feed changes already apply to it).
  if (!isSponsored(post)) {
    const before = next;
    if (hits > 0) next = dispatch(ctx, ctx.apps, next, { type: 'combo', post: seen, hits }, OPTS);
    next = dispatch(ctx, ctx.apps, next, { type: 'seen', post: seen, firstOfType: seenBefore === 0 }, OPTS);
    // an upcoming post that already exists (after a saved post was shown) follows the new feed rules
    next = settle(ctx, before, next);
  }
  next = checkEnd(next);
  if (!next.ended && !next.posts[i + 1]) next = { ...next, posts: [...next.posts, feedPost(ctx, next, i + 1)] };
  return next;
}

/** `ctx` defaults to ctxFromSave(save); pass one to add listeners (tests, fuzz). */
export function startNight(save: SaveData, seed = nightSeed(save.seed, save.day), ctx: Ctx = ctxFromSave(save)): NightState {
  const { b } = ctx;
  const max = batteryMax(save.upgrades.battery, b);
  const forgot = save.day > 1 && rngFor(seed, 'charge')() < b.night.forgotChargeChance;
  const lvl = save.upgrades;
  const base: NightState = {
    seed,
    day: save.day,
    battery: forgot ? Math.round(max * b.night.forgotChargeLevel) : Math.max(1, Math.round((max * Math.min(100, save.batteryPct ?? 100)) / 100)),
    batteryMax: max,
    forgotToCharge: forgot,
    sleepiness: clamp(save.sleepPct ?? 0, 0, b.night.maxCarrySleep),
    likesLeft: b.start.likes + lvl.likes * b.perLevel.likes + sum(ctx.apps, 'extraLikes'),
    reportsLeft: b.start.reports + lvl.reports * b.perLevel.reports + sum(ctx.apps, 'extraReports'),
    followsLeft: Math.max(0, b.start.follows + lvl.follows * b.perLevel.follows - save.followed.length),
    // saves refill every night (1 + upgrades); last night's saved posts may come back (comebacks)
    savesLeft: b.start.saves + lvl.saves * b.perLevel.saves + sum(ctx.apps, 'extraSaves'),
    shareCharges: (b.start.shares ?? 0) + (save.demo?.extraShares ?? 0) + sum(ctx.apps, 'extraShares'),
    earned: 0,
    posts: [],
    index: 0,
    seenCount: 0,
    likedCount: 0,
    reportedCount: 0,
    followedCount: 0,
    savedCount: 0,
    comboHits: 0,
    typeSeen: {},
    // Reports only last for tonight.
    reportWeights: defaultTypeRecord(1),
    followed: [...save.followed],
    saved: [],
    comebacks: b.features.save ? rollComebacks(b, seed, save) : {},
    activeCombos: [],
    bestPost: null,
    ended: null,
    target: nightTarget(save, save.day),
    revivesLeft: b.monetization.revivesPerNight,
    appAdSlots: (() => {
      const r = rngFor(seed, 'appads');
      const { chances, slotMin, slotMax } = b.appAds;
      const slots: number[] = [];
      if (!APPS_ENABLED) return slots; // apps are off: no app promos
      for (const c of chances) {
        if (r() >= c) break;
        const at = randInt(r, slotMin, slotMax);
        if (!slots.includes(at)) slots.push(at);
      }
      return slots;
    })(),
    playableSlots: [],
    elapsed: 0,
    items: [...save.items],
    buffs: [...save.nextNightBuffs],
    boss: ctx.boss,
    typeLiked: {},
    typeShared: {},
    sharedTo: [],
    runDelta: {},
    eventLog: [],
    eventActions: 0,
    eventSeq: 0,
    // tonight's copy of the deck (an empty / missing deck = the old random feed)
    ...(save.deck?.length ? { deck: save.deck.map((c) => ({ ...c })) } : {}),
  };
  // Buffs carried over from a skip reward.
  for (const bf of save.nextNightBuffs) {
    if (bf.likes) base.likesLeft += bf.likes;
    if (bf.reports) base.reportsLeft += bf.reports;
    if (bf.batteryPct) {
      const extra = Math.round((base.batteryMax * bf.batteryPct) / 100);
      base.batteryMax += extra;
      base.battery += extra;
    }
  }
  // Boss nights: something happens where you are (practice: on the very first post)
  const ev = save.practiceEvent ? { id: save.practiceEvent, at: 0 } : save.demo ? null : rollLocationEvent(b, seed, locationOf(save).id, !!ctx.boss);
  if (ev) base.locEvent = ev;
  // Playable ads: their own slots, never on an app promo's
  {
    const r = rngFor(seed, 'playables');
    const { chances, slotMin, slotMax } = b.playables;
    for (const c of chances) {
      if (r() >= c) break;
      const at = randInt(r, slotMin, slotMax);
      if (!base.playableSlots!.includes(at) && !base.appAdSlots.includes(at)) base.playableSlots!.push(at);
    }
  }
  // nightStart can't end the night before it begins: the first post's checks do that
  const started = dispatch(ctx, ctx.apps, base, { type: 'nightStart' }, OPTS);
  const first = { ...started, posts: [feedPost(ctx, started, 0)] };
  return seePost(ctx, first, 0);
}

/** Swipe: move to the next post. Only ever one step forward. */
export function nextPost(ctx: Ctx, night: NightState): NightState {
  if (night.ended) return night;
  // a Reveal item wears off: 1 less upcoming post each scroll
  let n = night.revealBonus ? { ...night, revealBonus: night.revealBonus - 1 } : night;
  n = chaosSeal(ctx, n);
  return seePost(ctx, n, night.index + 1);
}

/** #chaos (Purple seal): scrolling past it without a like may give a random feed item (once per post) */
function chaosSeal(ctx: Ctx, n: NightState): NightState {
  const post = n.posts[n.index];
  if (!post || post.seal !== 'chaos' || post.liked || post.chaosDone) return n;
  const posts = n.posts.slice();
  posts[n.index] = { ...post, chaosDone: true };
  const marked = { ...n, posts };
  if (rngFor(n.seed, 'chaos', post.id)() >= ctx.b.seals.chaosChance) return marked;
  return applyActions(ctx, marked, [{ kind: 'item', key: randomDeckItemKey(rngFor(n.seed, 'chaos-item', post.id), ctx.b) }], '[tag:chaos]', OPTS);
}

/** Re-roll the not-yet-seen next post after the feed rules changed (report / follow). */
function refreshUpcoming(ctx: Ctx, n: NightState): NightState {
  // the first not-yet-seen post after the current one (pushed-down posts stay as they are)
  let j = n.index + 1;
  while (n.posts[j] && n.posts[j].seen) j++;
  const posts = n.posts.slice();
  posts[j] = feedPost(ctx, n, j);
  // later posts already made for a tuned slot (Tune In) follow it too
  for (let k = j + 1; k < posts.length; k++) if (!posts[k].seen && n.tunedIn?.[k]) posts[k] = feedPost(ctx, n, k);
  return { ...n, posts };
}

/**
 * Last night's saved posts: every one comes back tonight on its own random slot of the feed (the demo
 * puts them on a fixed slot). It's a fresh copy: seen again, so Seen effects trigger again. If the night
 * ends before its slot, it's gone.
 */
function rollComebacks(b: Balance, seed: number, save: SaveData): Record<number, Post> {
  const out: Record<number, Post> = {};
  const r = rngFor(seed, 'comebacks');
  const { slotMin, slotMax } = b.comebacks;
  const fixed = save.demo && save.demo.scriptDay === save.day ? save.demo.comebackSlot : undefined;
  for (const p of save.saved ?? []) {
    let at = fixed ?? randInt(r, slotMin, slotMax);
    while (out[at]) at++;
    out[at] = p;
  }
  return out;
}

/**
 * The next `count` posts after the one on screen, as the feed would make them right now. The feed is
 * deterministic (seed + slot + the feed rules), so this is exactly what's coming unless something changes
 * the rules first (a report, a follow, an item, a friend…): then it's simply worked out again.
 * Already-made posts (the next one, posts pushed down) are used as they are.
 */
/**
 * How many upcoming posts are revealed: none by default; the Reveal upgrade and friends add to it for good,
 * Reveal items for a while tonight (`night.revealBonus`, 1 less each scroll). Capped at balance.foresee.max.
 */
export const foreseeCount = (ctx: Pick<Ctx, 'b' | 'upgrades' | 'apps'>, night?: Pick<NightState, 'revealBonus'>): number =>
  Math.max(0, Math.min(ctx.b.foresee.max, ctx.b.start.foresee + (ctx.upgrades.foresee ?? 0) * ctx.b.perLevel.foresee + sum(ctx.apps, 'foresee') + (night?.revealBonus ?? 0)));

export function upcomingPosts(ctx: Ctx, night: NightState, count = foreseeCount(ctx, night)): Post[] {
  const out: Post[] = [];
  for (let j = night.index + 1; out.length < count; j++) out.push(night.posts[j] ?? feedPost(ctx, night, j));
  return out;
}

/**
 * The post for feed slot `j`: a saved post coming back, the demo's script, a random interruption
 * (app promo, playable ad), or the next card of tonight's shuffled deck (deck.ts). Without a deck: a random post.
 */
function feedPost(ctx: Ctx, n: NightState, j: number): Post {
  // Tune In: this slot is that category (the rest of the post is rolled as usual)
  const tuned = n.tunedIn?.[j];
  if (tuned) return generatePost(ctx, n, j, { type: tuned });
  const p = n.comebacks?.[j];
  if (!p) {
    const card = ctx.script?.[j] ? null : deckCardAt(n, j);
    // the card is what the post is (category, edition, seal: its only tag); the rest is rolled when it's shown
    return card ? generatePost(ctx, n, j, { type: card.type, rarity: card.rarity, tags: card.seal ? [card.seal] : [], ...(card.seal ? { seal: card.seal } : {}), ...(card.filter ? { filter: card.filter } : {}), card: card.id }) : generatePost(ctx, n, j);
  }
  return {
    ...p,
    ...(p.gen ?? {}),
    id: `${p.id}-back${n.day}`,
    index: j,
    saved: false,
    liked: false,
    reported: false,
    shared: false,
    seen: false,
    hitCombos: undefined,
    boost: 1,
    comeback: true,
  };
}

function activate(n: NightState, combo: Combo | null, sourceEmoji: string, key: string): ActiveCombo[] {
  if (!combo) return n.activeCombos;
  return [...n.activeCombos, { ...combo, remaining: combo.window, sourceEmoji, key }];
}

const current = (n: NightState) => n.posts[n.index];

/** Like the post on screen (apps / friends can react to it through events). */
export function likeCurrent(night: NightState, ctx: Ctx): NightState {
  const post = current(night);
  if (night.ended || !post || !isInteractive(post) || post.liked || post.reported || night.likesLeft <= 0) return night;
  const posts = night.posts.slice();
  posts[night.index] = { ...post, liked: true };
  const n: NightState = {
    ...night,
    posts,
    likesLeft: night.likesLeft - 1,
    likedCount: night.likedCount + 1,
    typeLiked: { ...night.typeLiked, [post.type]: (night.typeLiked[post.type] ?? 0) + 1 },
    // like streak: one more like of this category in a row (another category starts a new one); a Crossover
    // post carries it on whatever it is; a Black & White post (no category) breaks it
    likeStreak:
      post.filter === 'bw'
        ? undefined
        : post.filter === 'crossover' && night.likeStreak
          ? { type: night.likeStreak.type, count: night.likeStreak.count + 1 }
          : { type: post.type, count: night.likeStreak?.type === post.type ? night.likeStreak.count + 1 : 1 },
    earned: night.earned + post.likeReward,
    activeCombos: activate(night, post.combo, post.emoji, post.id),
    bestPost: trackBest(night, post, post.likeReward + post.viewReward),
  };
  // #motivation (Gold seal): the like also gives clout (paid with the night's clout)
  if (post.seal === 'motivation') {
    n.sealBank = (night.sealBank ?? 0) + ctx.b.seals.motivationBank;
    n.eventLog = [...(night.eventLog ?? []), { source: '[tag:motivation]', text: `+${ctx.b.seals.motivationBank} 👑 clout`, at: night.seenCount }].slice(-ctx.b.events.logSize);
  }
  // the like's extra (sleep, next post, item, pack): shown on the post, so not in the Triggered log
  const extra = post.likeBonus ? applyActions(ctx, n, bonusActions(post.likeBonus, post.emoji), `${post.emoji} Like`, { ...OPTS, log: false }) : n;
  return fire(ctx, extra, { type: 'like', post: posts[night.index], firstOfType: !night.typeLiked[post.type] });
}

export function reportCurrent(ctx: Ctx, night: NightState): NightState {
  const post = current(night);
  // a report rules out everything else on the post (so it can't come after a like, a save or a share)
  if (!ctx.b.features.report || night.ended || !post || !isInteractive(post) || post.liked || post.reported || post.shared || night.reportsLeft <= 0) return night;
  const posts = night.posts.slice();
  posts[night.index] = { ...post, reported: true };
  const { factor, min } = ctx.b.report;
  const reportWeights = { ...night.reportWeights, [post.type]: Math.max(min, night.reportWeights[post.type] * factor) };
  const n = refreshUpcoming(ctx, {
    ...night,
    posts,
    reportWeights,
    reportsLeft: night.reportsLeft - 1,
    reportedCount: night.reportedCount + 1,
  });
  return fire(ctx, n, { type: 'report', post: posts[night.index] });
}

/** Bonus % for going to sleep on purpose at this sleepiness (more the sleepier you are: push your luck). */
export const goSleepBonusPct = (b: Balance, sleepiness: number) => b.night.goSleepBonus.find((t) => sleepiness < t.below)?.pct ?? 0;
/** The bonus a night gets: only when you went to sleep on purpose. */
const nightBonus = (b: Balance, night: NightState) => (night.wentToSleep && night.earned > 0 ? Math.round(night.earned * goSleepBonusPct(b, night.sleepiness)) : 0);

/** You choose to go to sleep: the night ends now (sleep bonus applies, no "stay awake" offer). */
export function goToSleep(night: NightState): NightState {
  if (night.ended) return night;
  return { ...night, ended: 'asleep', wentToSleep: true };
}

export function canFollow(night: NightState): boolean {
  const post = current(night);
  return !!post && !night.ended && night.followsLeft > 0 && !post.fromFollowed && isInteractive(post);
}

/** Unfollow: only from one of that account's own posts. Frees the follow slot. */
export function canUnfollow(night: NightState): boolean {
  const post = current(night);
  return !!post && !night.ended && !!post.fromFollowed && night.followed.some((a) => a.id === post.fromFollowed);
}

export function unfollowCurrent(ctx: Ctx, night: NightState): NightState {
  if (!canUnfollow(night)) return night;
  const id = current(night).fromFollowed;
  const posts = night.posts.map((p) => (p.fromFollowed === id ? { ...p, fromFollowed: null } : p));
  return refreshUpcoming(ctx, { ...night, posts, followed: night.followed.filter((a) => a.id !== id), followsLeft: night.followsLeft + 1 });
}

export function followCurrent(ctx: Ctx, night: NightState): NightState {
  if (!ctx.b.features.follow || !canFollow(night)) return night;
  const post = current(night);
  // Saved exactly as it is: same channel, category and tags for the rest of the run.
  const account: FollowedAccount = { id: post.id, channelId: post.channelId, user: post.user, avatar: post.avatar, type: post.type, tags: [...post.tags] };
  const posts = night.posts.slice();
  posts[night.index] = { ...post, fromFollowed: account.id };
  const n = refreshUpcoming(ctx, {
    ...night,
    posts,
    followed: [...night.followed, account],
    followsLeft: night.followsLeft - 1,
    followedCount: night.followedCount + 1,
  });
  return fire(ctx, n, { type: 'follow', post: posts[night.index] });
}

export function saveCurrent(night: NightState, ctx: Ctx): NightState {
  const post = current(night);
  // a save only needs the post not reported: you can like / share a good post and still save it for tomorrow
  // a save rules out nothing; a post that came back from last night can't be saved again
  if (!ctx.b.features.save || night.ended || !post || !isInteractive(post) || post.reported || post.saved || post.comeback || night.savesLeft <= 0) return night;
  const saved: Post = { ...post, saved: true };
  const posts = night.posts.slice();
  posts[night.index] = saved;
  const n: NightState = {
    ...night,
    posts,
    saved: [...night.saved, saved],
    savesLeft: night.savesLeft - 1,
    savedCount: night.savedCount + 1,
  };
  return fire(ctx, n, { type: 'save', post: saved });
}

/** Tap the bookmark again on the same post: unsave it and get the save back. */
export function unsaveCurrent(night: NightState): NightState {
  const post = current(night);
  if (night.ended || !post || !post.saved) return night;
  const posts = night.posts.slice();
  posts[night.index] = { ...post, saved: false };
  return {
    ...night,
    posts,
    saved: night.saved.filter((p) => p.id !== post.id),
    savesLeft: night.savesLeft + 1,
    savedCount: Math.max(0, night.savedCount - 1),
  };
}

/** Bookmark tap: save the post on screen, or unsave it if it's already saved. */
export function toggleSave(night: NightState, ctx: Ctx): NightState {
  return current(night)?.saved ? unsaveCurrent(night) : saveCurrent(night, ctx);
}

/** What happens once a night has ended: offer "stay awake" (rewarded ad) or go straight to the outro. */
export type EndOutcome = { kind: 'prompt'; reason: NightEnd } | { kind: 'outro'; reason: NightEnd };
export function endOutcome(ctx: Ctx, night: NightState, adReady: boolean): EndOutcome | null {
  if (!night.ended) return null;
  const short = projectedTotal(ctx, night) < night.target;
  if (short && !night.wentToSleep && night.revivesLeft > 0 && adReady) return { kind: 'prompt', reason: night.ended };
  return { kind: 'outro', reason: night.ended };
}

/** Idle drowsiness while the app is open. */
export function tick(ctx: Ctx, night: NightState, seconds: number): NightState {
  if (night.ended) return night;
  const { idlePerSec, timeRampPerMinute } = ctx.b.sleep;
  const rate = idlePerSec + timeRampPerMinute * (night.elapsed / 60);
  const gain = rate * seconds * sleepMultiplier(ctx.upgrades.coffee, ctx.b) * product(ctx.apps, 'sleepMult');
  return checkEnd({ ...night, elapsed: night.elapsed + seconds, sleepiness: clamp(night.sleepiness + gain, 0, 100) });
}

/** 🧠 friends add when the night ends (from the night as it is now), by friend */
export function endBonus(ctx: Ctx, night: NightState): { source: string; amount: number }[] {
  const out: { source: string; amount: number }[] = [];
  for (const h of ctx.apps) {
    const v = h.endBrains ? Math.round(h.endBrains(night, ctx.run)) : 0;
    if (v) out.push({ source: h.label ?? 'Friend', amount: v });
  }
  return out;
}
const endBonusTotal = (ctx: Ctx, night: NightState) => endBonus(ctx, night).reduce((a, e) => a + e.amount, 0);

/** Total the night would score right now (incl. the bonus if you went to sleep on purpose, and friends' night-end 🧠). */
export function projectedTotal(ctx: Ctx, night: NightState): number {
  const bonus = nightBonus(ctx.b, night);
  return night.earned + bonus + endBonusTotal(ctx, night);
}

/** Rewarded ad "stay awake": undo the ending a little. */
export function revive(ctx: Ctx, night: NightState): NightState {
  if (!night.ended || night.revivesLeft <= 0) return night;
  const m = ctx.b.monetization;
  if (night.ended === 'asleep') return { ...night, ended: null, revivesLeft: night.revivesLeft - 1, sleepiness: 100 - m.reviveSleep };
  return { ...night, ended: null, revivesLeft: night.revivesLeft - 1, battery: Math.round((night.batteryMax * m.reviveBatteryPct) / 100) };
}

export function finishNight(ctx: Ctx, ended: NightState): NightResult {
  const night = goldHour(ctx, cozySeal(ctx, ended));
  const reason = night.ended ?? 'asleep';
  const ends = endBonus(ctx, night);
  // friends' night-end 🧠 is part of what you earned tonight (before the go-to-sleep bonus)
  const earned = night.earned + ends.reduce((a, e) => a + e.amount, 0);
  const bonus = nightBonus(ctx.b, night);
  const total = earned + bonus;
  // missed the target: a friend who covers for you (not one who left tonight) keeps the run going
  const saver = total < night.target ? ctx.apps.find((h) => h.survive && !(h.friendId && night.left?.includes(h.friendId)) && total >= night.target * h.survive.minPct) : undefined;
  return {
    ...(ends.length ? { endBonus: ends } : {}),
    ...(night.itemsUsed ? { itemsUsed: night.itemsUsed } : {}),
    ...(night.left?.length ? { left: night.left } : {}),
    ...(saver ? { survivedBy: saver.friendId ?? saver.label ?? 'friend' } : {}),
    day: night.day,
    reason,
    wentToSleep: !!night.wentToSleep,
    sleepiness: night.sleepiness,
    earned,
    bonus,
    total,
    // (the dopamine above tonight's target: no longer the shop's money since clout; kept for the sim / summary)
    banked: Math.max(0, total - night.target),
    postsSeen: night.seenCount,
    liked: night.likedCount,
    likesLeft: night.likesLeft,
    reported: night.reportedCount,
    followed: night.followedCount,
    saved: night.savedCount,
    comboHits: night.comboHits,
    batteryLeft: Math.max(0, Math.round((night.battery / night.batteryMax) * 100)),
    forgotToCharge: night.forgotToCharge,
    bestPost: night.bestPost,
    reportWeights: night.reportWeights,
    followedChannels: night.followed,
    savedPosts: night.saved,
    target: night.target,
    passed: total >= night.target || !!saver,
    items: night.items,
    boss: night.boss,
    typeSeen: night.typeSeen,
    typeLiked: night.typeLiked,
    typeShared: night.typeShared ?? {},
    runDelta: night.runDelta ?? {},
    // Flash posts that broke tonight leave your feed now
    ...(night.deck ? { deck: night.flashDeleted?.length ? night.deck.filter((c) => !night.flashDeleted!.includes(c.id)) : night.deck } : {}),
    ...(night.sealBank ? { sealBank: night.sealBank } : {}),
    ...(night.filterClout ? { filterClout: night.filterClout } : {}),
  };
}

/** Gold Hour (Balatro's Gold card): each Gold Hour post of this pass you didn't reach before the night ended pays clout */
function goldHour(ctx: Ctx, night: NightState): NightState {
  if (!night.deck?.length) return night;
  const dealt = dealtThisPass(night);
  const n = night.deck.filter((c) => c.filter === 'goldhour' && !dealt.has(c.id)).length;
  return n ? { ...night, filterClout: (night.filterClout ?? 0) + n * ctx.b.filters.goldHourClout } : night;
}

/** #cozy (Blue seal): the night ends on it (whatever ended it): its category gets +1 post level (Seen and Like) */
function cozySeal(ctx: Ctx, night: NightState): NightState {
  const post = night.posts[night.index];
  if (!post || post.seal !== 'cozy' || !post.seen) return night;
  return applyActions(ctx, night, [
    { kind: 'categoryLevel', type: post.type, action: 'see', amount: 1 },
    { kind: 'categoryLevel', type: post.type, action: 'like', amount: 1 },
  ], '[tag:cozy]', { ...OPTS, log: false });
}

export function applyResult(save: SaveData, r: NightResult): SaveData {
  const b = runBalance(save);
  const s = save.stats;
  const gained = Math.max(0, r.total);
  const saver = r.survivedBy ? friendHooks(save.friends).find((h) => h.friendId === r.survivedBy)?.survive : undefined;
  const counted = bumpCounter(bumpCounter(save, 'postsSeen', r.postsSeen), 'itemsUsed', r.itemsUsed ?? 0);
  // friends who left tonight, and the one who covered for you, are gone; everyone else has one more night with you
  const after = nightPassed({ ...counted, items: r.items }, [...(r.left ?? []), ...(r.survivedBy ? [r.survivedBy] : [])], rngFor(save.seed, 'morning', save.day));
  return applyResultTo(after, r, b, s, gained, saver);
}

function applyResultTo(save: SaveData, r: NightResult, b: Balance, s: SaveData['stats'], gained: number, saver?: { sleepPct: number }): SaveData {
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
    items: save.items,
    // category / feed levels earned tonight (items, events)
    ...(() => {
      const { catSeen, catLike, typeBias } = applyRunDelta(save, r.runDelta, b);
      return { catSeen, catLike, typeBias };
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
    followed: r.followedChannels,
    // Between nights: phone died → charged to night.deadRecharge but you only recover night.deadSleepRecover sleepiness; Go sleep → charged to sleepRecharge and rested; fell asleep → +recharge and rested.
    batteryPct: r.reason === 'battery' ? b.night.deadRecharge : r.wentToSleep ? Math.max(r.batteryLeft, b.night.sleepRecharge) : Math.min(100, r.batteryLeft + b.night.recharge),
    sleepPct: saver ? Math.round(saver.sleepPct * 100) : r.reason === 'battery' ? Math.max(0, Math.round((r.sleepiness ?? 0) - b.night.deadSleepRecover)) : 0,
    saved: r.savedPosts,
    // deck items used tonight changed it for good
    deck: r.deck ?? save.deck,
    stats: {
      nights: s.nights + 1,
      postsSeen: s.postsSeen + r.postsSeen,
      likes: s.likes + r.liked,
      reports: s.reports + r.reported,
      follows: s.follows + r.followed,
      saves: s.saves + r.saved,
      combos: s.combos + r.comboHits,
      fellAsleep: s.fellAsleep + (r.reason === 'asleep' ? 1 : 0),
      phoneDied: s.phoneDied + (r.reason === 'battery' ? 1 : 0),
      bestNight: Math.max(s.bestNight, r.total),
    },
  };
}

/**
 * Clout a night pays (Balatro's cash-out): nothing if you missed the target; otherwise the night's pay
 * (weekday / Saturday / Sunday boss), + per like left, + interest on the clout you held, + #motivation likes.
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

export function describeMatch(m: ComboMatch): string {
  return m.kind === 'type' ? TYPE_MAP[m.id].label : `#${m.id}`;
}

export function describeCombo(c: Combo): string {
  const what = describeMatch(c.match);
  if (c.window === 1) return `If the next post is ${what}: ×${c.mult}`;
  return `Next ${what} post within ${c.window}: ×${c.mult}`;
}

const addCounts = <K extends string>(a: Partial<Record<K, number>>, b: Partial<Record<K, number>>) => {
  const out: Partial<Record<K, number>> = { ...a };
  (Object.keys(b) as K[]).forEach((k) => (out[k] = (out[k] ?? 0) + (b[k] ?? 0)));
  return out;
};

/** Adds tonight's seen / liked / shared by category to the run's. */
export function addRunCounts(c: RunCounts | undefined, r: Pick<NightResult, 'typeSeen' | 'typeLiked' | 'typeShared'>): RunCounts {
  return {
    seen: addCounts(c?.seen ?? {}, r.typeSeen ?? {}),
    liked: addCounts(c?.liked ?? {}, r.typeLiked ?? {}),
    shared: addCounts(c?.shared ?? {}, r.typeShared ?? {}),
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
