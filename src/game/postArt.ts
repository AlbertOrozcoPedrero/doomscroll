/**
 * Which picture a post shows, and so whose post it is (the picture ids: artIds.generated.ts; the files:
 * assets/posts, components/postArt.generated.ts).
 *
 * Every picture belongs to a girl (<girl>-<n>): a post showing her picture is her post: her account
 * (girls.ts GIFT_GIRLS: name and handle) and the caption she wrote for that picture (girlCaptions.ts).
 *
 *   plan     decided when the night starts (NightState.art): each category's pictures shuffled with the
 *            night's seed. Everything the night can show is known then, so the screen preloads it.
 *   slot     a deck card's place in its category's pile: pass × (cards of that category) + its rank among
 *            them. The slots of one pass are consecutive, so no picture repeats in a pass while the category
 *            has at least as many pictures as cards.
 *   pinned   every post has its own picture from the moment the run starts, for the whole run (DeckCard.pic,
 *            pinDeckArt): each category's pictures shuffled with the run's seed, a different one per post (they
 *            repeat only if a category has more posts than pictures). Ads have none.
 *   moved    a card that changes a post's category (restickDeck) gets a picture of its new category that no other
 *            post has; the one it had is free again. Several posts changed at once each get a different one.
 *   (night piles and slots: only for a post that somehow has no picture yet)
 *
 * Adding pictures changes which picture a slot shows, never the posts' values (the sim and tests don't see it).
 */
import { ART_IDS, BAD_PIC_IDS, BOY_PIC_IDS } from './artIds.generated';
import { byLang } from '../i18n';
import { BOY_CAPTIONS_ES } from '../i18n/es/boyCaptions';
import { GIRL_CAPTIONS_ES } from '../i18n/es/girlCaptions';
import { BOY_CAPTIONS } from './boyCaptions';
import { CHARACTER_MAP } from './characters';
import { GIRL_CAPTIONS } from './girlCaptions';
import { BAD_POSTS, BadKind, badOf } from './deck';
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

/**
 * Every post with no picture gets one of its category's that no other post has (each category's pictures in the
 * run's own shuffled order; all taken: they repeat). Ads, and categories with no pictures, have none.
 * Posts that have one keep it. The same deck and seed always give the same pictures.
 */
export function pinDeckArt(deck: DeckCard[], seed: number): DeckCard[] {
  if (deck.every((c) => c.pic !== undefined || !ART_IDS[c.type]?.length)) return deck;
  const piles = planNightArt(rngSeed(seed));
  const taken = new Set(deck.filter((c) => c.pic).map((c) => c.pic!));
  return deck.map((c) => {
    const pile = piles[c.type];
    if (c.pic !== undefined || !pile?.length) return c;
    const pic = pile.find((p) => !taken.has(p)) ?? pile[deck.indexOf(c) % pile.length];
    taken.add(pic);
    return { ...c, pic };
  });
}
/** (the run's pictures: their own shuffle, apart from the nights') */
const rngSeed = (seed: number) => Math.floor(rngFor(seed, 'run-art')() * 2 ** 31);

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
  // a bad post's pictures: its own kind's (bad/<kind>/)
  for (const kind of new Set(deck.map(badOf))) if (kind) for (const p of BAD_PIC_IDS[kind] ?? []) out.add(p);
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

/**
 * A bad post's picture: one of its kind's (assets/posts/bad/<kind>/<who>-<n>, who: BAD_POSTS[kind].who), and its number (1-based).
 * The deck's cards of one kind are every 4th (ads-0, ads-4, ads-8: deck.ts badOf), so they get consecutive
 * pictures from a start the seed picks: no repeats within a night while she has enough. None yet: null.
 */
export function badPic(kind: BadKind, cardId: string, seed: number): { pic: string; n: number } | null {
  const pics = BAD_PIC_IDS[kind] ?? [];
  if (!pics.length) return null;
  const who = BAD_POSTS[kind].who;
  const k = Math.floor(Number(/\d+/.exec(cardId)?.[0] ?? 0) / 4);
  const start = Math.floor(rngFor(seed, 'bad-pic', who)() * pics.length);
  const pic = pics[(start + k) % pics.length];
  return { pic, n: picOwner(pic)!.n };
}

