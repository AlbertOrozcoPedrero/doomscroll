/**
 * Favours: friends you ask for something, so many times a night (FriendDef.asks; a new night, all of them again). Asking
 * uses nothing else up: no like, skip or object. Their texts are in friends.ts (favourText).
 *
 * A new one: its word in friends.ts → Favour, its text, its line in the roster, and here what it does and why it
 * can't be done now. `does` gives back the same night if it would change nothing: then it's never asked for, so none is
 * ever wasted (__tests__/favours.test.ts plays random nights to check it).
 */
import { isAny } from './deck';
import { addNext, cardsOf, checkEnd, copiesNext, Ctx, current, friendsNow, giveSeen, savesLeft, scoreIfFull, seePost, setPost, skipCost, skipPost, skipsLeft, undecided, unskip, withCards } from './engine';
import { COIN_BAD, DRIVE, Favour, FriendDef, friendHandle, friendOf, hasRule, Pledge, SNOOZE, TRADE_LIKES, TRADE_SKIPS } from './friends';
import { potAdd, takeOut } from './hands';
import { resolveGives } from './objects';
import { rngFor } from './rng';
import { BossId, NightState, Post } from './types';
import { tr } from '../i18n';

interface FavourDef {
  /** why not now, in the player's words (null: it can). What isn't thought of here falls to "Nothing would change right now" */
  why: (ctx: Ctx, n: NightState) => string | null;
  does: (ctx: Ctx, n: NightState, f: FriendDef) => NightState;
}

const inHit = (n: NightState, id: string) => n.pot?.posts.findIndex((p) => p.id === id) ?? -1;
/** The night with this post out of the hit you're filling (its place stays empty) */
function outOfHit(n: NightState, id: string): NightState {
  const i = inHit(n, id);
  if (i < 0) return n;
  const left = takeOut(n.pot!.posts, n.pot!.gaps, i);
  return { ...n, pot: { posts: left.hand, gaps: left.gaps } };
}
const isBad = (p: Post | undefined) => p?.type === 'ads' && !p.playable;
/** (a night without a deck: its bad posts are all Ads) */
const kindOf = (p: Post) => p.bad ?? 'ad';

const numbered = (posts: Post[]): Post[] => posts.map((p, i) => (p.index === i ? p : { ...p, index: i }));
/** What this friend does to your next hit */
const pledge = (n: NightState, f: FriendDef, p: Pledge): NightState => (n.promised?.[f.id] ? n : { ...n, promised: { ...n.promised, [f.id]: p } });
/** The last post you skipped (none yet: undefined) */
const lastSkipped = (n: NightState) => n.posts.slice(0, n.index).reverse().find((p) => p.skipped);

/** Why your last like can't be taken back */
const unlikeWhy = (n: NightState) => (n.recent?.length ? null : n.likedCount ? tr('Your last hit has scored already') : tr("You haven't [like:Liked] anything yet"));
/** Your last like, taken back: its post out of the hit, its card as it was */
function unlike(n: NightState): NightState {
  const like = n.recent![n.recent!.length - 1];
  const post = n.posts.find((p) => p.id === like.id);
  if (!post) return n;
  let out: NightState = { ...outOfHit(n, like.id), recent: n.recent!.slice(0, -1) };
  // (your ex had taken it: it's not theirs to give back any more)
  if (out.harm?.took?.id === like.id) out = { ...out, harm: undefined };
  out = setPost(out, { ...post, liked: false });
  // its card, as if it had never been liked this time
  out = withCards(out, cardsOf(out)?.map((c) => {
    if (c.id !== post.card) return c;
    const { likes = 1, likedOn: _, ...card } = c;
    return { ...card, ...(likes > 1 ? { likes: likes - 1 } : {}), ...(like.likedOn !== undefined ? { likedOn: like.likedOn } : {}) };
  }));
  return {
    ...out,
    likesLeft: n.likesLeft + 1,
    likedCount: n.likedCount - 1,
    typeLiked: { ...n.typeLiked, [post.type]: Math.max(0, (n.typeLiked[post.type] ?? 0) - 1) },
    // (what a friend paid for it goes back too)
    ...(like.clout ? { lost: (n.lost ?? 0) + like.clout } : {}),
  };
}

