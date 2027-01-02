/**
 * Bots for the simulation lab: one per play style, for hands (hands.ts). A bot is two choices:
 *
 *   how it plays a hand   random · casual (categories only, no saves) · saver / chaser (by rule of thumb) · expert
 *                         (plays every choice out on what a player can know: table.ts)
 *   what it builds        anything good (each purchase by what it's worth), or a theme: a category, a filter, a rarity
 *                         or a hashtag, its friends and its objects
 *
 * Shopping: a purchase is worth the dopamine (and clout) it adds to a usual night, over a set of made-up feeds (never
 * tomorrow's real one), times the nights left. A friend or object of a layer is also judged with a few more posts of
 * that layer than you have now: what it will be worth if you go on building it.
 */
import { BadKind, badOf, SUITS } from '../deck';
import { BASE } from '../balance';
import { skipsLeft, applyObjectWhy, canLike, Ctx, ctxFromSave, isInteractive, likeCurrent, nextPost, nightTarget, putBack, savesLeft, skipCost, toggleSave, undecided, upcomingPosts } from '../engine';
import { asksLeft, askWhy } from '../favours';
import { Favour, FRIEND_MAP, FriendDef, friendIn, FRIENDS, withBuzz, friendSellValue, FriendTarget, isLayerFriend, nightClout, friendOf, follows } from '../friends';
import { HAND_IDS, HandId, handOf } from '../hands';
import { newSetCost, sellFriendAt } from '../friendShop';
import { giveCard, isPostGives, OBJECT_MAP, ObjectDef, ObjectGives, OBJECTS, postHas, objectOdds } from '../objects';
import { copyCard, friendsWorth, mostMade, packUse, runUseWhy } from '../objectUse';
import { runBalance } from '../runBalance';
import { applyPack, applyPackWhy, maxPosts, OBJECT_PACK_KINDS, objectPackCost, PACK_SIZES, packPosts, packPool, packSize, picksLeft, rollObjectPack } from '../objectPack';
import { hash, pick, rngFor, weightedPick } from '../rng';
import { bossFor, NIGHTS_PER_ROUND } from '../run';
import { applyChoice, buyVoucher, Choice } from '../shop';
import { DeckCard, NightState, ObjectPackKind, ObjectPackSize, Post, SaveData, TypeId } from '../types';
import { CardPick, Env, levelsOf, Policy, ShopOption } from './core';
import { bestMove, cardOf, DEAD, likesRainbow, meanNight, Move, Table, Thumb, thumb } from './table';

const cur = (n: NightState) => n.posts[n.index];
const isGood = (p: Post | undefined): p is Post => !!p && isInteractive(p) && !p.playable;

// ——— themes ———

/** What a bot builds: a category ('main': the one it has most of), a layer, or nothing in particular */
/** …or a plan: the friends and objects whose id starts with one of these */
export type Theme = FriendTarget | { kind: 'main' } | { kind: 'plan'; ids: string[]; /** leans to it, but takes other good offers too */ mild?: boolean };
const sameTarget = (a: FriendTarget, b: FriendTarget) => a.kind === b.kind && a.id === b.id;
const givesOf = (t: FriendTarget): ObjectGives => t as ObjectGives;

/** The category you're building: most posts in the feed, your friends' and boosts' counting too */
export function mainSuit(s: SaveData): TypeId {
  const v = (t: TypeId) =>
    (s.deck ?? []).filter((c) => c.type === t).length +
    3 * (s.friends ?? []).filter((f) => friendOf(f)?.target.kind === 'type' && friendOf(f).target.id === t).length +
    (s.catSeen[t] ?? 0) +
    (SUITS[s.seed % SUITS.length] === t ? 0.5 : 0);
  return [...SUITS].sort((a, z) => v(z) - v(a))[0];
}
const themeOf = (s: SaveData, t?: Theme): FriendTarget | undefined => (t?.kind === 'main' ? { kind: 'type', id: mainSuit(s) } : t?.kind === 'plan' ? undefined : t);
/** What a plan is made of counts more */
const fond = (t: Theme | undefined, id: string) => (t?.kind !== 'plan' ? 1 : t.ids.some((x) => id.startsWith(x)) ? (t.mild ? 1.5 : 2.5) : t.mild ? 0.9 : 0.7);

/** How many layers a card has, and whether they make each other better */
const layers = (c: DeckCard) => (c.rarity !== 'common' ? 1 : 0) + (c.filter ? 1 : 0) + (c.seal ? 1 : 0);
/** A random layer, for the sums: a Hyped one */
const asLayer = (g: ObjectGives): ObjectGives => (g.kind === 'layer' ? { kind: 'rarity', id: 'rare' } : g);
/** Which posts to give it to first: posts of your category, already good ones, none that would lose a layer */
function bestCards(cards: DeckCard[], g: ObjectGives, suit: TypeId): DeckCard[] {
  if (g.kind === 'delete') {
    const rank: Record<BadKind, number> = { ad: 0, ragebait: 1, ex: 2, clickbait: 3 };
    return cards.filter((c) => badOf(c)).sort((a, z) => rank[badOf(a)!] - rank[badOf(z)!]);
  }
  g = asLayer(g);
  const good = cards.filter((c) => c.type !== 'ads' && !postHas(g, c));
  // (more dopamine, a copy: for the best posts; a ×Rush one's copy most of all)
  if (g.kind === 'bonus' || g.kind === 'copy') return good.sort((a, z) => layers(z) - layers(a) || Number(z.type === suit) - Number(a.type === suit));
  if (g.kind === 'type') return good.sort((a, z) => Number(a.type === g.id) - Number(z.type === g.id) || layers(z) - layers(a));
  const loses = (c: DeckCard) => (g.kind === 'rarity' ? c.rarity !== 'common' : g.kind === 'filter' ? !!c.filter : !!c.seal);
  // Black & White is for posts of the other categories
  const other = g.kind === 'filter' && g.id === 'bw';
  const v = (c: DeckCard) => (loses(c) ? -10 : 0) + ((c.type === suit) !== other ? 1 : 0) + 2 * layers(c);
  return good.filter((c) => !loses(c) || layers(c) === 0).sort((a, z) => v(z) - v(a));
}
const give = (deck: DeckCard[], g: ObjectGives, ids: string[], bonus = 15): DeckCard[] =>
  g.kind === 'layer'
    ? give(deck, asLayer(g), ids)
    : g.kind === 'copy'
    ? deck.filter((c) => ids.includes(c.id)).reduce((d, c) => Array.from({ length: g.id }).reduce((x: DeckCard[]) => [...x, copyCard(x, c)], d), deck)
    : g.kind === 'bonus'
      ? deck.map((c) => (ids.includes(c.id) ? { ...c, bonus: (c.bonus ?? 0) + bonus } : c))
      : g.kind === 'delete' ? deck.filter((c) => !ids.includes(c.id)) : deck.map((c) => (ids.includes(c.id) ? giveCard(g, c, BASE) : c));

// ——— what a save is worth ———

const SAMPLES = 24;
/** How much of a friend's worth is where its layer is going, not what it does now */
const LATER = 0.4;
/** The rule of thumb a bot thinks ahead with: `cats` categories a hand, whichever is better for this feed */
const styleFor = (s: SaveData, cats: number, pet: boolean): Thumb => ({ cats, ...(pet ? { pet: SUITS.indexOf(mainSuit(s)) } : {}) });

interface Worth {
  score: number;
  clout: number;
}
const deckKey = (d: DeckCard[]) => d.map((c) => `${c.type[0]}${c.type === 'ads' ? c.id : ''}${c.rarity[0]}${c.filter?.[0] ?? ''}${c.seal?.[0] ?? ''}${c.bonus ?? ''}`).join('');
const saveKey = (s: SaveData) => [HAND_IDS.map((h) => s.handLevels?.[h] ?? 0).join(), JSON.stringify(s.grown ?? {}), s.friends.includes('made.seen.3') || s.upgrades.analytics > 1 ? JSON.stringify(s.made ?? {}) : '', s.friends.some((f) => f.startsWith('used.')) ? s.used : '', s.extraSlots ?? '', s.friends.some((f) => f.startsWith('clout')) ? s.clout : '', s.friends.map((f) => f + (s.buzz?.[f] ?? '')).join(), levelsOf(s), SUITS.map((t) => s.catSeen[t]).join(), Object.values(s.upgrades).join(), deckKey(s.deck ?? [])].join('|');

