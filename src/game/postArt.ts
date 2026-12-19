/**
 * Which picture a post shows, and so whose post it is (the picture ids: artIds.generated.ts; the files:
 * assets/posts, components/postArt.generated.ts).
 *
 * Every picture belongs to a girl (<girl>-<n>): a post showing her picture is her post: her account
 * (giftShop.ts GIFT_GIRLS: name and handle) and the caption she wrote for that picture (girlCaptions.ts).
 *
 *   plan     decided when the night starts (NightState.art): each category's pictures shuffled with the
 *            night's seed. Everything the night can show is known then, so the screen preloads it.
 *   slot     a deck card's place in its category's pile: pass × (cards of that category) + its rank among
 *            them. The slots of one pass are consecutive, so no picture repeats in a pass while the category
 *            has at least as many pictures as cards.
 *   kept     a post that gets its first layer (rarity, hashtag or filter) keeps the picture it showed then, for
 *            the rest of the run (DeckCard.pic). Kept pictures leave their category's pile, so plain posts
 *            don't show them; if every picture is kept, plain posts go through them all again.
 *
 * Adding pictures changes which picture a slot shows, never the posts' values (the sim and tests don't see it).
 */
import { ART_IDS } from './artIds.generated';
import { GIFT_GIRLS } from './giftShop';
import { GIRL_CAPTIONS } from './girlCaptions';
import { rngFor } from './rng';
import { DeckCard, NightArt, TypeId } from './types';

/** Tonight's piles: each category's pictures in tonight's order */
export function planNightArt(seed: number): NightArt {
  const out: NightArt = {};
  for (const [type, ids] of Object.entries(ART_IDS) as [TypeId, string[]][]) {
    const pile = ids.slice();
    const r = rngFor(seed, 'art', type);
    for (let i = pile.length - 1; i > 0; i--) {
      const k = Math.floor(r() * (i + 1));
      [pile[i], pile[k]] = [pile[k], pile[i]];
    }
    out[type] = pile;
  }
  return out;
}

/** The slot of a deck card dealt in pass `loop` (null: a card not in the deck) */
export function artSlot(deck: DeckCard[], card: DeckCard, loop: number): number | null {
  const same = deck.filter((c) => c.type === card.type);
  const rank = same.findIndex((c) => c.id === card.id);
  return rank < 0 ? null : loop * same.length + rank;
}

/** The pictures kept by the posts of this category (left out of its pile) */
export const keptPics = (deck: DeckCard[], type: TypeId): string[] => deck.filter((c) => c.type === type && c.pic !== undefined).map((c) => c.pic!);

/** The picture of slot `slot` in tonight's pile of `type`, kept pictures left out (undefined: no pictures) */
export function pickPic(art: NightArt, type: TypeId, slot: number, kept: string[] = []): string | undefined {
  const all = art[type];
  if (!all?.length) return undefined;
  const free = kept.length ? all.filter((p) => !kept.includes(p)) : all;
  const pile = free.length ? free : all;
  return pile[slot % pile.length];
}

/**
 * The pictures tonight will show in its first `passes` passes through the deck: the kept ones, then the start
 * of each category's pile (as many as its cards × passes). What the screen preloads.
 */
export function nightPics(art: NightArt, deck: DeckCard[], passes = 2): string[] {
  const out = new Set<string>();
  for (const c of deck) if (c.pic) out.add(c.pic);
  for (const type of Object.keys(art) as TypeId[]) {
    const n = deck.filter((c) => c.type === type).length;
    const kept = keptPics(deck, type);
    for (let slot = 0; slot < n * passes; slot++) {
      const p = pickPic(art, type, slot, kept);
      if (p) out.add(p);
    }
  }
  return [...out];
}

/** The girl a picture belongs to and its number (1-based); null: not a girl's picture */
export function picOwner(pic: string): { girl: string; n: number } | null {
  const m = /^([a-z]+)-(\d+)$/.exec(pic);
  return m ? { girl: m[1], n: Number(m[2]) } : null;
}

/** Whose post a picture makes: her account and the caption she wrote for it (null: no such girl yet) */
export function picPost(pic: string): { girl: string; name: string; user: string; caption?: string } | null {
  const o = picOwner(pic);
  const g = o && GIFT_GIRLS.find((x) => x.id === o.girl);
  if (!o || !g) return null;
  return { girl: g.id, name: g.name, user: `@${g.handle}`, caption: GIRL_CAPTIONS[g.id]?.[o.n - 1] };
}

/** A picture id from before ids (an index in its category's list): the id, or undefined if there's none */
export function picFromIndex(type: TypeId, pic: unknown): string | undefined {
  if (typeof pic === 'string') return ART_IDS[type]?.includes(pic) ? pic : undefined;
  if (typeof pic !== 'number') return undefined;
  const ids = ART_IDS[type];
  return ids?.length ? ids[pic % ids.length] : undefined;
}

/** A plain post: no rarity, hashtag or filter */
export const isPlain = (c: Pick<DeckCard, 'rarity' | 'seal' | 'filter'>) => c.rarity === 'common' && !c.seal && !c.filter;

/** The card after a change: if it just got its first layer, it keeps `pic` (the picture it was showing) */
export function keepPic(before: DeckCard, after: DeckCard, pic: string | undefined): DeckCard {
  if (!pic || after.pic !== undefined || !isPlain(before) || isPlain(after)) return after;
  return { ...after, pic };
}