/** The girl a picture belongs to and its number (1-based); null: not a girl's picture */
export function picOwner(pic: string): { girl: string; n: number } | null {
  const m = /^([a-z]+)-(\d+)$/.exec(pic);
  return m ? { girl: m[1], n: Number(m[2]) } : null;
}

/**
 * The picture that's really shown for this one: itself, but a number the boy doesn't have shows another of his (always the
 * same one for the same number). First those that no post would show, because his girl has no picture with their number:
 * so all of his come out. When they run out, his others repeat. The post keeps its own id, so nothing changes when it gets drawn.
 */
export function shownPic(pic: string): string {
  const o = picOwner(pic);
  const c = o && CHARACTER_MAP[o.girl];
  if (!o || c?.who !== 'boy' || BOY_PIC_IDS.includes(pic)) return pic;
  const his = picNumbers(BOY_PIC_IDS, o.girl);
  if (!his.length) return pic;
  const hers = picNumbers([...Object.values(ART_IDS), ...Object.values(BAD_PIC_IDS)].flat(), c.pair);
  const gap = hers.filter((n) => !his.includes(n)).indexOf(o.n);
  const spare = his.filter((n) => !hers.includes(n));
  return `${o.girl}-${(gap >= 0 ? spare[gap] : undefined) ?? his[(o.n - 1) % his.length]}`;
}
const picNumbers = (ids: string[], who: string) => ids.map(picOwner).filter((o) => o?.girl === who).map((o) => o!.n).sort((a, b) => a - b);

/** What a boy wrote for the picture shown (undefined: not a boy's) */
export function boyCaption(pic: string): string | undefined {
  const o = picOwner(shownPic(pic));
  return o ? byLang(BOY_CAPTIONS, BOY_CAPTIONS_ES)[o.girl]?.[o.n - 1] : undefined;
}

/** Whose post a picture makes: her account and the caption she wrote for it (null: no such girl yet). A boy's: his account and the caption of the picture shown */
export function picPost(pic: string): { girl: string; name: string; user: string; caption?: string } | null {
  const o = picOwner(pic);
  const g = o && CHARACTER_MAP[o.girl];
  if (!o || !g?.handle) return null;
  return { girl: g.id, name: g.name, user: `@${g.handle}`, caption: byLang(GIRL_CAPTIONS, GIRL_CAPTIONS_ES)[g.id]?.[o.n - 1] ?? boyCaption(pic) };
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

/**
 * The deck after cards changed (`after`: the same cards as `before`, in any order, maybe with new ones):
 *   moved   a card whose category changed gets a picture of its new category that no other card has (the
 *           first free one in tonight's pile); its old picture goes free.
 *   copied  a new card (a copy added to the feed) that came with a picture another card has, or with none, gets
 *           a free one of its own.
 * No free picture left: the pile's first one (it repeats). A category with no pictures (ads): no picture.
 * Cards that kept their category are left as they are.
 */
export function restickDeck(before: DeckCard[], after: DeckCard[], art: NightArt): DeckCard[] {
  const was = new Map(before.map((c) => [c.id, c]));
  const moved = (c: DeckCard) => {
    const b = was.get(c.id);
    return b ? b.type !== c.type : false;
  };
  // a copy that shares a picture with a card that was already there (or with an earlier copy)
  const owners = new Set(after.filter((c) => was.has(c.id) && !moved(c) && c.pic).map((c) => c.pic!));
  const copied = new Set<string>();
  for (const c of after) {
    if (was.has(c.id) || !c.pic) continue;
    if (owners.has(c.pic)) copied.add(c.id);
    else owners.add(c.pic);
  }
  // (and a new card with no picture at all)
  const needs = (c: DeckCard) => moved(c) || copied.has(c.id) || (!was.has(c.id) && !c.pic);
  // forget their pictures first, so they don't count as kept
  const out: DeckCard[] = after.map((c) => {
    if (!needs(c)) return c;
    const { pic: _drop, ...rest } = c;
    return rest;
  });
  for (let i = 0; i < out.length; i++) {
    if (!needs(after[i])) continue;
    const c = out[i];
    const pile = art[c.type] ?? [];
    const taken = new Set(out.filter((x) => x.pic).map((x) => x.pic!));
    const pic = pile.find((p) => !taken.has(p)) ?? pile[0];
    out[i] = pic ? { ...c, pic } : c;
  }
  return out;
}