/** The next boss night, for a bot that gets ready for it (the run options show it) */
const bossAhead = (save: SaveData, env: Env) => (env.memo.get('ready') ? [0, 1, 2].map((k) => save.day + k).find((d) => bossFor(save, d)) : undefined);
/** A usual night of this save; for a bot that gets ready, half of it is how it would do on the boss night coming up */
function usual(save: SaveData, env: Env, cats = 0, samples = SAMPLES): Worth {
  const day = bossAhead(save, env);
  const now = usualNight(save, env, cats, samples);
  if (day === undefined) return now;
  const then = usualNight({ ...save, day }, env, cats, samples, `boss${day}`);
  return { score: (now.score + then.score) / 2, clout: now.clout };
}
/** Posts usually still saved at the end */
const KEEPS = 2;
/** A usual night of this save, as it is on its day: its mean dopamine and clout */
function usualNight(as: SaveData, env: Env, cats = 0, samples = SAMPLES, tag = ''): Worth {
  const off = tag ? ctxFromSave(as).b.tonight?.friendsOff : undefined;
  // (Ghosted: about two of them are off on average, the last ones)
  const save = { ...as, friends: off === undefined ? arrange(as.friends) : as.friends.slice(0, Math.max(0, as.friends.length - off - 1)) };
  const key = `w:${tag}${cats}:${saveKey(save)}`;
  const kept = env.memo.get(key) as unknown as Worth | undefined;
  if (kept) return kept;
  const ctx: Ctx = { ...ctxFromSave(save), hooks: [], boss: null };
  const likes = (ctx.b.start.hands + save.upgrades.likes * ctx.b.perLevel.likes) * ctx.b.hand.size;
  const skips = Math.ceil(100 / skipCost(ctx, { type: 'pets', sleepDelta: 0 } as Post) - 1e-6);
  const seed = hash('usual', save.seed, save.day);
  const play = (c: number) => meanNight(ctx, save.deck ?? [], likes, skips, styleFor(save, c, c === 1), samples, seed);
  let best = play(cats || 2);
  if (!cats && likesRainbow(ctx.friends)) {
    const all = meanNight(ctx, save.deck ?? [], likes, skips, { cats: 3 }, samples, seed);
    if (all.score > best.score) best = all;
  }
  if (!cats) {
    const one = play(1);
    if (one.score > best.score) best = one;
  }
  const w: Worth = { score: best.score, clout: best.clout + best.objects * 2 + nightClout(ctx.friends, ctx.run.grown, KEEPS) };
  env.memo.set(key, w as unknown as number);
  return w;
}

const levelled = (s: SaveData, ids: readonly HandId[], n = 1): SaveData => ({ ...s, handLevels: { ...s.handLevels, ...Object.fromEntries(ids.map((id) => [id, (s.handLevels?.[id] ?? 0) + n])) } });
/** The bar in a good order: + before ×, and a copy to the left of the best one to copy (the last × friend, or the rarest) */
export function arrange(friends: string[]): string[] {
  const isCopy = (id: string) => friendOf(id)?.target.kind === 'rule' && friendOf(id).target.id === 'copy';
  const rank = { common: 0, uncommon: 1, rare: 2, legend: 3 };
  const v = (id: string) => (friendOf(id)?.x ? 10 : 0) + (friendOf(id) ? rank[friendOf(id).rarity] : 0);
  const rest = friends.filter((id) => !isCopy(id)).sort((a, z) => v(a) - v(z));
  const copies = friends.filter(isCopy);
  return copies.length ? [...rest.slice(0, -1), ...copies, ...rest.slice(-1)] : rest;
}
const NO_ENV = { memo: new Map() } as unknown as Env;
/** How much more a usual night gives (a share: 0.1 = +10%) with this added: a friend, or a layer on up to `n` posts */
export function power(save: SaveData, add: { friend: string } | { level: HandId } | { gives: ObjectGives; n: number }, samples = 400): number {
  const after =
    'friend' in add
      ? { ...save, friends: [...save.friends, add.friend], grown: { ...save.grown, ...(FRIEND_MAP[add.friend].grows ? { [add.friend]: 6 } : {}) } }
      : 'level' in add
        ? levelled(save, [add.level])
        : { ...save, deck: give(save.deck ?? [], add.gives, bestCards(save.deck ?? [], add.gives, mainSuit(save)).slice(0, add.n).map((c) => c.id)) };
  NO_ENV.memo.clear();
  const base = usual(save, NO_ENV, 0, samples).score;
  return usual(after, NO_ENV, 0, samples).score / base - 1;
}

/** What a usual night of this save scores: the best of the rules of thumb, over `samples` feeds (no boss, it doesn't stop at the target) */
export function nightScore(save: SaveData, samples = 60): number {
  NO_ENV.memo.clear();
  return usual(save, NO_ENV, 0, samples).score;
}

/** How many nights a permanent change pays for (later ones count a bit less) */
const horizon = (env: Env) => {
  let h = 0;
  for (let k = 0; k < env.nightsLeft - 1; k++) h += Math.pow(0.93, k);
  return Math.max(1, h);
};
/** What one clout is worth in dopamine: a bit under what purchases have been giving; little to one that has more than it spends */
const cloutValue = (env: Env) => 0.5 * (env.memo.get('rate') ?? 30) * Math.min(1, env.nightsLeft / 6) * Math.max(0.1, Math.min(1, 1 - ((env.memo.get('bank') ?? 0) - 12) / 16));

function gain(before: SaveData, after: SaveData, env: Env): number {
  const a = usual(before, env);
  const z = usual(after, env);
  return z.score - a.score + (z.clout - a.clout) * cloutValue(env);
}

/** The save with `n` more posts of this layer (or category): where it's going */
function further(save: SaveData, t: FriendTarget, n: number): SaveData {
  const g = givesOf(t);
  return { ...save, deck: give(save.deck ?? [], g, bestCards(save.deck ?? [], g, mainSuit(save)).slice(0, n).map((c) => c.id)) };
}

/** The save halfway through what's left, as far as its posts' likes and skips go (about 15 and 8 a night, some more than others) */
function counted(save: SaveData, env: Env): SaveData {
  const n = env.nightsLeft / 2 / Math.max(1, (save.deck ?? []).length);
  return { ...save, deck: (save.deck ?? []).map((c, i) => (c.type === 'ads' ? c : { ...c, likes: (c.likes ?? 0) + Math.round(15 * n * (0.5 + (i % 3) / 2)), scrolls: ((c.scrolls ?? 0) + Math.round(8 * n * (0.5 + (i % 3) / 2))) % 5 })) };
}

