/**
 * The deck (Balatro style): your feed is a fixed set of posts instead of random rolls.
 *
 *   - 4 suits (pets, fitness, food, travel) × balance.deck.perSuit identical posts, + balance.deck.ads ads.
 *     Every post starts common.
 *   - A card is only what the post IS (category, edition, seal). Everything else (channel, caption,
 *     values) is rolled when it's shown, as before.
 *   - Every night the deck is shuffled with the night's seed and dealt in order; if the night outlasts it,
 *     it's reshuffled and dealt again (loop 1, 2…). The first post of a night is never an ad.
 *   - Random interruptions (playable ads) take their own feed slots, outside the deck.
 *   - Tags are seals (Balatro style, see SEALS): one per post at most.
 *   - Filters (Balatro's Enhancements, see FILTERS): one per post at most.
 */
import { Balance, BASE } from './balance';
import { pick, Rng, rngFor, weightedPick } from './rng';
import { DeckCard, FilterId, NightState, Rarity, SealId, TypeId } from './types';
import { tr } from '../i18n';

/** The deck's suits, in display order */
export const SUITS: TypeId[] = ['pets', 'fitness', 'food', 'travel'];

/**
 * Seals (Balatro style): one hashtag per post. Each seal says what it does here; the engine reads
 * these fields and never checks a seal by id. Numbers in balance.seals.
 */
export interface SealDef {
  name: string;
  text: (b: Balance) => string;
  /** It scores this many times (#relatable: 2): its dopamine, its layers and the friends that fit it */
  scores?: number;
  /** Clout per post of its category in its hand, if it's part of the hand's kind (#motivation) */
  handClout?: (b: Balance) => number;
  /** Scrolling past it gives you a random object, if there's room in your bar (#duet, like Balatro's Purple Seal) */
  skipObject?: boolean;
}
export const SEAL_IDS: SealId[] = ['relatable', 'motivation', 'duet'];
export const SEALS: Record<SealId, SealDef> = {
  relatable: { name: tr('Relatable'), text: () => tr('it scores 1 extra time'), scores: 2 },
  motivation: { name: tr('Motivation'), text: (b) => tr`+${b.seals.motivationPerPost} 👑 clout per post of its category in the hit, if they match`, handClout: (b) => b.seals.motivationPerPost },
  duet: { name: tr('Duet'), text: () => tr('[skip:Skip] it to get a random object, if you have room'), skipObject: true },
};

