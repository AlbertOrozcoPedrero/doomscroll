/**
 * Which background picture a post shows (the pictures themselves: assets/posts, components/postArt.generated.ts).
 *
 * The engine knows nothing about the picture files: each post gets a slot in its category's picture stream for
 * the night (`Post.art`), and the screen turns the slot into a picture with `artPick`.
 *
 *   pile     per night and category: the category's pictures shuffled with the night's seed, gone through in
 *            order and round again (every picture once before any repeats).
 *   slot     a deck card's place in it: pass × (cards of that category) + its rank among them. The slots of one
 *            pass are consecutive, so no picture repeats in a pass while the category has at least as many
 *            pictures as cards (fitness: 24 pictures, 13 cards).
 *
 * Adding pictures changes which picture a slot shows, never the posts themselves (the sim and tests don't see it).
 */
import { rngFor } from './rng';
import { DeckCard, PostArt, TypeId } from './types';

/** The slot of a deck card dealt in pass `loop` (null: a card not in the deck) */
export function artSlot(deck: DeckCard[], card: DeckCard, loop: number): number | null {
  const same = deck.filter((c) => c.type === card.type);
  const rank = same.findIndex((c) => c.id === card.id);
  return rank < 0 ? null : loop * same.length + rank;
}

/** Which of `count` pictures slot `art.slot` shows: its place in tonight's shuffled pile for the category, round and round */
export function artPick(art: PostArt, type: TypeId, count: number): number {
  if (count <= 0) return -1;
  const order = Array.from({ length: count }, (_, i) => i);
  const r = rngFor(art.seed, 'art', type);
  for (let i = count - 1; i > 0; i--) {
    const k = Math.floor(r() * (i + 1));
    [order[i], order[k]] = [order[k], order[i]];
  }
  return order[art.slot % count];
}
