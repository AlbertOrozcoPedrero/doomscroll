/** The bots' fast copy of the hand rules (sim/table.ts) gives what the real ones give. */
import { deckOrder, FILTER_IDS, SEAL_IDS, startingDeck, SUITS, badOf } from '../deck';
import { newSave } from '../economy';
import { ctxFromSave, likeCurrent, nextPost, putBack, savesLeft, skipsLeft, startNight, toggleSave } from '../engine';
import { FRIENDS } from '../friends';
import { ChainPost, scorePot } from '../hands';
import { mulberry32, pick } from '../rng';
import { DeckCard, NightState, Post, Rarity, SaveData } from '../types';
import { cardOf, DEAD, Item, playOut, Table, thumb, worth } from '../sim/table';

const RARITIES: Rarity[] = ['common', 'common', 'rare', 'trending', 'viral'];
const maybe = <T,>(r: () => number, xs: readonly T[]) => (r() < 0.4 ? pick(r, xs) : undefined);
/** (friends of a category aren't here: a Black & White post counts as another category, which the copy leaves out) */
const LAYER_FRIENDS = FRIENDS.filter((f) => f.target.kind !== 'type').map((f) => f.id);
const layered = (r: () => number, c: DeckCard): DeckCard => ({ ...c, rarity: pick(r, RARITIES), filter: maybe(r, FILTER_IDS), seal: maybe(r, SEAL_IDS) });
const BUZZ = ['rare', 'trending', 'viral'] as const;
/** (the copy of a whole night doesn't count likes and skips as it goes: a post that comes back scores as the first time) */
const COUNTING = ['likes.seen.2', 'firstlike.seen.5', 'liked5.like.x1.5', 'skipped3.like.x1.5', 'rule.skipup.2', 'rule.makeover', 'rule.savedup.1', 'rule.savelayer'];
const saveWith = (seed: number, r: () => number, all = LAYER_FRIENDS): SaveData => {
  const friends = all.filter(() => r() < 0.3).sort(() => r() - 0.5).slice(0, 6);
  // (every other run: its first friends are Hyped, Trending and Viral)
  return { ...newSave(seed), friends, buzz: seed % 2 ? Object.fromEntries(friends.slice(0, 3).map((f, i) => [f, BUZZ[(seed + i) % 3]])) : undefined, handLevels: { none: 1, triple: seed % 3, four: seed % 2 } };
};

test('a hand is worth what the real scoring gives', () => {
  const r = mulberry32(1);
  for (let k = 0; k < 3000; k++) {
    const ctx = ctxFromSave(saveWith(k, r));
    const posts: ChainPost[] = Array.from({ length: 5 }, (_, i) => {
      const c = layered(r, { id: `${i}`, type: pick(r, SUITS), rarity: 'common' });
      return r() < 0.08
        ? { id: `${i}`, type: 'ads', seen: 0, dead: true }
        : { id: `${i}`, type: c.type, seen: 5, rarity: c.rarity === 'common' ? undefined : c.rarity, filter: c.filter, seal: c.seal, ...(r() < 0.3 ? { saved: true } : {}), likes: 1 + Math.floor(r() * 7), scrolls: Math.floor(r() * 5), sparkle: c.filter === 'sparkle' && r() < 0.5, wild: c.filter === 'bw' };
    });
    const facts = { ...ctx.run, skips: Math.floor(r() * 6), bad: Math.floor(r() * 5), last: r() < 0.3, thin: Math.floor(r() * 9), layered: Math.floor(r() * 30), clout: Math.floor(r() * 20), grown: { 'triple.grow.2': 3, 'every.4.like.x2': k % 5, 'melt.seen.40': k % 14 }, used: k % 20, joined: k % 5, levels: k % 9, insaves: k % 6, savesleft: k % 4, made: { triple: k % 6, full: k % 4 }, tonight: k % 2 ? ['triple', 'four'] : [] };
    const real = scorePot(ctx.b, { posts }, 0, () => '', ctx.friends, facts);
    const mine = worth(ctx, posts.map((p) => (p.dead ? DEAD : cardOf(ctx, p, p.sparkle))), facts);
    expect(Math.abs(mine.total - real.total)).toBeLessThanOrEqual(1 + real.total * 0.002);
  }
});

test('a night played by the same rule of thumb goes the same on both', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const r = mulberry32(seed);
    // (no Clickbait or Your ex: where it puts your saves and what she takes are their own dice; no Sparkle: its luck too)
    const deck = startingDeck(seed).filter((c) => badOf(c) !== 'clickbait' && badOf(c) !== 'ex').map((c) => (c.type === 'ads' ? c : { ...layered(r, c), filter: maybe(r, ['bw', 'goldhour'] as const) }));
    const save = { ...saveWith(seed, r, LAYER_FRIENDS.filter((f) => !COUNTING.includes(f))), deck };
    const base = ctxFromSave(save);
    const ctx = { ...base, b: { ...base.b, hand: { ...base.b.hand, endAtTarget: false } } };
    const style = { cats: 1 + (seed % 2) };
    let n: NightState = startNight(save, seed, ctx);
    const feed: Item[] = [0, 1, 2].flatMap((l) => deckOrder(deck, seed, l).map((i) => badOf(deck[i]) ?? cardOf(ctx, { ...deck[i], seen: 5 })));
    const t: Table = { feed, at: 0, hand: [], saved: [], saves: ctx.b.start.saves, skipped: 0, skips: skipsLeft(ctx, n), rage: 0, likes: n.likesLeft, score: 0, clout: 0, objects: 0, bad: 0, grown: {} };
    playOut(ctx, t, style, r);
    const card = (p: Post) => cardOf(ctx, { ...p, seen: p.viewReward, saved: undefined });
    for (let g = 0; g < 400 && !n.ended; g++) {
      const on = n.posts[n.index];
      if (on.type === 'ads' || on.liked) {
        n = nextPost(ctx, n);
        continue;
      }
      const m = thumb(
        { ...t, feed: [card(on)], at: 0, hand: (n.pot?.posts ?? []).map((p) => (p.dead ? DEAD : cardOf(ctx, p))), saved: (n.saved ?? []).map(card), saves: savesLeft(ctx, n), skips: skipsLeft(ctx, n), rage: n.noLikes ?? 0 },
        style,
      );
      if (m.kind === 'back') n = likeCurrent(putBack(ctx, n, m.i), ctx);
      else if (m.kind === 'like') n = likeCurrent(n, ctx);
      else if (m.kind === 'save') n = toggleSave(ctx, n);
      if (!n.ended) n = nextPost(ctx, n);
    }
    expect(Math.abs(n.earned - t.score)).toBeLessThanOrEqual(4 + n.earned * 0.003);
    expect(n.hands!.map((h) => h.id)).toEqual(t.done);
  }
});