/** Bad posts: the deck's 8 "ads" are 4 kinds × 2. Each hits something different. */
export type BadKind = 'ad' | 'ex' | 'clickbait' | 'ragebait';
export const BAD_KINDS: BadKind[] = ['ad', 'ex', 'clickbait', 'ragebait'];
export interface BadDef {
  name: string;
  text: (b: Balance) => string;
  user: string;
  emojis: string[];
  /** Its character (her pictures: assets/posts/bad/<kind>/<who>-<n>) */
  who: string;
  /** What she wrote: one per picture, in picture order (picture n → captions[n - 1]) */
  captions: string[];
}
/** Every bad post's background, light → dark (one grey for all of them for now: it may change, B&W is grey too) */
export const BAD_COLORS: [string, string] = ['#d7d2cc', '#304352'];
export const BAD_POSTS: Record<BadKind, BadDef> = {
  ad: { name: tr('Ad'), text: () => tr('I waste a place in your hit'), user: tr('Sponsored'), emojis: ['🛒', '💸', '📦', '🧴'], who: 'tiffani', captions: [tr('This mattress will fix your life'), tr('90% OFF (ends in 00:59)'), tr('Learn to code in 7 days!!'), tr('But wait, there’s MORE'), tr('Hydration has never been this SMART!'), tr('FREE GIFT with every order!!*'), tr('Abs in 3 minutes a day! (results may vary)'), tr('It picks up EVERYTHING!'), tr('we heard you say you were hungry 👂')] },
  ex: { name: tr('Your ex'), text: () => tr('I take a random post out of your hit'), user: tr('your ex'), emojis: ['💔', '🥀', '🫠'], who: 'elle', captions: [tr('new year, new me 💅'), tr('so happy rn 🙂'), tr('still the comfiest hoodie i own'), tr('finally with someone who gets me'), tr('getting ready. not for you 💋'), tr('best trip ever ❄️ (you hated skiing)'), tr('finally cleaning out my closet 📦'), tr('funny running into you here 🙂')] },
  clickbait: { name: tr('Clickbait'), text: () => tr('I throw half of your [save:Saves] back into the feed, rounded up'), user: 'TopTenFacts', emojis: ['😱', '❗', '👀'], who: 'mimi', captions: [tr('you WON’T believe #7'), tr('what’s in the box?? (gone wrong)'), tr('doctors HATE this one trick'), tr('this changes EVERYTHING'), tr('there was something IN the pool 😱'), tr('i can’t believe they DID this'), tr('i ordered 100 mystery boxes. you won’t BELIEVE'), tr('zoom in. ZOOM IN. do you see it??')] },
  ragebait: { name: tr('Rage bait'), text: (b) => tr`I don’t let you [like:Like] the next ${b.badPosts.rageBaitPosts} good posts. With no [skip:Skips] left, passing them is free`, user: 'hot_takes_only', emojis: ['😡', '🤬', '🔥'], who: 'roxy', captions: [tr('pineapple AND ketchup. cope 🍍'), tr('curls in the squat rack. it’s my gym too'), tr('i didn’t come for the painting'), tr('milk first. fight me 🥛'), tr('movies are better with commentary. mine'), tr('libraries are too quiet. fixed it'), tr('croissant, the right way. cry about it 🥐'), tr('i’m standing here. there are stairs'), tr('movies are better with commentary. mine'), tr('croissant, the right way. cry about it 🥐')] },
};
/** Which bad post a deck card is: from its number (ads-0 … ads-7: 2 of each) */
export function badOf(card: Pick<DeckCard, 'id' | 'type'>): BadKind | undefined {
  if (card.type !== 'ads') return undefined;
  const n = Number(/\d+/.exec(card.id)?.[0] ?? 0);
  return BAD_KINDS[n % BAD_KINDS.length];
}
/** The bad posts a boss puts in your feed for one night, one of each kind in turn (their numbers start here) */
const TONIGHT = 100;
export const tonightBad = (b: { tonight?: { moreBad?: number } }): DeckCard[] => Array.from({ length: b.tonight?.moreBad ?? 0 }, (_, i) => ({ id: `ads-${TONIGHT + i}`, type: 'ads', rarity: 'common' }));
export const isTonightBad = (c: Pick<DeckCard, 'id' | 'type'>) => c.type === 'ads' && Number(/\d+/.exec(c.id)?.[0] ?? 0) >= TONIGHT;
/**
 * Filters (Balatro's Enhancements): one per post. Each filter says what it does here, on the hand its post
 * scores in; the engine reads these fields and never checks a filter by id. Numbers in balance.filters.
 * `glyph`: its chip mark (Doodles and Gold Hour: theirs is drawn, FilterIcon.tsx).
 */
export interface FilterDef {
  name: string;
  glyph?: string;
  text: (b: Balance) => string;
  /** wild (Black & White): it counts as any category, so it joins the run it lands in */
  wild?: boolean;
  /** +dopamine, +Rush on its hand (Doodles, Glitch) */
  chips?: (b: Balance) => number;
  mult?: (b: Balance) => number;
  /** clout if it's still in your saves when you beat the target (Instant, like Balatro's Gold card held to the end) */
  savedClout?: (b: Balance) => number;
  /** ×Rush on its hand */
  xMult?: (b: Balance) => number;
  /** each time it scores, the chance it wears off after the target (Gold Hour) */
  fadeChance?: (b: Balance) => number;
  /** Luck, rolled once when it's seen: a chance of +Rush (on its hand), a chance of clout */
  luck?: (b: Balance) => { multChance: number; mult: number; cloutChance: number; clout: number };
}
export const FILTER_IDS: FilterId[] = ['bw', 'goldhour', 'sparkle', 'doodles', 'glitch', 'instant'];
const oneIn = (p: number) => (Math.abs(1 / p - Math.round(1 / p)) < 1e-9 ? tr`1 in ${Math.round(1 / p)}` : `${Math.round(p * 100)}%`);
export const FILTERS: Record<FilterId, FilterDef> = {
  bw: { name: tr('Black & White'), glyph: '◐', text: () => tr('it counts as any category'), wild: true },
  goldhour: {
    name: tr('Gold Hour'),
    text: (b) => tr`×${b.filters.goldHourXMult} Rush · when it scores, ${oneIn(b.filters.goldHourFadeChance)} that it wears off after the target`,
    xMult: (b) => b.filters.goldHourXMult,
    fadeChance: (b) => b.filters.goldHourFadeChance,
  },
  sparkle: {
    name: tr('Sparkle'), glyph: '✦',
    text: (b) => tr`${oneIn(b.filters.sparkleMultChance)}: +${b.filters.sparkleMult} Rush · ${oneIn(b.filters.sparkleCloutChance)} when you see it: +${b.filters.sparkleClout} 👑 clout`,
    luck: (b) => ({ multChance: b.filters.sparkleMultChance, mult: b.filters.sparkleMult, cloutChance: b.filters.sparkleCloutChance, clout: b.filters.sparkleClout }),
  },
  doodles: { name: tr('Doodles'), text: (b) => tr`+${b.filters.doodlesChips} Dopamine`, chips: (b) => b.filters.doodlesChips },
  glitch: { name: tr('Glitch'), glyph: '≋', text: (b) => tr`+${b.filters.glitchMult} Rush`, mult: (b) => b.filters.glitchMult },
  instant: {
    name: tr('Instant'), glyph: '▣',
    text: (b) => tr`+${b.filters.instantClout} 👑 clout if it's in your [save:Saves] when you beat the target`,
    savedClout: (b) => b.filters.instantClout,
  },
};
/** What a rarity does, on the pot its post goes into: "+10 dopamine", "+2 Rush", "×2 Rush" ('' for common) */
export const rarityBonus = (r: Rarity, b: Balance) =>
  r === 'rare' ? tr`+${b.editions.hypedChips} Dopamine` : r === 'trending' ? tr`+${b.editions.trendingMult} Rush` : r === 'viral' ? tr`×${b.editions.viralXMult} Rush` : '';
