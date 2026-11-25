/**
 * The deck (Balatro style): your feed is a fixed set of posts instead of random rolls.
 *
 *   - 4 suits (pets, fitness, food, travel) × balance.deck.perSuit identical posts, + balance.deck.ads ads.
 *     Every post starts common; only items make them rare / viral or change their category (tarot style).
 *   - A card is only what the post IS (category, edition, seal). Everything else (channel, caption,
 *     values, the combo on its like) is rolled when it's shown, as before.
 *   - Every night the deck is shuffled with the night's seed and dealt in order; if the night outlasts it,
 *     it's reshuffled and dealt again (loop 1, 2…). The first post of a night is never an ad.
 *   - Random interruptions (playable ads) take their own feed slots, outside the deck.
 *   - Tags are seals (Balatro style, see SEALS): one per post at most, from seal items.
 *   - Filters (Balatro's Enhancements, see FILTERS): one per post at most, from filter items.
 */
import { Balance, BASE } from './balance';
import { TYPE_MAP } from './content';
import { Rng, rngFor } from './rng';
import { DeckCard, FilterId, NightState, Rarity, SealId, TypeId } from './types';

/** The deck's suits, in display order */
export const SUITS: TypeId[] = ['pets', 'fitness', 'food', 'travel'];
export const isSuit = (t: TypeId) => SUITS.includes(t);

/**
 * Seals (Balatro style): one hashtag per post, from seal items. Each seal says what it does here; the engine reads
 * these fields and never checks a seal by id. Numbers in balance.seals.
 */
export interface SealDef {
  item: string;
  name: string;
  text: (b: Balance) => string;
  /** Its Seen counts this many times (a retrigger, after friends and the boss) */
  seenTimes?: number;
  /** Liking it pays this much clout (with the night's clout) */
  likeClout?: (b: Balance) => number;
  /** The night ends on it: its category gets +1 post level (Seen and Like) */
  endLevel?: boolean;
  /** Scrolled past without a like: this chance of a random feed item (once per post) */
  passItemChance?: (b: Balance) => number;
}
export const SEAL_IDS: SealId[] = ['relatable', 'motivation', 'cozy', 'chaos'];
export const SEALS: Record<SealId, SealDef> = {
  relatable: { item: 'onrepeat', name: 'On Repeat', text: () => 'its [see] counts twice', seenTimes: 2 },
  motivation: { item: 'sponsoredcontent', name: 'Sponsored Content', text: (b) => `[like] it: +${b.seals.motivationBank} 👑 clout`, likeClout: (b) => b.seals.motivationBank },
  cozy: { item: 'bedtimestory', name: 'Bedtime Story', text: () => 'the night ends on it: its category gets +1 post level', endLevel: true },
  chaos: { item: 'plottwist', name: 'Plot Twist', text: (b) => `scroll past it without a [like]: ${b.seals.chaosChance === 0.5 ? '1 in 2' : `${Math.round(b.seals.chaosChance * 100)}%`} chance of a random feed item`, passItemChance: (b) => b.seals.chaosChance },
};
/**
 * Filters (Balatro's Enhancements): one per post, from filter items. Each filter says what it does here, by
 * scoring stage; the engine reads these fields and never checks a filter by id. Numbers in balance.filters.
 * `picks`: how many posts its item lets you pick (Balatro: 2 for Bonus / Mult / Lucky, else 1). `glyph`: its chip mark.
 */