/** What these did, they did as the target started */
const DONE_ALREADY: BossId[] = ['earlynight', 'adbreak', 'standards'];

const FAVOURS: Record<Exclude<Favour, 'echo'>, FavourDef> = {
  swap: {
    why: () => null,
    does: (ctx, n) => {
      while (n.posts.length <= n.index + 2) n = addNext(ctx, n);
      const [a, b] = [n.posts[n.index + 1], n.posts[n.index + 2]];
      return { ...n, posts: n.posts.map((p) => (p === a ? { ...b, index: a.index } : p === b ? { ...a, index: b.index } : p)) };
    },
  },

  remove: {
    why: (_ctx, n) => {
      const post = current(n);
      if (!isBad(post)) return tr("This isn't a bad post");
      const harm = n.harm?.by === post.id ? n.harm : undefined;
      if (kindOf(post) === 'ad') return inHit(n, post.id) < 0 ? tr('Its hit has scored already') : null;
      if (kindOf(post) === 'ragebait') return n.noLikes ? null : tr("It isn't doing anything to you");
      return harm?.took || harm?.threw?.length ? null : tr("It isn't doing anything to you");
    },
    does: (ctx, n) => {
      const post = current(n);
      const { harm, ...rest } = n;
      const mine = harm?.by === post.id ? harm : undefined;
      // it goes, and doesn't come back tonight
      let out: NightState = { ...rest, ...(post.card ? { out: [...(n.out ?? []), post.card] } : {}) };
      if (kindOf(post) === 'ad') out = outOfHit(out, post.id);
      if (kindOf(post) === 'ragebait') out = { ...out, noLikes: mine?.lock };
      // (the posts Clickbait threw back go into your saves again, as they are now)
      const back = out.posts.filter((p, i) => i > out.index && mine?.threw?.includes(p.id));
      if (back.length)
        out = {
          ...out,
          posts: out.posts.filter((p) => !back.includes(p)).map((p, i) => (p.index === i ? p : { ...p, index: i })),
          putBack: (out.putBack ?? 0) - back.length,
          saved: [...(out.saved ?? []), ...back.map((p) => ({ ...p, saved: true }))],
        };
      // (the one your ex took is in your hit again: that may fill it)
      if (mine?.took) out = scoreIfFull(ctx, { ...out, pot: potAdd(out.pot, mine.took) });
      out = checkEnd(out, ctx.b.hand.endAtTarget);
      if (out.ended) return out;
      if (out.posts.length <= out.index + 1) out = addNext(ctx, out);
      return seePost(ctx, out, out.index + 1);
    },
  },

  unlike: {
    why: (_ctx, n) => unlikeWhy(n),
    does: (_ctx, n) => unlike(n),
  },

  rush: {
    why: () => null,
    does: (_ctx, n, f) => pledge(n, f, { x: f.x }),
  },

  martyr: {
    why: () => null,
    does: (_ctx, n, f) => ({ ...pledge(n, f, { x: f.x }), gone: [...(n.gone ?? []), f.id] }),
  },

  better: {
    why: () => null,
    does: (_ctx, n, f) => pledge(n, f, { better: true }),
  },

  coin: {
    why: () => null,
    does: (_ctx, n, f) => pledge(n, f, { x: rngFor(n.seed, 'coin', f.id)() < 0.5 ? f.x : COIN_BAD }),
  },

  score: {
    why: (_ctx, n) => (n.pot?.posts.length ? null : tr('Your hit is empty')),
    does: (ctx, n) => checkEnd(scoreIfFull(ctx, n, true), ctx.b.hand.endAtTarget),
  },

  stash: {
    why: (ctx, n) => unlikeWhy(n) ?? (savesLeft(ctx, n) > 0 ? null : tr('No saves left on this target')),
    does: (_ctx, n) => {
      const { id } = n.recent![n.recent!.length - 1];
      const out = unlike(n);
      const post = out.posts.find((p) => p.id === id);
      if (out === n || !post) return n;
      const saved = { ...post, saved: true };
      return { ...setPost(out, saved), saved: [...(out.saved ?? []), saved], savesUsed: (out.savesUsed ?? 0) + 1 };
    },
  },

  likes: {
    why: (ctx, n) => (skipsLeft(ctx, n) >= TRADE_SKIPS ? null : tr`You need ${TRADE_SKIPS} [skip:Skips]`),
    does: (ctx, n) => {
      const cost = skipCost(ctx, { type: 'pets', sleepDelta: 0 } as Post);
      return { ...n, likesLeft: n.likesLeft + TRADE_LIKES, sleepiness: Math.min(100, n.sleepiness + cost * TRADE_SKIPS) };
    },
  },

  // (your bar is in your run, not in the night: objects.ts tradedObject does it)
  trade: {
    why: (ctx) => (ctx.held ? null : tr('You have no objects')),
    does: (_ctx, n) => ({ ...n, trades: (n.trades ?? 0) + 1 }),
  },

  // (what it changes, engine.ts settle works out)
  calm: {
    why: (ctx, n) => {
      if (!n.boss) return tr("There's no boss on this target");
      if (n.calm) return tr('The boss is blocked already');
      if (hasRule(ctx.friends, 'noboss') || (n.boss === 'coldstart' && n.hands?.length)) return tr("The boss isn't doing anything now");
      return DONE_ALREADY.includes(n.boss) ? tr("It's too late to block this boss") : null;
    },
    does: (_ctx, n) => ({ ...n, calm: true }),
  },

  back: {
    why: (_ctx, n) => (lastSkipped(n) ? null : tr("You haven't [skip:Skipped] anything yet")),
    does: (ctx, n) => unskip(ctx, n, lastSkipped(n)!),
  },

  snooze: {
    why: (_ctx, n) => {
      const post = current(n);
      if (isBad(post)) return tr('Not on a bad post');
      if (post.liked) return tr('You [like:Liked] it already');
      if (post.saved) return tr("It's in your saves");
      return undecided(post) ? null : tr('Not on this post');
    },
    does: (ctx, n) => {
      while (n.posts.length <= n.index + SNOOZE) n = addNext(ctx, n);
      const post = current(n);
      const rest = n.posts.filter((_, i) => i !== n.index);
      rest.splice(n.index + SNOOZE, 0, post);
      return seePost(ctx, { ...n, posts: numbered(rest) }, n.index);
    },
  },

  // the posts go behind the one on screen, as the ones you've scrolled past (a bad one does nothing: you never see it)
  drive: {
    why: () => null,
    does: (ctx, n) => {
      while (n.posts.length <= n.index + DRIVE) n = addNext(ctx, n);
      const next = n.posts.slice(n.index + 1, n.index + 1 + DRIVE);
      for (const p of next) if (undecided(p)) n = skipPost(ctx, n, p, true);
      const passed = next.map((p): Post => ({ ...p, seen: true, ...(undecided(p) ? { skipped: true } : {}) }));
      const good = next.filter((p) => !isBad(p)).length;
      const posts = numbered([...n.posts.slice(0, n.index), ...passed, current(n), ...n.posts.slice(n.index + 1 + DRIVE)]);
      n = { ...n, posts, index: n.index + DRIVE, ...(n.noLikes ? { noLikes: Math.max(0, n.noLikes - good) } : {}) };
      return n.posts.length > n.index + 1 ? n : addNext(ctx, n);
    },
  },

  copy: {
    why: (_ctx, n) => (isBad(current(n)) ? tr('Not on a bad post') : current(n).card && n.deck ? null : tr('Not on this post')),
    does: (ctx, n) => copiesNext(ctx, n, current(n), 1, true),
  },

  layer: {
    why: (ctx, n) => {
      const post = current(n);
      if (isBad(post)) return tr('Not on a bad post');
      if (!post.card || post.playable) return tr('Not on this post');
      if (post.liked) return tr('You [like:Liked] it already');
      if (ctx.b.tonight?.noLayers) return tr('The boss would make it do nothing');
      return post.rarity !== 'common' && post.filter && post.seal ? tr('It has a rarity, a filter and a hashtag already') : null;
    },
    does: (ctx, n) => {
      const post = current(n);
      const card = cardsOf(n)?.find((c) => c.id === post.card);
      if (!card) return n;
      const was = n.lent?.[card.id];
      const g = resolveGives({ kind: 'layer', id: 'random' }, card, rngFor(n.seed, 'lent', post.id, was?.gives.length ?? 0));
      const pic = was ? was.pic : card.pic;
      return { ...giveSeen(ctx, n, post, g), lent: { ...n.lent, [card.id]: { gives: [...(was?.gives ?? []), g], ...(pic ? { pic } : {}) } } };
    },
  },

  anycat: {
    why: (ctx, n) => {
      const post = current(n);
      if (isBad(post)) return tr('Not on a bad post');
      if (!post || post.playable) return tr('Not on this post');
      if (post.any || (isAny(post) && !ctx.b.tonight?.noLayers)) return tr('It counts as any category already');
      if (post.old) return tr("You can't [like:Like] this one");
      if (post.liked && inHit(n, post.id) < 0) return tr('Its hit has scored already');
      return null;
    },
    does: (_ctx, n) => {
      const post = current(n);
      const out = setPost(n, { ...post, any: true });
      return {
        ...out,
        ...(post.card ? { anyCat: [...(n.anyCat ?? []), post.card] } : {}),
        // (liked already: in your hit)
        ...(n.pot ? { pot: { ...n.pot, posts: n.pot.posts.map((p) => (p.id === post.id ? { ...p, wild: true } : p)) } } : {}),
      };
    },
  },
};