/** Everything a friend adds a night: now, and further on (its layer built up) */
function friendGain(save: SaveData, f: FriendDef, env: Env, theme: FriendTarget | undefined, out?: number): number {
  const base = { ...save, friends: out === undefined ? save.friends : save.friends.filter((_, i) => i !== out) };
  const withF = withBuzz({ ...base, friends: [...base.friends, f.id] }, f.id, f.buzz);
  const now = gain(save, withF, env);
  // (every 4th hand: what it gives over the four; one that melts: halfway, for the nights it lasts; one that may leave: for the nights it stays)
  if (f.every) return [0, 1, 2, 3].reduce((a, n) => a + gain(save, { ...withF, grown: { ...withF.grown, [f.id]: n } }, env), 0) / 4;
  if (f.melts) return gain(save, { ...withF, grown: { ...withF.grown, [f.id]: 5 } }, env) * Math.min(1, 6 / env.nightsLeft);
  if (f.leaves) return now * Math.min(1, 6 / env.nightsLeft);
  if (f.target.kind === 'night') {
    // (the ones that count what you do: halfway through what's still to come)
    const half = env.nightsLeft / 2;
    if (f.target.id === 'made') return gain(save, { ...withF, made: Object.fromEntries(HAND_IDS.map((h) => [h, (save.made?.[h] ?? 0) + Math.round(half * 0.5)])) }, env);
    if (f.target.id === 'used') return gain(save, { ...withF, used: (save.used ?? 0) + Math.round(half * 0.7) }, env);
    if (f.target.id === 'levels' || f.target.id === 'level') return now + (now / Math.max(1, runBalance(save).start.hands)) * 0.2 * half;
  }
  if (f.target.kind === 'post' && ['likes', 'liked5', 'skipped3'].includes(f.target.id)) return gain(counted(save, env), counted(withF, env), env);
  // (new posts run out)
  if (f.target.id === 'firstlike') return now * Math.min(1, 5 / env.nightsLeft);
  // (a made-up night never asks: about what runs that start with each showed)
  if (f.target.kind === 'favour') return { swap: 0.02, unlike: 0.03, remove: 0.05, anycat: 0.06, rush: 0.12, back: 0.03, snooze: 0.04, drive: 0.03, copy: 0.07, layer: 0.07, score: 0.1, better: 0.08, coin: 0.1, stash: 0.03, likes: 0.06, trade: 0.03, martyr: 0.08, calm: 0.05, echo: 0.08 }[f.target.id] * usual(base, env).score;
  if (f.target.kind === 'rule') {
    const c = cloutValue(env);
    if (f.target.id === 'thirdlike') return 1.5 * f.add! * c;
    // (halfway through: about 10 skips a night, over the whole feed; a post in its 3rd skip most nights)
    const half = env.nightsLeft / 2;
    const good = (base.deck ?? []).filter((x) => x.type !== 'ads');
    if (f.target.id === 'skipup') {
      const more = Math.round((10 * half * f.add!) / Math.max(1, good.length));
      return gain(base, { ...base, deck: (base.deck ?? []).map((x) => (x.type === 'ads' ? x : { ...x, bonus: (x.bonus ?? 0) + more })) }, env);
    }
    // (about 10 skips a night with 2 posts saved: twice what skipup gives, on the posts worth saving)
    if (f.target.id === 'savedup') {
      const top = [...good].sort((a, z) => layers(z) - layers(a)).slice(0, 16).map((x) => x.id);
      const more = Math.round((10 * half * f.add! * KEEPS) / 16);
      return gain(base, { ...base, deck: (base.deck ?? []).map((x) => (top.includes(x.id) ? { ...x, bonus: (x.bonus ?? 0) + more } : x)) }, env);
    }
    if (f.target.id === 'savelayer') return gain(base, further(base, { kind: 'rarity', id: 'rare' }, Math.min(20, Math.round(half * 0.8))), env);
    if (f.target.id === 'backobject') return 2.5 * c;
    if (f.target.id === 'keepsaves') return 0.08 * usual(base, env).score;
    if (f.target.id === 'makeover') return gain(base, further(base, { kind: 'rarity', id: 'rare' }, Math.min(20, Math.round(half))), env);
    if (f.target.id === 'egg') return now + f.add! * c;
    if (f.target.id === 'object') return 2.5 * c;
    if (f.target.id === 'encore') return 4 * c;
    // (a post of another category gone every night: halfway through)
    if (f.target.id === 'clean') {
      const out = [...(base.deck ?? [])].filter((x) => x.type !== 'ads' && x.type !== mainSuit(base)).sort((a, z) => layers(a) - layers(z)).slice(0, Math.max(1, Math.round(env.nightsLeft / 2))).map((x) => x.id);
      return gain(base, { ...base, deck: (base.deck ?? []).filter((x) => !out.includes(x.id)) }, env);
    }
    // (a copy of a good post every night: halfway through)
    if (f.target.id === 'clone') {
      const best = [...(base.deck ?? [])].filter((x) => x.type !== 'ads').sort((a, z) => layers(z) - layers(a))[0];
      return best ? gain(base, { ...base, deck: give(base.deck ?? [], { kind: 'copy', id: Math.max(1, Math.round(env.nightsLeft / 2)) } as unknown as ObjectGives, [best.id]) }, env) : 0;
    }
    if (f.target.id === 'levelup') return now + (gain(base, levelled(base, HAND_IDS), env) / 3) * 0.5 * (env.nightsLeft / 2);
    if (f.target.id === 'growpay') return gain(save, { ...withF, grown: { ...withF.grown, [f.id]: Math.round(env.nightsLeft / NIGHTS_PER_ROUND) } }, env);
  }
  // (one that grows: halfway through what it will have grown to, at about 2 hands a night)
  if (f.grows) return gain(save, { ...withF, grown: { ...withF.grown, [f.id]: env.nightsLeft } }, env);
  // (the ones that count posts with a layer: with the ones it will still get)
  if (f.target.id === 'layered') {
    const more: FriendTarget = { kind: 'filter', id: 'sparkle' };
    const n = Math.min(8, Math.round(env.nightsLeft * 0.6));
    return n ? LATER * gain(further(save, more, n), further(withF, more, n), env) + (1 - LATER) * now : now;
  }
  if (!isLayerFriend(f)) return now;
  const mine = !!theme && sameTarget(theme, f.target);
  // how many it can hope to get: rarer objects, and ones for fewer posts, come slower
  const b = runBalance(save);
  const o = OBJECTS.find((x) => isPostGives(x.gives) && sameTarget(x.gives as FriendTarget, f.target))!;
  const pace = (b.objects.weight[o.tier] / 3) * maxPosts(o, b) * (mine ? 0.35 : 0.12);
  const more = Math.min(10, Math.round(env.nightsLeft * pace));
  if (!more) return now;
  const later = gain(further(save, f.target, more), further(withF, f.target, more), env);
  return LATER * later + (1 - LATER) * now;
}
/** What giving this to these posts adds a night: now, and with its friends in your bar */
function objectGain(save: SaveData, g: ObjectGives, ids: string[], env: Env, theme: FriendTarget | undefined): number {
  const deck = give(save.deck ?? [], g, ids, runBalance(save).objects.bonus);
  const now = gain(save, { ...save, deck }, env);
  if (!isPostGives(g)) return now;
  const mine = !!theme && sameTarget(theme, g as FriendTarget);
  const fr = FRIENDS.filter((f) => sameTarget(f.target, g as FriendTarget)).map((f) => f.id);
  const all = [...new Set([...save.friends, ...fr])];
  if (all.length === save.friends.length || env.nightsLeft < 4) return now;
  const later = gain({ ...save, friends: all }, { ...save, friends: all, deck }, env);
  return mine ? (now + later) / 2 : 0.8 * now + 0.2 * later;
}
/** A theme's own things count more: it buys them first */
const taste = (theme: FriendTarget | undefined, t: FriendTarget | ObjectGives | undefined) => (!theme ? 1 : t && !isPostGives(t as ObjectGives) ? 1 : t && sameTarget(theme, t as FriendTarget) ? 2 : 0.7);

// ——— the morning ———

/** What an object that works on your run or a whole pack is worth, over the rest of the run (`posts`: the pack's) */
function runGain(save: SaveData, o: ObjectDef, env: Env, posts: string[] = [], own = false): number {
  const g = o.gives;
  const b = runBalance(save);
  const H = horizon(env);
  const clout = cloutValue(env);
  if (runUseWhy(save, g, own)) return 0;
  if (g.kind === 'level') {
    if (g.id === 'all') return gain(save, levelled(save, HAND_IDS), env) * H;
    // (at random: what a level gives on average)
    if (g.id === 'most') return gain(save, levelled(save, [mostMade(save)!]), env) * H;
    if (g.id === 'two') return (gain(save, levelled(save, HAND_IDS), env) / 3) * H;
    // (more levels of a kind make chasing it better: a little ahead)
    return Math.max(gain(save, levelled(save, [g.id]), env), gain(save, levelled(save, [g.id], 3), env) / 3) * H;
  }
  if (g.kind === 'run') {
    if (g.id === 'clout') return Math.min(b.objects.doubleMax, save.clout) * clout;
    if (g.id === 'objects') return Math.min(2, b.objects.slots - (save.objects?.length ?? 0) + (own ? 1 : 0)) * 3 * clout;
    if (g.id === 'last') return 3 * clout;
    if (g.id === 'sell') return Math.min(b.objects.sellMax, friendsWorth(save)) * clout;
    // (a slot: a middling friend more, once the bar is full; its skips)
    if (g.id === 'slot') return (save.friends.length >= b.friends.slots - 1 ? 14 : 4) * clout * Math.min(1, env.nightsLeft / 6);
    if (g.id === 'up') return (friendOf(save.friends[save.friends.length - 1]).rarity === 'common' ? 5 : 3) * clout;
    // a friend: about its price (a Rare one takes your clout)
    if (g.id === 'friend') return 5 * clout;
    return (g.id === 'rare' ? 12 - save.clout : 20) * clout;
  }
  if (g.kind !== 'pack') return 0;
  // (its dice are its own: another roll than the real one)
  const r = packUse(save, g, posts, 'guess');
  return gain(save, { ...save, deck: r.deck }, env) * H + r.clout * clout;
}

/** An object bought for the bar: used on the best post you'd see that night */
function looseObjectGain(save: SaveData, o: ObjectDef, env: Env, theme: FriendTarget | undefined): number {
  if (o.gives.kind === 'type' && o.gives.id !== mainSuit(save)) return 0;
  if (o.gives.kind === 'level' || o.gives.kind === 'run') return runGain(save, o, env);
  // (a category object changes 3 posts at night)
  const ids = bestCards(save.deck ?? [], o.gives, mainSuit(save)).slice(0, o.gives.kind === 'type' ? 3 : 1).map((c) => c.id);
  // (the night it's used, the post is there for sure: worth about 2 usual nights)
  return ids.length ? objectGain(save, o.gives, ids, env, theme) * (horizon(env) + 1) * taste(theme, o.gives) : 0;
}