export type LayerKind = 'post' | 'filter' | 'tag';
/** A rarity, filter or hashtag and what it does on a post, in token text: "[post:viral]: ×2 Rush in its hit" (null: there's no such thing) */
export function layerText(kind: LayerKind, id: string, b: Balance): string | null {
  if (kind === 'post') return id === 'rare' || id === 'trending' || id === 'viral' ? tr`[post:${id}]: ${rarityBonus(id, b)} in its hit` : null;
  const does = kind === 'filter' ? FILTERS[id as FilterId]?.text(b) : SEALS[id as SealId]?.text(b);
  return does ? `[${kind}:${id}]: ${does}` : null;
}
/** What each rarity, filter and hashtag a text names does, in its order. Not the one a friend has itself ("[post:viral]: every hit ×1.2 Rush"): it's said there */
export const layersNamed = (texts: string[], b: Balance): string[] => {
  const named = texts.flatMap((t) => [...t.replace(/^\[post:\w+\]:/, '').matchAll(/\[(post|filter|tag):(\w+)\]/g)]);
  return [...new Set(named.map((m) => layerText(m[1] as LayerKind, m[2], b)))].filter((t) => t !== null);
};
/** A filter's chip label: "◆ Sharpen" */
export const filterLabel = (f: FilterId) => FILTERS[f].name;
/** Is this filter wild (Black & White: any category)? */
export const isWild = (f: FilterId | undefined) => !!(f && FILTERS[f].wild);
/** Does this post count as any category: its filter, or a friend's favour? */
export const isAny = (p: { filter?: FilterId; any?: true }) => !!p.any || isWild(p.filter);
/** Hyped the most, Viral the least */
const randomRarity = (rng: Rng) => weightedPick(rng, ['rare', 'trending', 'viral'] as const, [3, 2, 1]);

/** This post with one random layer: a rarity (Hyped the most, Viral the least), a filter or a hashtag */
export function randomLayer(c: DeckCard, rng: Rng): DeckCard {
  const roll = rng();
  if (roll < 1 / 3) return { ...c, rarity: randomRarity(rng) };
  return roll < 2 / 3 ? { ...c, filter: pick(rng, FILTER_IDS) } : { ...c, seal: pick(rng, SEAL_IDS) };
}

/** A new post, as a feed pack has them (balance `objects.packs.feed`): any category, its dopamine, and maybe a rarity, a filter and a hashtag */
export function randomPost(rng: Rng, b: Balance): Omit<DeckCard, 'id'> {
  const f = b.objects.packs.feed;
  const type = pick(rng, b.deck.suits ?? SUITS);
  const dopamine = weightedPick(rng, f.dopamine.map(([v]) => v), f.dopamine.map(([, w]) => w));
  const more = dopamine - b.categories[type].view[0];
  const rarity = rng() < f.rarity ? randomRarity(rng) : 'common';
  const filter = rng() < f.filter ? pick(rng, FILTER_IDS) : undefined;
  const seal = rng() < f.seal ? pick(rng, SEAL_IDS) : undefined;
  return { type, rarity, ...(filter ? { filter } : {}), ...(seal ? { seal } : {}), ...(more ? { bonus: more } : {}) };
}

/** A run's starting deck: perSuit common posts of each suit (no seals), then the ads. Same for every seed. */
export function startingDeck(_seed: number, b: Balance = BASE): DeckCard[] {
  const out: DeckCard[] = [];
  for (const type of b.deck.suits ?? SUITS) {
    for (let i = 0; i < b.deck.perSuit; i++) {
      const id = `${type}-${i}`;
      out.push({ id, type, rarity: 'common' });
    }
  }
  for (let i = 0; i < b.deck.ads; i++) out.push({ id: `ads-${i}`, type: 'ads', rarity: 'common' });
  return out;
}