/** One of your friends, by its id in your bar: does it do favours? */
export const doesFavours = (id: string) => friendOf(id)?.target.kind === 'favour';
/** How many more favours you can ask it for tonight */
export const asksLeft = (n: Pick<NightState, 'asked'>, id: string) => Math.max(0, (friendOf(id)?.asks ?? 0) - (n.asked?.[id] ?? 0));

/** The night once it has done it (the same one: it can't now), or why it can't */
function tryAsk(ctx: Ctx, night: NightState, id: string): NightState | string {
  const f = ctx.friends.find((x) => x.id === id);
  if (f?.target.kind !== 'favour') return tr('Nothing would change right now');
  if (night.ended) return tr('This target is over');
  // (asked, and still to come: what it will do)
  const waits = night.promised?.[id];
  if (waits) return waits.better ? tr('Your next hit counts as one kind better') : tr`×${waits.x} Rush on your next hit`;
  if (!asksLeft(night, id)) return tr('You can ask me again on the next target');
  if (!friendsNow(ctx, night).includes(f)) return tr("The boss won't let me right now");
  // (one does the favour of the friend to its right, as its own)
  const as = f.target.id === 'echo' ? ctx.friends[ctx.friends.indexOf(f) + 1] : f;
  if (as?.target.kind !== 'favour' || as.target.id === 'echo') return tr("The friend to my right doesn't do favors");
  if (!friendsNow(ctx, night).includes(as)) return tr("The boss won't let me right now");
  const { why, does } = FAVOURS[as.target.id];
  const no = why(ctx, night);
  if (no) return no;
  const n = does(ctx, night, as === f ? f : { ...as, id: f.id });
  return n === night ? tr('Nothing would change right now') : n;
}

/** Why you can't ask this friend now (null: you can) */
export function askWhy(ctx: Ctx, night: NightState, id: string): string | null {
  const r = tryAsk(ctx, night, id);
  return typeof r === 'string' ? r : null;
}

/** Ask one of your friends for its favour (the same night: it can't do it now, and it isn't used up) */
export function askFriend(ctx: Ctx, night: NightState, id: string): NightState {
  const n = tryAsk(ctx, night, id);
  if (typeof n === 'string') return night;
  return {
    ...n,
    asked: { ...night.asked, [id]: (night.asked?.[id] ?? 0) + 1 },
    eventLog: [...n.eventLog, { source: friendHandle(friendOf(id)), text: tr('did what you asked'), at: night.seenCount }].slice(-ctx.b.events.logSize),
  };
}