/** An open friend pack: follow the ones worth the most (a full bar: instead of the one that gives the least) */
function followPack(save: SaveData, env: Env, theme?: Theme): { save: SaveData; gain: number } {
  let s = save;
  let sum = 0;
  while (s.objectPack && picksLeft(s) > 0) {
    const full = s.friends.length >= runBalance(s).friends.slots;
    const best = s.objectPack.objects
      .map((key, i) => ({ i, ...(s.objectPack!.used.includes(i) || follows(s, key) ? { v: 0, sell: undefined } : optionValue(s, { id: key, type: 'friend', kind: 'friend', key, cost: 0, full, buzz: s.objectPack!.buzz?.[key] }, env, theme)) }))
      .sort((a, z) => z.v - a.v)[0];
    if (!best || best.v <= 0) break;
    if (best.sell !== undefined) s = sellFriendAt(s, best.sell);
    const next = applyPack(s, best.i, []);
    if (next === s) break;
    sum += best.v;
    s = next;
  }
  return { save: s, gain: sum };
}

/** An open feed pack: add the posts worth the most (none, if they'd only thin out your feed) */
function addPosts(save: SaveData, env: Env): { save: SaveData; gain: number } {
  let s = save;
  let sum = 0;
  while (s.objectPack && picksLeft(s) > 0) {
    const best = s.objectPack.cards!
      .map((c, i) => ({ i, v: applyPackWhy(s, i, []) || s.objectPack!.used.includes(i) ? 0 : gain(s, { ...s, deck: [...(s.deck ?? []), c] }, env) * horizon(env) }))
      .sort((a, z) => z.v - a.v)[0];
    if (!best || best.v <= 0) break;
    s = applyPack(s, best.i, []);
    sum += best.v;
  }
  return { save: s, gain: sum };
}

function usePack(save: SaveData, env: Env, theme?: Theme): { save: SaveData; gain: number } {
  if (save.objectPack?.kind === 'posts') return addPosts(save, env);
  if (save.objectPack?.kind === 'friends') return followPack(save, env, theme);
  let s = save;
  let sum = 0;
  for (let guard = 0; guard < 3 && s.objectPack && picksLeft(s) > 0; guard++) {
    const t = themeOf(s, theme);
    let best: { v: number; i: number; ids: string[] } | null = null;
    s.objectPack.objects.forEach((id, i) => {
      const o = OBJECT_MAP[id];
      if (o.gives.kind === 'type' && o.gives.id !== mainSuit(s)) return;
      if (maxPosts(o, runBalance(s)) === 0) {
        const v = applyPackWhy(s, i, []) ? 0 : runGain(s, o, env, packPosts(s).map((c) => c.id)) * fond(theme, o.id);
        if (!best || v > best.v) best = { v, i, ids: [] };
        return;
      }
      const ids = bestCards(packPosts(s), o.gives, mainSuit(s)).slice(0, maxPosts(o, runBalance(s))).map((c) => c.id);
      if (!ids.length || applyPackWhy(s, i, ids)) return;
      const v = objectGain(s, o.gives, ids, env, t) * taste(t, o.gives) * fond(theme, o.id) * horizon(env);
      if (!best || v > best.v) best = { v, i, ids };
    });
    const b = best as { v: number; i: number; ids: string[] } | null;
    if (!b || b.v <= 0) break;
    sum += b.v;
    s = applyPack(s, b.i, b.ids);
  }
  return { save: s, gain: sum };
}

/** What a pack is worth before opening it: a few made-up ones of its size */
function packGain(save: SaveData, size: ObjectPackSize, kind: ObjectPackKind, env: Env, theme?: Theme): number {
  const b = runBalance(save);
  let sum = 0;
  const N = 3;
  for (let k = 0; k < N; k++) {
    const rng = rngFor('pack', save.seed, save.day, size, k);
    if (kind === 'friends' || kind === 'posts') {
      sum += usePack({ ...save, objectPack: rollObjectPack({ ...save, seed: save.seed + 7919 * (k + 1) }, 'guess', size, kind) }, env, theme).gain;
      continue;
    }
    const pool = packPool(kind, b);
    const objects: string[] = [];
    while (objects.length < packSize(size, b).objects && pool.length) {
      const o = weightedPick(rng, pool, pool.map((p) => objectOdds(p, b)));
      pool.splice(pool.indexOf(o), 1);
      objects.push(o.id);
    }
    const cards = (save.deck ?? []).map((c) => c.id);
    const posts = Array.from({ length: kind === 'hands' ? 0 : Math.min(b.objects.packs.posts, cards.length) }, () => cards.splice(Math.floor(rng() * cards.length), 1)[0]);
    sum += usePack({ ...save, objectPack: { id: 'x', size, kind, objects, posts, used: [], changed: [] } }, env, theme).gain;
  }
  return sum / N;
}

const free = (s: SaveData) => ({ ...s, clout: 1e9 });

/** What this purchase is worth, in dopamine over the rest of the run (and which friend to sell for it) */
function optionValue(save: SaveData, o: ShopOption, env: Env, theme?: Theme, keep: string[] = []): { v: number; sell?: number; cost: number } {
  const t = themeOf(save, theme);
  const H = horizon(env);
  const b = runBalance(save);
  switch (o.type) {
    case 'friend': {
      const f: FriendDef = { ...FRIEND_MAP[o.key], buzz: o.buzz };
      if (!o.full) return { v: friendGain(save, f, env, t) * H * taste(t, f.target) * fond(theme, f.id), cost: o.cost };
      // a full bar: instead of the one that gives the least
      let best = { v: 0, cost: o.cost, sell: undefined as number | undefined };
      const worst = save.friends.map((id, i) => ({ i, keep: gain({ ...save, friends: save.friends.filter((_, k) => k !== i) }, save, env) * (t && sameTarget(t, friendOf(id).target) ? 2 : 1) * fond(theme, id) })).filter((x) => !keep.includes(save.friends[x.i])).sort((a, z) => a.keep - z.keep)[0];
      if (!worst) return best;
      const back = friendSellValue(friendIn(save, save.friends[worst.i])!, b, save.grown);
      if (save.clout + back >= o.cost) best = { v: friendGain(save, f, env, t, worst.i) * H * taste(t, f.target) * fond(theme, f.id), cost: Math.max(1, o.cost - back), sell: worst.i };
      return best;
    }
    case 'object':
      return { v: looseObjectGain(save, OBJECT_MAP[o.key], env, t) * fond(theme, o.key), cost: o.cost };
    case 'objectPack': {
      const [kind, size] = o.key.split('.') as [ObjectPackKind, ObjectPackSize];
      return { v: packGain(save, size, kind, env, theme), cost: o.cost };
    }
    case 'voucher': {
      const v = gain(save, { ...buyVoucher(free(save), o.id), clout: save.clout }, env);
      // (seeing one more post ahead: the bots' quick nights can't tell; a small help)
      // (nor what the friends still to come will be: a guess of what better ones add to a usual night)
      const guess = { foresee: 0.02, vip: 0.06, scout: 0.06, cards: 0.06, promo: 0.08, wifi: 0.03, wallet: 0.03, block: 0.02, ...(save.upgrades.analytics ? {} : { analytics: 0.02 }) }[o.key as string];
      return { v: (guess !== undefined ? guess * usual(save, env).score : v) * H, cost: o.cost };
    }
    default:
      return { v: 0, cost: o.cost };
  }
}