export interface FilterDef {
  name: string;
  glyph: string;
  picks: number;
  /** Its item's rarity */
  itemRarity: 'uncommon' | 'rare';
  text: (b: Balance) => string;
  /** 'any': counts as every suit (Crossover); 'none': no category at all (Black & White: breaks streaks, no upgrades) */
  category?: 'any' | 'none';
  /** +Points on Seen and Like (first, with the editions) */
  points?: (b: Balance) => number;
  /** +Mult, in the +Mult pool (before combos' ×Mult) */
  addMult?: (b: Balance) => number;
  /** Luck, rolled once when it's seen: a chance of +Mult, a chance of clout */
  luck?: (b: Balance) => { multChance: number; mult: number; cloutChance: number; clout: number };
  /** ×Mult on itself, after combos */
  xMult?: (b: Balance) => number;
  /** ×Mult on the posts up to `window` before it */
  aheadXMult?: (b: Balance) => { window: number; mult: number };
  /** Chance it's deleted from your feed when the night is banked */
  deleteChance?: (b: Balance) => number;
  /** The night ends before you reach it (this pass): this much clout */
  unreachedClout?: (b: Balance) => number;
}
export const FILTER_IDS: FilterId[] = ['sharpen', 'saturate', 'crossover', 'flash', 'spotlight', 'bw', 'goldhour', 'sparkle'];
const oneIn = (p: number) => (Math.abs(1 / p - Math.round(1 / p)) < 1e-9 ? `1 in ${Math.round(1 / p)}` : `${Math.round(p * 100)}%`);
export const FILTERS: Record<FilterId, FilterDef> = {
  sharpen: { name: 'Sharpen', glyph: '◆', picks: 2, itemRarity: 'uncommon', text: (b) => `+${b.filters.sharpenPoints} Points on [see] and [like]`, points: (b) => b.filters.sharpenPoints },
  saturate: { name: 'Saturate', glyph: '◉', picks: 2, itemRarity: 'uncommon', text: (b) => `+${b.filters.saturateMult} Mult on [see] and [like]`, addMult: (b) => b.filters.saturateMult },
  crossover: { name: 'Crossover', glyph: '★', picks: 1, itemRarity: 'rare', text: () => 'counts as every category (streaks, combos, friends)', category: 'any' },
  flash: {
    name: 'Flash', glyph: '⚡', picks: 1, itemRarity: 'uncommon',
    text: (b) => `[mult:${b.filters.flashXMult}] on [see] and [like]; ${oneIn(b.filters.flashDelete)} chance it's deleted from your feed after tonight`,
    xMult: (b) => b.filters.flashXMult, deleteChance: (b) => b.filters.flashDelete,
  },
  spotlight: {
    name: 'Spotlight', glyph: '◎', picks: 1, itemRarity: 'uncommon',
    text: (b) => `the ${b.filters.spotlightWindow} posts before it: [mult:${b.filters.spotlightXMult}]`,
    aheadXMult: (b) => ({ window: b.filters.spotlightWindow, mult: b.filters.spotlightXMult }),
  },
  bw: { name: 'Black & White', glyph: '◐', picks: 1, itemRarity: 'uncommon', text: (b) => `+${b.filters.bwPoints} Points, but no category (breaks streaks, no combos or upgrades)`, category: 'none', points: (b) => b.filters.bwPoints },
  goldhour: { name: 'Gold Hour', glyph: '☀', picks: 1, itemRarity: 'uncommon', text: (b) => `the night ends before you reach it: +${b.filters.goldHourClout} 👑 clout`, unreachedClout: (b) => b.filters.goldHourClout },
  sparkle: {
    name: 'Sparkle', glyph: '✦', picks: 2, itemRarity: 'rare',
    text: (b) => `${oneIn(b.filters.sparkleMultChance)}: +${b.filters.sparkleMult} Mult · ${oneIn(b.filters.sparkleCloutChance)}: +${b.filters.sparkleClout} 👑 clout`,
    luck: (b) => ({ multChance: b.filters.sparkleMultChance, mult: b.filters.sparkleMult, cloutChance: b.filters.sparkleCloutChance, clout: b.filters.sparkleClout }),
  },
};
/** A filter's chip label: "◆ Sharpen" */
export const filterLabel = (f: FilterId) => `${FILTERS[f].glyph} ${FILTERS[f].name}`;
/** What a post's filter does to its category: 'any' (Crossover), 'none' (Black & White) or its own */
export const filterCategory = (f: FilterId | undefined) => (f ? FILTERS[f].category : undefined);
export const isFilter = (t: unknown): t is FilterId => typeof t === 'string' && (FILTER_IDS as string[]).includes(t);

/**
 * Is this post of that category? Its own category; Crossover counts as every suit; Black & White as none.
 * (Streaks, combos and friends' category effects go through this.)
 */
export const postIs = (p: { type: TypeId; filter?: FilterId }, t: TypeId): boolean => {
  const c = filterCategory(p.filter);
  return c === 'none' ? false : p.type === t || (c === 'any' && isSuit(t));
};

export const isSeal = (t: unknown): t is SealId => typeof t === 'string' && (SEAL_IDS as string[]).includes(t);