/** The deck order for one pass (`loop`) of a night: a seeded shuffle of the deck's positions. */
export function deckOrder(deck: DeckCard[], seed: number, loop: number): number[] {
  const order = deck.map((_, i) => i);
  const r = rngFor(seed, 'deck', loop);
  for (let i = order.length - 1; i > 0; i--) {
    const k = Math.floor(r() * (i + 1));
    [order[i], order[k]] = [order[k], order[i]];
  }
  // the first post of a night is never an ad: swap the first one with the first card that isn't
  if (loop === 0 && deck[order[0]]?.type === 'ads') {
    const k = order.findIndex((i) => deck[i].type !== 'ads');
    if (k > 0) [order[0], order[k]] = [order[k], order[0]];
  }
  return order;
}

/** Feed slots that are random interruptions (playable ads): they don't deal a card */
export const isInterruption = (n: Partial<Pick<NightState, 'playableSlots'>>, j: number) =>
  j > 0 && (!!n.playableSlots?.includes(j));

/** How many cards were dealt before feed slot `j` (interruption slots don't count) */
export function deckPosition(n: Partial<Pick<NightState, 'playableSlots'>>, j: number): number {
  let k = j;
  for (const s of new Set(n.playableSlots ?? [])) if (s > 0 && s < j) k--;
  return k;
}

/** Slots from here on are cards objects made tonight (NightState.added, by index): no deal of the deck */
export const ADDED_SLOT = 100000;
/** ...and from here on, the posts that were still in your saves from the last target (NightState.kept, by index) */
export const KEPT_SLOT = 200000;
/** The cards tonight's feed deals: the deck, but the ones that started in your saves */
export const dealtDeck = (n: Partial<Pick<NightState, 'deck' | 'kept'>>): DeckCard[] | undefined => (n.kept?.length ? n.deck?.filter((c) => !n.kept!.includes(c.id)) : n.deck);

/** The card dealt on feed slot `j` tonight (null: no deck, or the slot is an interruption) */
export function deckCardAt(n: Pick<NightState, 'seed'> & Partial<Pick<NightState, 'playableSlots' | 'deck' | 'added' | 'kept'>>, j: number): DeckCard | null {
  if (j >= KEPT_SLOT) return n.deck?.find((c) => c.id === n.kept?.[j - KEPT_SLOT]) ?? null;
  if (j >= ADDED_SLOT) return n.added?.[j - ADDED_SLOT] ?? null;
  const deck = dealtDeck(n);
  if (!deck?.length || isInterruption(n, j)) return null;
  const k = deckPosition(n, j);
  const loop = Math.floor(k / deck.length);
  return deck[deckOrder(deck, n.seed, loop)[k % deck.length]];
}

/**
 * The cards already scrolled by in the current pass of tonight's deck (the post on screen included):
 * greyed out in the Feed view. A new pass (reshuffle) starts with none.
 */
export function dealtThisPass(n: Pick<NightState, 'seed' | 'index'> & Partial<Pick<NightState, 'playableSlots' | 'deck' | 'posts' | 'kept'>>): Set<string> {
  const deck = dealtDeck(n);
  if (!deck?.length) return new Set();
  // the furthest slot dealt and seen (posts put back into the feed move the others along: Post.slot says where each came from)
  const far = (n.posts ?? []).reduce((a, p) => (p.seen && p.slot !== undefined && p.slot < ADDED_SLOT ? Math.max(a, p.slot) : a), -1);
  const dealt = deckPosition(n, (far >= 0 ? far : n.index) + 1);
  if (dealt <= 0) return new Set(n.kept);
  const loop = Math.floor((dealt - 1) / deck.length);
  const order = deckOrder(deck, n.seed, loop);
  // (the ones that started in your saves aren't coming either)
  const seen = new Set([...order.slice(0, dealt - loop * deck.length).map((i) => deck[i].id), ...(n.kept ?? [])]);
  // (two posts that changed places: the first of them is still to come)
  for (const p of n.posts ?? []) if (!p.seen && p.card && p.slot !== undefined && p.slot < far && Math.floor(deckPosition(n, p.slot) / deck.length) === loop) seen.delete(p.card);
  return seen;
}

/** The deck by suit (ads last): for the deck view */
export function deckBySuit(deck: DeckCard[]): { type: TypeId; cards: DeckCard[] }[] {
  const types = [...SUITS, ...[...new Set(deck.map((c) => c.type))].filter((t) => !SUITS.includes(t) && t !== 'ads'), 'ads' as TypeId];
  return types.map((type) => ({ type, cards: deck.filter((c) => c.type === type) })).filter((g) => g.cards.length > 0);
}