function smartShop(save: SaveData, opts: ShopOption[], env: Env, o: BotOpts): ShopOption | null {
  if (o.ready) env.memo.set('ready', 1);
  // (what it wakes up with: the same all morning)
  if (env.memo.get('bankDay') !== save.day) env.memo.set('bankDay', save.day).set('bank', save.clout);
  const b = runBalance(save);
  // (a safe night: it can afford to keep some)
  const kept = o.bank && save.day < o.bank.until && usual(save, env).score >= (o.bank.safe ?? 1.4) * nightTarget(save, save.day) ? o.bank.keep : 0;
  const now = o.rich ? usual(save, env).score : 0;
  const scored = opts
    .filter((x) => save.clout - x.cost >= kept || x.cost === 0)
    .filter((x) => x.type !== 'newSet' && (o.buys?.(x) ?? true))
    .map((x) => ({ x, ...optionValue(save, x, env, o.theme, o.keep) }))
    .map((s) => {
      // interest: 1 a night for every 5 you hold (a saver minds what a purchase makes it lose)
      const interest = (c: number) => Math.min(b.clout.interestMax, Math.floor(Math.max(0, c) / b.clout.interestPer));
      const lost = o.saver ? (interest(save.clout) - interest(save.clout - s.cost)) * Math.min(3, env.nightsLeft - 1) : 0;
      const spent = o.rich && save.friends.some((f) => f.startsWith('clout')) ? (now - usual({ ...save, clout: Math.max(0, save.clout - s.cost) }, env).score) * horizon(env) : 0;
      return { ...s, r: (s.v - spent) / Math.max(1, s.cost + lost) };
    });
  const rate = env.memo.get('rate');
  const worthIt = Math.max(0.1, o.saver ? 0.35 * (rate ?? 0) : 0.1 * (rate ?? 0));
  const best = scored.filter((s) => s.v > 0 && s.r > worthIt).sort((a, z) => z.r - a.r)[0];
  if (best) {
    if (best.x.cost > 0) env.memo.set('rate', rate === undefined ? best.r : 0.8 * rate + 0.2 * best.r);
    return { ...best.x, ...(best.sell !== undefined ? { sell: best.sell } : {}) };
  }
  // nothing worth it: look at a new set, with money for something in it
  const sets = save.shop?.friendSets ?? 0;
  if (o.buys && !opts.some((x) => x.type === 'newSet' && o.buys!(x))) return null;
  if (opts.some((x) => x.type === 'newSet') && sets < (o.sets && save.day >= o.sets.from ? o.sets.most : o.theme ? 3 : 2) && (newSetCost(save) === 0 || save.clout - newSetCost(save) >= Math.max(kept, o.saver ? 12 : 6))) return opts.find((x) => x.type === 'newSet')!;
  return null;
}

/**
 * How people shop: by what the card says, not by sums. A friend for posts you have many of, a hand friend, something
 * Rare: that sounds good. Never sells, never looks at a new set; keeps nothing back.
 */
function readerShop(save: SaveData, opts: ShopOption[], env: Env): ShopOption | null {
  const have = (t: FriendTarget) => (save.deck ?? []).filter((c) => postHas(t as ObjectGives, c)).length;
  const rarity = { common: 0, uncommon: 0.5, rare: 1.2, legend: 3 };
  const v = (x: ShopOption): number => {
    if (x.full || x.type === 'newSet') return 0;
    if (x.type === 'friend') {
      const f = FRIEND_MAP[x.key];
      return (f.target.kind === 'type' ? 2 : isLayerFriend(f) ? Math.min(3, 0.6 * have(f.target)) : 2) + rarity[f.rarity];
    }
    // (a bar with no room: friends are no use)
    if (x.type === 'objectPack') return x.key.startsWith('friends.') && save.friends.length >= runBalance(save).friends.slots ? 0 : 1.8;
    if (x.type === 'object') return OBJECT_MAP[x.key].gives.kind === 'type' ? 0.6 : 1.4 + rarity[OBJECT_MAP[x.key].tier] / 2;
    return 0;
  };
  const best = opts.map((x) => ({ x, v: v(x) + 0.6 * env.rng() })).sort((a, z) => z.v - a.v)[0];
  return best && best.v >= 1.5 ? best.x : null;
}
/** …and use a pack: the one that sounds best, on the posts that have the most already */
function readerPack(save: SaveData, env: Env): SaveData {
  let s = save;
  for (let guard = 0; guard < 3 && s.objectPack && picksLeft(s) > 0; guard++) {
    if (s.objectPack.kind === 'friends') {
      // (the rarest one it can take)
      const f = s.objectPack.objects.map((id, i) => ({ i, v: applyPackWhy(s, i, []) ? -1 : ({ common: 0, uncommon: 0.5, rare: 1.2, legend: 3 }[FRIEND_MAP[id].rarity] + (s.objectPack!.buzz?.[id] ? 0.8 : 0) + env.rng() * 0.6) })).sort((a, z) => z.v - a.v)[0];
      if (!f || f.v < 0) break;
      s = applyPack(s, f.i, []);
      continue;
    }
    if (s.objectPack.kind === 'posts') {
      // (the most dopamine and layers, of the category they have the most of)
      const c = s.objectPack.cards!.map((x, i) => ({ i, v: applyPackWhy(s, i, []) ? -1 : (x.bonus ?? 0) / 15 + layers(x) + (x.type === mainSuit(s) ? 1 : 0) + env.rng() })).sort((a, z) => z.v - a.v)[0];
      if (!c || c.v < 0) return s;
      s = applyPack(s, c.i, []);
      continue;
    }
    const can = s.objectPack.objects.flatMap((id, i) => {
      const o = OBJECT_MAP[id];
      const ids = maxPosts(o, runBalance(s)) ? bestCards(packPosts(s), o.gives, mainSuit(s)).slice(0, maxPosts(o, runBalance(s))).map((c) => c.id) : [];
      return (maxPosts(o, runBalance(s)) && !ids.length) || applyPackWhy(s, i, ids) ? [] : [{ i, ids, v: (o.gives.kind === 'type' ? 0 : 1) + (o.tier === 'rare' ? 1 : o.tier === 'uncommon' ? 0.5 : 0) + env.rng() }];
    });
    const b = can.sort((a, z) => z.v - a.v)[0];
    if (!b) break;
    s = applyPack(s, b.i, b.ids);
  }
  return s;
}

/** What each thing in the shop is worth for its price on this save (dopamine over the rest of the run, per clout) */
export function valueFor(save: SaveData, nightsLeft: number): Record<string, number> {
  const env = { memo: new Map(), nightsLeft, off: new Set(), rng: rngFor('value', save.seed, save.day) } as unknown as Env;
  const b = runBalance(save);
  // (as if there were one place free in your bars, and clout as any other day)
  const s: SaveData = { ...save, clout: 8, friends: save.friends.slice(0, b.friends.slots - 1), objects: [] };
  env.memo.set('rate', 0.12 * usual(s, env).score);
  const per = usual(s, env).score * horizon(env);
  const v = (type: ShopOption['type'], key: string, cost: number) => (100 * optionValue(s, { id: key, type, kind: type, key, cost }, env).v) / cost / per;
  const out: Record<string, number> = {};
  for (const f of FRIENDS) if (!follows(s, f.id)) out[f.id] = v('friend', f.id, b.friends.price[f.rarity]);
  for (const o of OBJECTS) if (!o.only) out[o.id] = v('object', o.id, b.objects.price[o.tier]);
  for (const k of OBJECT_PACK_KINDS) for (const z of PACK_SIZES) out[`pack ${k} ${z}`] = v('objectPack', `${k}.${z}`, objectPackCost(s, z, k));
  return out;
}

// ——— the night ———

/** What the bot knows of the post on screen and its hand, for the rule of thumb */
function look(ctx: Ctx, n: NightState, blind: boolean): Table {
  const card = (p: Post) => cardOf(ctx, { type: p.type, rarity: p.rarity, filter: p.filter, seal: p.seal, seen: p.viewReward }, !!p.sparkled?.mult);
  const skips = Math.max(0, Math.ceil((100 - n.sleepiness) / Math.max(0.01, skipCost(ctx, { type: 'pets', sleepDelta: 0 } as Post)) - 1e-6));
  return {
    feed: [card(cur(n))], at: 0,
    hand: (n.pot?.posts ?? []).map((p) => (p.dead ? DEAD : cardOf(ctx, p, p.sparkle))),
    gaps: n.pot?.gaps,
    saved: blind ? [] : (n.saved ?? []).map(card),
    saves: blind ? 0 : savesLeft(ctx, n), skips, skipped: n.skipped ?? 0, rage: n.noLikes ?? 0,
    likes: n.likesLeft, score: 0, clout: 0, objects: 0, bad: 0, grown: {},
  };
}

/** `slips`: how often it doesn't think a post through, and goes by the rule of thumb */
type Skill = { kind: 'expert'; tries: number; slips?: number } | { kind: 'thumb'; cats: number; saves: boolean; blind?: boolean };

