/**
 * A random hand to watch its scoring (the main menu's "Random hand"): only to see how it looks. Its cards get a
 * random category, picture, rarity, filter, hashtag and like; a bar of friends (up to the bar's slots, most of them
 * fitting some card) fires on the cards they fit, left to right. Its numbers are made up (about the game's sizes),
 * nothing is saved and it pays nothing.
 */
import { BASE, getBalance } from './balance';
import { SUITS } from './deck';
import { FriendDef, FRIENDS, friendMatches, FriendHit } from './friends';
import { ChainPost, handOf, HandScore, Run, scoreHand } from './hands';
import { ART_IDS } from './artIds.generated';
import { FilterId, Rarity, SealId, TypeId } from './types';

type Rng = () => number;
const int = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T,>(r: Rng, xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
const chance = (r: Rng, p: number) => r() < p;

/** (Black & White has no category: it would break the hand, so it's left out) */
const FILTERS: FilterId[] = ['goldhour', 'sparkle'];
const SEALS: SealId[] = ['relatable', 'motivation', 'duet'];
const RARITIES: Rarity[] = ['common', 'rare', 'trending', 'viral'];

type Face = { id: string; type: TypeId; rarity: Rarity; filter?: FilterId; seal?: SealId; liked: boolean };
const face = (r: Rng, id: string, type: TypeId): Face => ({ id, type, rarity: pick(r, RARITIES), filter: chance(r, 0.5) ? pick(r, FILTERS) : undefined, seal: chance(r, 0.5) ? pick(r, SEALS) : undefined, liked: chance(r, 0.5) });
const fits = (f: FriendDef, c: Face) => friendMatches(f.target, { type: c.type, rarity: c.rarity, filter: c.filter, seal: c.seal }, { edited: true, category: c.type });

function card(r: Rng, c: Face, bar: FriendDef[]): { post: ChainPost; pic?: string } {
  const { id, type, rarity, filter, seal, liked } = c;
  let seen = int(r, 3, 8);
  let like = int(r, 4, 10);
  // its layers, in the scoring's order: rarity, filter, hashtag (each: what it adds to Seen and Like)
  const rarityAdd = (v: number) => (rarity === 'rare' ? 8 : rarity === 'trending' ? v * 2 : rarity === 'viral' ? Math.round(v * 0.5) : 0);
  const rs = rarityAdd(seen);
  const rl = rarityAdd(like);
  seen += rs;
  like += rl;
  const fs = filter === 'goldhour' ? Math.round(seen * 0.5) : filter === 'sparkle' && chance(r, 0.5) ? Math.round(seen * 0.5) : 0;
  const fl = filter === 'goldhour' ? Math.round(like * 0.5) : 0;
  seen += fs;
  like += fl;
  // (#relatable: its Seen counts twice; the others don't change its numbers)
  const ss = seal === 'relatable' ? seen : 0;
  seen += ss;
  // then the bar's friends that fit it, left to right
  const hits: FriendHit[] = [];
  for (const f of bar.filter((f) => fits(f, c))) {
    const delta = f.x ? Math.round(seen * (f.x - 1)) : f.add ?? 0;
    seen += delta;
    hits.push({ id: f.id, emoji: f.emoji, side: 'seen', delta, ...(f.add ? { add: f.add } : {}), ...(f.x ? { x: f.x } : {}) });
  }
  const post: ChainPost = {
    id,
    type,
    seen,
    ...(liked ? { liked: true, like } : {}),
    ...(rarity !== 'common' ? { rarity } : {}),
    ...(filter ? { filter } : {}),
    ...(seal ? { seal } : {}),
    ...(rs ? { raritySeen: rs } : {}),
    ...(rl ? { rarityLike: rl } : {}),
    ...(fs ? { filterSeen: fs } : {}),
    ...(fl ? { filterLike: fl } : {}),
    ...(ss ? { sealSeen: ss } : {}),
    ...(hits.length ? { friendHits: hits } : {}),
  };
  const pics = ART_IDS[type];
  return { post, pic: pics?.length ? pick(r, pics) : undefined };
}

/** A random hand (one or two runs of 2–4 posts of different categories), each card's picture id, and the bar's friends */
export function randomHand(r: Rng = Math.random): { hand: HandScore; pics: Record<string, string>; friends: string[] } {
  const sizes = pick(r, [[2], [3], [4], [2, 2], [3, 2], [2, 3]]);
  const types = [...SUITS].sort(() => r() - 0.5);
  const pics: Record<string, string> = {};
  let n = 0;
  const faces = sizes.map((size, i) => Array.from({ length: size }, () => face(r, `demo-${n++}`, types[i])));
  // the bar: friends that fit some card first (shuffled), then maybe one that fits none; up to the bar's slots
  const fitting = FRIENDS.filter((f) => faces.flat().some((c) => fits(f, c))).sort(() => r() - 0.5);
  const others = FRIENDS.filter((f) => !fitting.includes(f)).sort(() => r() - 0.5);
  const bar = [...fitting.slice(0, BASE.friends.slots - 1), ...others.slice(0, 1)].slice(0, BASE.friends.slots).sort(() => r() - 0.5);
  const runs: Run[] = faces.map((cs, i) => ({
    type: types[i],
    posts: cs.map((c) => {
      const made = card(r, c, bar);
      if (made.pic) pics[made.post.id] = made.pic;
      return made.post;
    }),
  }));
  return { hand: scoreHand(getBalance(), { id: handOf(runs), runs }, 0), pics, friends: bar.map((f) => f.id) };
}