/** A run's starting deck: perSuit common posts of each suit (no seals), then the ads. Same for every seed. */
export function startingDeck(_seed: number, b: Balance = BASE): DeckCard[] {
  const out: DeckCard[] = [];
  for (const type of SUITS) {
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

/** The card dealt on feed slot `j` tonight (null: no deck, or the slot is an interruption) */
export function deckCardAt(n: Pick<NightState, 'seed'> & Partial<Pick<NightState, 'playableSlots' | 'deck'>>, j: number): DeckCard | null {
  const deck = n.deck;
  if (!deck?.length || isInterruption(n, j)) return null;
  const k = deckPosition(n, j);
  const loop = Math.floor(k / deck.length);
  return deck[deckOrder(deck, n.seed, loop)[k % deck.length]];
}

/**
 * The cards already scrolled by in the current pass of tonight's deck (the post on screen included):
 * greyed out in the Feed view. A new pass (reshuffle) starts with none.
 */
export function dealtThisPass(n: Pick<NightState, 'seed' | 'index'> & Partial<Pick<NightState, 'playableSlots' | 'deck'>>): Set<string> {
  const deck = n.deck;
  if (!deck?.length) return new Set();
  const dealt = deckPosition(n, n.index + 1); // cards dealt on slots 0..index
  if (dealt <= 0) return new Set();
  const loop = Math.floor((dealt - 1) / deck.length);
  const order = deckOrder(deck, n.seed, loop);
  return new Set(order.slice(0, dealt - loop * deck.length).map((i) => deck[i].id));
}

/** The deck by suit (ads last): for the deck view */
export function deckBySuit(deck: DeckCard[]): { type: TypeId; cards: DeckCard[] }[] {
  const types = [...SUITS, ...[...new Set(deck.map((c) => c.type))].filter((t) => !SUITS.includes(t) && t !== 'ads'), 'ads' as TypeId];
  return types.map((type) => ({ type, cards: deck.filter((c) => c.type === type) })).filter((g) => g.cards.length > 0);
}

/** How many cards carry a filter */
export const deckFilters = (deck: DeckCard[]) => deck.filter((c) => c.filter).length;

/** How many cards carry a seal */
export const deckSeals = (deck: DeckCard[]) => deck.filter((c) => c.seal).length;

/** How many cards of each rarity (ads not counted) */
export function deckRarities(deck: DeckCard[]): Record<Rarity, number> {
  const out: Record<Rarity, number> = { common: 0, rare: 0, trending: 0, viral: 0 };
  for (const c of deck) if (c.type !== 'ads') out[c.rarity]++;
  return out;
}

// ---------- tarot-style items: change cards of the deck ----------

/** What a deck item does to the cards you pick: make them rare / viral, or change their category */
export type DeckChange = { kind: 'rarity'; rarity: Rarity } | { kind: 'type'; type: TypeId } | { kind: 'seal'; seal: SealId } | { kind: 'filter'; filter: FilterId };

/** How many posts a deck item lets you pick: seals 1, filters 1 or 2 (FILTERS), the rest 3 */
export const deckPicks = (ch: DeckChange, b: Balance = BASE) => (ch.kind === 'seal' ? b.deck.sealPicks : ch.kind === 'filter' ? FILTERS[ch.filter].picks : b.deck.picks);

const RANK: Record<Rarity, number> = { common: 0, rare: 1, trending: 2, viral: 3 };

/** Would this change do anything to the card? (never a downgrade: Glow Up on a viral post does nothing) */
export function changes(card: DeckCard, ch: DeckChange): boolean {
  if (card.type === 'ads') return false;
  if (ch.kind === 'seal') return card.seal !== ch.seal;
  if (ch.kind === 'filter') return card.filter !== ch.filter;
  return ch.kind === 'rarity' ? RANK[ch.rarity] > RANK[card.rarity] : ch.type !== card.type;
}

/** `count` different random posts from the deck (never ads), for a deck item's pick. Deterministic. */
export function deckChoices(deck: DeckCard[], rng: Rng, count: number): string[] {
  const pool = deck.filter((c) => c.type !== 'ads').map((c) => c.id);
  const out: string[] = [];
  while (out.length < count && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

/** Applies a deck item's change to the picked cards (cards it wouldn't change stay as they are). A new seal replaces the old one; Rebrand keeps it. */
export function applyDeckChange(deck: DeckCard[], ids: string[], ch: DeckChange, _seed?: number, _b?: Balance): DeckCard[] {
  return deck.map((c) => {
    if (!ids.includes(c.id) || !changes(c, ch)) return c;
    if (ch.kind === 'rarity') return { ...c, rarity: ch.rarity };
    if (ch.kind === 'seal') return { ...c, seal: ch.seal };
    if (ch.kind === 'filter') return { ...c, filter: ch.filter };
    return { ...c, type: ch.type };
  });
}