function playPost(ctx: Ctx, night: NightState, env: Env, save: SaveData, o: BotOpts): NightState {
  let n = night;
  // (Old News: it can't be liked)
  if (cur(n).old) return n;
  const pet = o.theme?.kind === 'main' || o.theme?.kind === 'type' ? SUITS.indexOf(mainSuit(save)) : undefined;
  for (let guard = 0; guard < 6 && !n.ended && isGood(cur(n)) && undecided(cur(n)) && n.likesLeft > 0; guard++) {
    const skill = o.skill;
    const m: Move =
      skill.kind === 'expert' && skill.slips && env.rng() < skill.slips
        ? thumb(look(ctx, n, false), { cats: 2, blind: true })
        : skill.kind === 'expert'
        ? bestMove(ctx, n, env.rng, skill.tries, pet, ctx.b.objects.slots - (save.objects?.length ?? 0))
        : thumb(look(ctx, n, !skill.saves), { cats: skill.cats, blind: skill.blind, ...(pet !== undefined ? { pet } : {}) });
    if (m.kind === 'like') return likeCurrent(n, ctx);
    if (m.kind === 'save') return toggleSave(ctx, n);
    if (m.kind !== 'back') return n;
    n = likeCurrent(putBack(ctx, n, m.i), ctx);
    // on to the post it had pushed down
    if (!n.ended) n = nextPost(ctx, n);
  }
  return n;
}

/** A friend to ask for its favour now */
function nightAsk(ctx: Ctx, n: NightState): string | null {
  const p = cur(n);
  const pot = n.pot?.posts ?? [];
  const size = ctx.b.hand.size;
  const shape = handOf(pot);
  const good = canLike(n);
  const fits = good && (!pot.length || shape.types.includes(p.type));
  const wants = (id: Favour): boolean => {
    switch (id) {
      case 'martyr':
        return n.likesLeft <= size && shape.id !== 'none' && pot.length >= size - 1;
      case 'coin':
        return !pot.length;
      case 'better':
        return pot.length >= size - 1 && shape.id !== 'none' && shape.id !== 'five';
      // (a good one is made, and the next post doesn't fit it)
      case 'score':
        return !fits && n.likesLeft > 0 && (shape.id === 'four' || (shape.id === 'triple' && skipsLeft(ctx, n) <= 3));
      case 'stash':
        return pot.length >= 3 && shape.matched[pot.findIndex((x) => x.id === n.recent![n.recent!.length - 1].id)] === false;
      case 'likes':
        return n.likesLeft <= 3;
      case 'calm':
        return pot.length >= 2;
      case 'snooze':
        return good && !fits;
      case 'drive':
        return upcomingPosts(ctx, n, 3).every((x) => x.type === 'ads' || (pot.length > 0 && !shape.types.includes(x.type)));
      case 'back': {
        const last = n.posts.slice(0, n.index).reverse().find((x) => x.skipped)!;
        return pot.length >= 2 && !fits && shape.types.includes(last.type);
      }
      case 'copy':
      case 'layer':
        return fits && (id === 'layer' || pot.length >= 2);
      case 'trade':
        return true;
      case 'echo':
        return false;
      case 'remove':
        return true;
      // (a good hit about to score)
      case 'rush':
        return pot.length >= size - 1 && (shape.id === 'four' || n.likesLeft <= size);
      // (the post that would spoil a hit of one category)
      case 'anycat':
        return canLike(n) && pot.length >= 2 && !pot.some((x) => x.type === p.type) && new Set(shape.types).size === 1;
      // (the one that spoils it)
      case 'unlike':
        return pot.length >= 3 && shape.matched[pot.findIndex((x) => x.id === n.recent![n.recent!.length - 1].id)] === false;
      // (one that fits, before the bad post that would take the last place, or one out)
      case 'swap': {
        const [a, b] = upcomingPosts(ctx, n, 2);
        return pot.length === size - 1 && (a.bad === 'ad' || a.bad === 'ex') && !b.bad && shape.types.includes(b.type);
      }
    }
  };
  // (one that does the favour of the friend to its right wants it when that one would)
  const does = (f: FriendDef, i: number): Favour | null => {
    const as = f.target.id === 'echo' ? ctx.friends[i + 1] : f;
    return as?.target.kind === 'favour' && as.target.id !== 'echo' ? as.target.id : null;
  };
  return ctx.friends.find((f, i) => f.target.kind === 'favour' && asksLeft(n, f.id) > 0 && !askWhy(ctx, n, f.id) && wants(does(f, i)!))?.id ?? null;
}

/** The layers a perfect post is made of */
const isPart = (g: ObjectGives) => (g.kind === 'rarity' && g.id === 'viral') || (g.kind === 'filter' && g.id === 'goldhour') || (g.kind === 'seal' && g.id === 'relatable');
const partsOf = (c: Pick<DeckCard, 'rarity' | 'filter' | 'seal'>) => Number(c.rarity === 'viral') + Number(c.filter === 'goldhour') + Number(c.seal === 'relatable');
/** An object for the post on screen, if it will go into the hand (or is a bad one to delete) */
function nightObject(ctx: Ctx, n: NightState, save: SaveData, stack = false): number | null {
  const p = cur(n);
  const objs = save.objects ?? [];
  if (!p || !objs.length) return null;
  const hand = look(ctx, n, true).hand;
  const inHand = new Set(hand.filter((c) => c.t >= 0 && !c.wild).map((c) => SUITS[c.t]));
  const good = isGood(p) && canLike(n);
  const fits = good && (p.filter === 'bw' || !inHand.size || inHand.has(p.type));
  const main = mainSuit(save);
  for (let i = 0; i < objs.length; i++) {
    const o = OBJECT_MAP[objs[i]];
    if (!o || applyObjectWhy(ctx, n, o.id)) continue;
    const g = o.gives;
    // it waits for the post it is building up: the one with the most of the ×Rush layers
    if (stack && good && (isPart(g) || g.kind === 'copy')) {
      const mine = partsOf(p);
      const rest = (save.deck ?? []).filter((c) => c.type !== 'ads' && (g.kind === 'copy' || !postHas(g, c)));
      const most = Math.max(0, ...rest.map(partsOf));
      if (g.kind === 'copy' ? mine >= 2 && mine >= most : !postHas(g, p) && mine >= most && (mine > 0 || p.type === main)) return i;
      continue;
    }
    if (g.kind === 'level' || g.kind === 'run') {
      if (!runUseWhy(save, g, true) && !(g.kind === 'run' && g.id === 'clout' && save.clout < 6 && n.day < 20)) return i;
    } else if (g.kind === 'delete') {
      if (p.bad === 'ad' || p.bad === 'ragebait' || (p.bad && objs.length >= ctx.b.objects.slots)) return i;
    } else if (!good) continue;
    else if (g.kind === 'layer') {
      if (fits) return i;
    }
    else if (g.kind === 'bonus' || g.kind === 'copy') {
      const k = (p.rarity !== 'common' ? 1 : 0) + (p.filter ? 1 : 0) + (p.seal ? 1 : 0);
      const best = Math.max(0, ...(save.deck ?? []).map(layers));
      if ((fits || g.kind === 'copy') && (k >= Math.min(best, g.kind === 'copy' ? 2 : 1) || objs.length >= ctx.b.objects.slots)) return i;
    }
    else if (g.kind === 'type') {
      if (g.id === main || (!fits && inHand.has(g.id))) return i;
    } else if (g.kind === 'filter' && g.id === 'bw') {
      if (!fits && !p.filter) return i;
    } else if (isPostGives(g) && fits && !(g.kind === 'rarity' ? p.rarity !== 'common' : g.kind === 'filter' ? p.filter : p.seal)) {
      // a ×Rush goes late in the hand; the rest anywhere
      const x = (g.kind === 'rarity' && g.id === 'viral') || (g.kind === 'filter' && g.id === 'goldhour');
      if (!x || hand.length >= 2) return i;
    }
  }
  return null;
}

// ——— building a bot ———

interface BotOpts {
  about: string;
  skill: Skill;
  theme?: Theme;
  /** minds its interest */
  saver?: boolean;
  /** buys nothing it has to think about: anything it can afford, at random */
  shops?: 'random' | 'reader';
  /** once a usual night scores 1.4 × the target it keeps this much clout, until this day; after that it spends all of it */
  bank?: { keep: number; until: number; /** how safe a night must be to keep it (default 1.4 × the target) */ safe?: number };
  /** how many new sets it looks at in a morning at most (default 2, with a plan 3), and from which day */
  sets?: { most: number; from: number };
  /** clout is part of its score (clout.seen.3): it counts what spending it costs */
  rich?: boolean;
  /** gets ready for the bosses: it shops with them in mind, and puts its bar in order for them */
  ready?: boolean;
  /** builds up one perfect post at a time: its ×Rush layers and copies wait for it */
  stack?: boolean;
  /** friends it never sells */
  keep?: string[];
  /** the things it ever buys (default: anything) */
  buys?: (x: ShopOption) => boolean;
}

