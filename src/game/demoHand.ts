/**
 * A random hand to watch it score (the main menu's "Random pot"): only to see how it looks. Its cards get a random picture, rarity, filter and hashtag; the last card has the like; a bar of
 * friends (up to the bar's slots, most of them fitting some card) fires on the cards they fit, left to right. It
 * scores as a real hand (a #duet card goes in twice, if there's room), nothing is saved and it pays nothing.
 */
import { BASE, getBalance } from './balance';
import { SUITS } from './deck';
import { FriendDef, FRIENDS, friendMatches } from './friends';
import { ChainPost, duetId, HandScore, scorePot } from './hands';
import { ART_IDS } from './artIds.generated';
import { FilterId, Rarity, SealId, TypeId } from './types';

type Rng = () => number;
const int = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T,>(r: Rng, xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
const chance = (r: Rng, p: number) => r() < p;

const FILTERS: FilterId[] = ['bw', 'goldhour', 'sparkle'];
const SEALS: SealId[] = ['relatable', 'motivation', 'duet'];
const RARITIES: Rarity[] = ['common', 'rare', 'trending', 'viral'];

type Face = { id: string; type: TypeId; rarity: Rarity; filter?: FilterId; seal?: SealId; liked: boolean };
const face = (r: Rng, id: string, type: TypeId): Face => ({ id, type, rarity: pick(r, RARITIES), filter: chance(r, 0.35) ? pick(r, FILTERS) : undefined, seal: chance(r, 0.35) ? pick(r, SEALS) : undefined, liked: false });
const fits = (f: FriendDef, c: Face) => friendMatches(f.target, { type: c.type, rarity: c.rarity, filter: c.filter, seal: c.seal }, { edited: true, category: c.type });

/** A card as the pot holds it: its Seen (dopamine), its layers (its friends fire as it goes in) */
function card(r: Rng, c: Face): { post: ChainPost; pic?: string } {
  const { id, type, rarity, filter, seal, liked } = c;
  const post: ChainPost = {
    id,
    type,
    seen: int(r, 4, 7),
    ...(liked ? { liked: true } : {}),
    ...(rarity !== 'common' ? { rarity } : {}),
    ...(filter ? { filter } : {}),
    ...(filter === 'bw' ? { wild: true } : {}),
    ...(filter === 'sparkle' && chance(r, 0.5) ? { sparkle: true } : {}),
    ...(seal ? { seal } : {}),
  };
  const pics = ART_IDS[type];
  return { post, pic: pics?.length ? pick(r, pics) : undefined };
}

/** A random hand (5 posts of 1–3 categories), each card's picture id, and the bar's friends (out of `pool`) */
export function randomHand(r: Rng = Math.random, pool: FriendDef[] = FRIENDS): { hand: HandScore; pics: Record<string, string>; friends: string[] } {
  const sizes = pick(r, [[5], [4, 1], [3, 2], [2, 3], [3, 1, 1], [2, 2, 1], [1, 4]]);
  const types: TypeId[] = [];
  for (let i = 0; i < sizes.length; i++) types.push(pick(r, SUITS.filter((t) => t !== types[i - 1])));
  const pics: Record<string, string> = {};
  let n = 0;
  const faces = sizes.flatMap((size, i) => Array.from({ length: size }, () => face(r, `demo-${n++}`, types[i])));
  faces[faces.length - 1].liked = true;
  // the bar: friends that fit some card first (shuffled), then maybe one that fits none; up to the bar's slots
  const fitting = pool.filter((f) => faces.some((c) => fits(f, c))).sort(() => r() - 0.5);
  const others = pool.filter((f) => !fitting.includes(f)).sort(() => r() - 0.5);
  const bar = [...fitting.slice(0, BASE.friends.slots - 1), ...others.slice(0, 1)].slice(0, BASE.friends.slots).sort(() => r() - 0.5);
  const posts: ChainPost[] = faces.flatMap((c) => {
    const made = card(r, c);
    const ids = made.post.seal === 'duet' ? [made.post.id, duetId(made.post.id)] : [made.post.id];
    if (made.pic) for (const id of ids) pics[id] = made.pic;
    return ids.map((id) => ({ ...made.post, id }));
  });
  return { hand: scorePot(getBalance(), { posts: posts.slice(0, getBalance().hand.size) }, 0, undefined, bar), pics, friends: bar.map((f) => f.id) };
}