const randomShop = (opts: ShopOption[], env: Env, p: number) => {
  const can = opts.filter((x) => !x.full);
  return can.length && env.rng() < p ? pick(env.rng, can) : null;
};
const randomCards = (choices: Choice[], picks: number, env: Env) => {
  const left = choices.slice();
  const out: CardPick[] = [];
  while (out.length < picks && left.length) out.push({ key: left.splice(Math.floor(env.rng() * left.length), 1)[0].key });
  return out;
};
const randomPack = (save: SaveData, env: Env): SaveData => {
  const op = save.objectPack!;
  const i = Math.floor(env.rng() * op.objects.length);
  if (op.kind === 'friends' || op.kind === 'posts') return applyPack(save, i, []);
  if (maxPosts(OBJECT_MAP[op.objects[i]], runBalance(save)) === 0) return applyPack(save, i, []);
  const p = pick(env.rng, packPosts(save));
  return p ? applyPack(save, i, [p.id]) : save;
};

export function makeBot(id: string, label: string, o: BotOpts): Policy {
  return {
    id,
    label,
    about: o.about,
    onPost: (ctx, n, env, save) => (env.off.has('likes') ? n : playPost(ctx, n, env, save, o)),
    ask: (ctx, n) => nightAsk(ctx, n),
    useObject: (ctx, n, _env, save) => nightObject(ctx, n, save, o.stack),
    pickCards: (save, choices, picks, env) =>
      o.shops === 'random' ? randomCards(choices, picks, env) : [...choices].map((c) => ({ key: c.key, v: gain(save, applyChoice(save, c), env) })).sort((a, z) => z.v - a.v).slice(0, picks),
    arrange: o.shops
      ? undefined
      : (friends, save) => {
          // (Ghosted takes the last ones first: the ones it would miss least go there)
          if (!o.ready || !save || ctxFromSave(save).b.tonight?.friendsOff === undefined) return arrange(friends);
          const without = (f: string) => nightScore({ ...save, day: 1, friends: friends.filter((x) => x !== f) }, SAMPLES);
          const miss = new Map(friends.map((f) => [f, -without(f)]));
          return [...friends].sort((a, z) => miss.get(z)! - miss.get(a)!);
        },
    shop: (save, opts, env) => (o.shops === 'random' ? randomShop(opts, env, 0.7) : o.shops === 'reader' ? readerShop(save, opts, env) : smartShop(save, opts, env, o)),
    objectPack: (save, env) => (o.shops === 'random' ? randomPack(save, env) : o.shops === 'reader' ? readerPack(save, env) : usePack(save, env, o.theme).save),
  };
}

/** What every bot but Random does (the dashboard lists it once, above the bots) */
export const SMART_RULES = [
  'Shop: a purchase is worth the dopamine (and clout) it adds to a usual night, over 24 made-up feeds, times the nights left. It buys the most worth per clout while anything is worth it, then looks at up to 2 new sets. With a full bar it sells the friend that gives the least.',
  "It never knows tomorrow's real feed, or a pack's contents.",
  "Friends and objects of a layer are also judged with more posts of that layer than it has: what they'll be worth if it goes on.",
  'Objects at night: a layer on a post that fits its hand, a category object on a post of another category, Delete on an Ad or Rage bait.',
];

const EXPERT: Skill = { kind: 'expert', tries: 16 };

export const randomBot: Policy = {
  id: 'random',
  label: 'Random',
  about: 'Likes each post with a 50% chance, saves 10%, puts a save back on 10% of posts. Uses an object on 15% of posts. In the shop, 70% chance each step to buy a random thing it can afford.',
  onPost(ctx, n, env) {
    if (env.off.has('likes')) return n;
    if (n.saved?.length && env.rng() < 0.1) n = putBack(ctx, n, 0);
    const roll = env.rng();
    if (roll < 0.5) n = likeCurrent(n, ctx);
    else if (roll < 0.6) n = toggleSave(ctx, n);
    return n;
  },
  ask: (ctx, _n, env) => {
    if (env.rng() >= 0.15) return null;
    const asked = ctx.friends.filter((f) => f.target.kind === 'favour');
    return asked[Math.floor(env.rng() * asked.length)]?.id ?? null;
  },
  useObject: (_ctx, _n, env, save) => (env.rng() < 0.15 ? Math.floor(env.rng() * (save.objects?.length ?? 0)) : null),
  pickCards: (_save, choices, picks, env) => randomCards(choices, picks, env),
  shop: (_s, opts, env) => randomShop(opts, env, 0.7),
  objectPack: randomPack,
};

/** Playing skill, all with the same good shopping (but Random and Casual) */
export const carefulBot = makeBot('careful', 'Careful', {
  about: 'A casual player: hands of two categories, no saves, looks only at categories. Shops sensibly.',
  skill: { kind: 'thumb', cats: 2, saves: false, blind: true },
});
export const casualBot = makeBot('casual', 'Careful, shops at random', {
  about: 'Hands of two categories, no saves; buys random things.',
  skill: { kind: 'thumb', cats: 2, saves: false, blind: true },
  shops: 'random',
});
export const pairsBot = makeBot('pairs', 'Two categories + saves', { about: 'Hands of two categories by rule of thumb, with the saves.', skill: { kind: 'thumb', cats: 2, saves: true } });
export const pusherBot = makeBot('pusher', 'One-category chaser', { about: 'Hands of one category, whichever comes first; saves the others.', skill: { kind: 'thumb', cats: 1, saves: true } });
export const plannerBot = makeBot('planner', 'Planner', {
  about: 'The expert: on each post plays every choice out 16 times on what a player can know, and takes the one that reaches the target most often. Buys whatever is worth most.',
  skill: EXPERT,
});
export const saverBot = makeBot('saver', 'Expert, saves clout', { about: 'The expert, but it minds its interest: buys only good deals and keeps clout in the bank.', skill: EXPERT, saver: true });


/** People: they read cards instead of doing sums, and slip now and then */
export const PEOPLE_BOTS: Policy[] = [
  makeBot('p.liker', 'Likes everything', { about: 'Likes every post that comes; shops by what the cards say.', skill: { kind: 'thumb', cats: 4, saves: false, blind: true }, shops: 'reader' }),
  makeBot('p.new', 'New player', { about: 'Hands of up to three categories, no saves; shops by what the cards say.', skill: { kind: 'thumb', cats: 3, saves: false, blind: true }, shops: 'reader' }),
  makeBot('p.casual', 'Casual player', { about: 'Hands of two categories, with the saves; shops by what the cards say.', skill: { kind: 'thumb', cats: 2, saves: true, blind: true }, shops: 'reader' }),
  makeBot('p.regular', 'Regular player', { about: 'Thinks most posts through (a third by habit); shops by what the cards say.', skill: { kind: 'expert', tries: 4, slips: 0.33 }, shops: 'reader' }),
  makeBot('p.sharp', 'Good player', { about: 'Thinks nearly every post through and buys what is worth most.', skill: { kind: 'expert', tries: 8, slips: 0.1 } }),
];
/** Shopping habits, all played by the good player */
const habit = (id: string, label: string, buys?: BotOpts['buys'], more: Partial<BotOpts> = {}) => makeBot(`h.${id}`, label, { about: `The good player, but: ${label}.`, skill: { kind: 'expert', tries: 8, slips: 0.1 }, ...(buys ? { buys } : {}), ...more });
export const HABIT_BOTS: Policy[] = [
  habit('nothing', 'buys nothing', () => false),
  habit('friends', 'only friends', (x) => x.type === 'friend' || x.type === 'newSet'),
  habit('objects', 'only objects and packs', (x) => x.type === 'object' || x.type === 'objectPack'),
  habit('nopacks', 'never a pack', (x) => x.type !== 'objectPack'),
  habit('nolevels', 'never an Algorithm pack', (x) => !x.key.startsWith('hands.')),
  habit('nodark', 'never a Dark web pack', (x) => !x.key.startsWith('dark.')),
  habit('levels', 'only friends and Algorithm packs', (x) => x.type === 'friend' || x.key.startsWith('hands.')),
  habit('loyal', 'never sells a friend', (x) => !x.full),
  habit('saver', 'keeps its clout for the interest', undefined, { saver: true }),
];
/** Plans around the friends that look at the hand and the night */
const plan = (id: string, label: string, ids: string[], more: Partial<BotOpts> = {}) => makeBot(`g.${id}`, label, { about: `The good player going for ${label}: its things count 2.5×, everything else 0.7×.`, skill: { kind: 'expert', tries: 8, slips: 0.1 }, theme: { kind: 'plan', ids }, ...more });
const LAYERS = ['layered.', 'rarity.', 'hyped.', 'trending.', 'viral.', 'bw.', 'sparkle.', 'goldhour.', 'doodles.', 'glitch.', 'instant.', 'relatable.', 'motivation.', 'duet.', 'make.hyped', 'make.trending', 'make.viral', 'make.bw', 'make.sparkle', 'make.goldhour', 'make.doodles', 'make.glitch', 'make.instant', 'make.relatable', 'make.motivation', 'make.duet', 'swap.'];
export const PLAN_BOTS: Policy[] = [
  plan('pairs', 'Double-Doubles and Triple-Doubles', ['doubledouble.', 'tripledouble.', 'level.doubledouble', 'level.tripledouble']),
  plan('many', 'Triples to Pentas', ['triple.', 'quad.', 'penta.', 'level.triple', 'level.quad', 'level.penta', 'make.pets', 'make.food', 'make.fitness', 'make.travel']),
  plan('rainbow', '3 or more categories', ['rainbow.', 'level.doubledouble', 'level.triple']),
  plan('thin', 'a small feed', ['thin.', 'make.delete', 'purge.', 'swap.']),
  plan('saves', 'saved posts', ['saved.', 'saves.', 'rule.saves', 'rule.saved', 'rule.savelayer', 'rule.back', 'rule.keepsaves', 'glow.', 'copy.']),
  plan('bank', 'clout', ['clout.', 'rule.pay', 'rule.badpay', 'double.', 'make.motivation', 'motivation.'], { saver: true }),
  plan('noskips', 'no skips left', ['noskips.', 'last.', 'rule.likes']),
  plan('skips', 'many skips', ['skips.', 'rule.skips']),
  plan('bad', 'bad posts', ['bad.', 'rule.badpay']),
  plan('layers', 'a feed full of layers', LAYERS),
  plan('mixed', 'layers, but not only', LAYERS, { theme: { kind: 'plan', ids: LAYERS, mild: true } }),
  plan('grow', 'growing friends', ['triple.grow', 'doubledouble.grow', 'rule.copy']),
];

/** Players who know the game and try to break it: they hoard clout, or hunt for the parts of one combo. All the expert */
const breaker = (id: string, label: string, about: string, more: Partial<BotOpts>, ids?: string[]) => makeBot(`x.${id}`, label, { about, skill: EXPERT, ...(ids ? { theme: { kind: 'plan', ids } as Theme } : {}), ...more });
const EARN = ['rule.pay', 'rule.tripledoublepay', 'rule.badpay', 'rule.growpay', 'rule.object', 'make.motivation', 'double.clout', 'cash.friends'];
/** (the lab's combos: the planner, and it never sells what a combo is made of) */
const keepBot = breaker('keep', 'Planner that keeps its combo', 'The planner, never selling the friends of a combo it was given.', { stack: true, keep: FRIENDS.filter((f) => f.x || f.xStep || f.grows || f.target.kind === 'night' || ['copy', 'saves', 'pay', 'fullpay', 'again', 'object', 'encore', 'clone'].includes(f.target.id)).map((f) => f.id) });
export const BREAK_BOTS: Policy[] = [
  breaker('sets', 'Refreshes a lot', 'The planner, but with clout to spare it refreshes the shop up to 6 times a morning.', { sets: { most: 6, from: 1 } }),
  breaker('interest', 'Holds 25 for the interest', 'Keeps 25 clout (the most that pays interest) while its nights are safe, until night 15. Then it spends it all.', { bank: { keep: 25, until: 15 }, sets: { most: 8, from: 12 } }),
  breaker('hoard', 'Hoards 60, spends from night 12', 'Buys friends that pay first, keeps up to 60 clout while its nights are safe, then from night 12 refreshes up to 12 times a morning.', { bank: { keep: 60, until: 12 }, sets: { most: 12, from: 12 } }, EARN),
  breaker('safe25', 'Holds 25 when very safe', 'Keeps 25 clout only on nights it would win twice over, until night 15.', { bank: { keep: 25, until: 15, safe: 2 }, sets: { most: 8, from: 12 } }),
  breaker('safe40', 'Holds 40 when very safe', 'Keeps 40 clout only on nights it would win twice over, until night 11.', { bank: { keep: 40, until: 11, safe: 2 }, sets: { most: 12, from: 11 } }),
  breaker('safe60', 'Holds 60 when very safe', 'Keeps 60 clout only on nights it would win twice over, until night 14.', { bank: { keep: 60, until: 14, safe: 2.2 }, sets: { most: 12, from: 14 } }),
  breaker('rich', 'Clout as a weapon', 'Looks for clout.seen.3, clout5.like.2 and friends that pay, then lets the clout pile up: it scores.', { bank: { keep: 25, until: 22 }, rich: true, sets: { most: 5, from: 3 }, keep: ['clout.seen.3', 'clout5.like.2'] }, ['clout.seen', 'clout5.like', 'rule.copy', ...EARN]),
  breaker('gods', 'A few perfect posts', 'Puts Viral, Gold Hour and #relatable on the same posts, copies them, and throws out the rest.', { stack: true, sets: { most: 5, from: 5 } }, ['make.viral', 'make.goldhour', 'make.doodles', 'make.glitch', 'make.instant', 'make.relatable', 'copy.', 'viral.', 'goldhour.', 'doodles.', 'glitch.', 'instant.', 'relatable.', 'make.delete', 'purge.']),
  breaker('stack', 'Planner that stacks', 'The planner, but its Viral, Gold Hour, #relatable and copies wait for the same post.', { stack: true, sets: { most: 5, from: 5 } }),
  breaker('ready', 'Planner that reads the bosses', 'The planner, but it shops with the next boss in mind and orders its friends for it.', { ready: true, sets: { most: 5, from: 1 } }),
  breaker('fulls', 'Triple-Doubles and growing friends', 'tripledouble.grow.like.1, triple.grow.2 and everything that likes a Triple-Double, copied.', { sets: { most: 5, from: 1 }, keep: ['tripledouble.grow.like.1', 'triple.grow.2'] }, ['tripledouble.', 'triple.grow', 'rule.copy', 'made.', 'level.tripledouble', 'rule.tripledoublepay']),
  breaker('fifth', 'The 5th post', 'Goes for fifth.like.x2, rule.again and copies: one post that does it all.', { stack: true, sets: { most: 5, from: 1 }, keep: ['fifth.like.x2', 'rule.again'] }, ['fifth.like', 'rule.again', 'rule.copy', 'make.viral', 'make.relatable', 'make.goldhour']),
  breaker('times', 'Every ×Rush there is', 'Goes for the friends that multiply Rush, and copies them.', { sets: { most: 5, from: 5 } }, ['rule.copy', 'every.4', 'repeat.like', 'last.like', 'noskips.', 'quad.like', 'penta.like', 'layered.like', 'uncommon.like', 'saved.like', 'rarity.like', 'used.like', 'level.like', 'fifth.like', 'rule.again', 'find.']),
];

/** What to build, all played by the expert */
const themed = (id: string, label: string, theme: Theme) => makeBot(`b.${id}`, label, { about: `The expert building ${label}: its friends and objects count double in the shop, everything else 0.7×.`, skill: EXPERT, theme });
export const THEME_BOTS: Policy[] = [
  themed('category', 'one category', { kind: 'main' }),
  themed('bw', 'Black & White', { kind: 'filter', id: 'bw' }),
  themed('goldhour', 'Gold Hour', { kind: 'filter', id: 'goldhour' }),
  themed('sparkle', 'Sparkle', { kind: 'filter', id: 'sparkle' }),
  themed('doodles', 'Doodles', { kind: 'filter', id: 'doodles' }),
  themed('glitch', 'Glitch', { kind: 'filter', id: 'glitch' }),
  themed('instant', 'Instant', { kind: 'filter', id: 'instant' }),
  themed('hyped', 'Hyped', { kind: 'rarity', id: 'rare' }),
  themed('trending', 'Trending', { kind: 'rarity', id: 'trending' }),
  themed('viral', 'Viral', { kind: 'rarity', id: 'viral' }),
  themed('relatable', '#relatable', { kind: 'seal', id: 'relatable' }),
  themed('motivation', '#motivation', { kind: 'seal', id: 'motivation' }),
  themed('duet', '#duet', { kind: 'seal', id: 'duet' }),
];
/** How to play */
export const SKILL_BOTS: Policy[] = [randomBot, casualBot, carefulBot, pairsBot, pusherBot, plannerBot, saverBot];

export const BOTS: Policy[] = [...SKILL_BOTS, ...THEME_BOTS];
export const BOT_MAP = Object.fromEntries([...BOTS, ...PEOPLE_BOTS, ...HABIT_BOTS, ...PLAN_BOTS, ...BREAK_BOTS, keepBot].map((b) => [b.id, b])) as Record<string, Policy>;
