/**
 * The deck (Balatro style): your feed is a fixed set of posts instead of random rolls.
 *
 *   - 4 suits (pets, fitness, food, travel) × balance.deck.perSuit identical posts, + balance.deck.ads ads.
 *     Every post starts common; only items make them rare / viral or change their category (tarot style).
 *   - A card is only what the post IS (category, rarity, flavour tags). Everything else (channel, caption,
 *     values, the combo on its like) is rolled when it's shown, as before.
 *   - Every night the deck is shuffled with the night's seed and dealt in order; if the night outlasts it,
 *     it's reshuffled and dealt again (loop 1, 2…). The first post of a night is never an ad.
 *   - Random interruptions (app promos, playable ads) take their own feed slots, outside the deck.
 *   - Tags are flavour only: nothing reads them.
 */
import { Balance, BASE } from './balance';
import { TYPE_MAP, tagsForType } from './content';
import { randInt, Rng, rngFor, weightedPick } from './rng';
import { DeckCard, NightState, Rarity, TagId, TypeId } from './types';

/** The deck's suits, in display order */
export const SUITS: TypeId[] = ['pets', 'fitness', 'food', 'travel'];
export const isSuit = (t: TypeId) => SUITS.includes(t);

/** 0..b.tags.max flavour tags for a post of this category (the category's own tag weighs most) */
export function rollTags(rng: Rng, type: TypeId, b: Balance = BASE): TagId[] {
  const def = TYPE_MAP[type];
  if (!def || type === 'ads') return [];
  const n = randInt(rng, b.tags.min, b.tags.max);
  const pool = tagsForType(type);
  const tw = b.tags.weights;
  const weights = pool.map((t) => (t === def.ownTag ? tw.own : def.sharedTags.includes(t) ? tw.shared : tw.universal));
  const out: TagId[] = [];
  for (let i = 0; i < n * 4 && out.length < n; i++) {
    const t = weightedPick(rng, pool, weights);
    if (!out.includes(t)) out.push(t);
  }
  return out;
}

/** A run's starting deck: perSuit common posts of each suit, then the ads. Same seed, same deck. */
export function startingDeck(seed: number, b: Balance = BASE): DeckCard[] {
  const out: DeckCard[] = [];
  for (const type of SUITS) {
    for (let i = 0; i < b.deck.perSuit; i++) {
      const id = `${type}-${i}`;
      out.push({ id, type, rarity: 'common', tags: rollTags(rngFor(seed, 'deck-tags', id), type, b) });
    }
  }
  for (let i = 0; i < b.deck.ads; i++) out.push({ id: `ads-${i}`, type: 'ads', rarity: 'common', tags: [] });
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

/** Feed slots that are random interruptions (app promos, playable ads): they don't deal a card */
export const isInterruption = (n: Pick<NightState, 'appAdSlots'> & Partial<Pick<NightState, 'playableSlots'>>, j: number) =>
  j > 0 && (n.appAdSlots.includes(j) || !!n.playableSlots?.includes(j));

/** How many cards were dealt before feed slot `j` (interruption slots don't count) */
export function deckPosition(n: Pick<NightState, 'appAdSlots'> & Partial<Pick<NightState, 'playableSlots'>>, j: number): number {
  let k = j;
  for (const s of new Set([...n.appAdSlots, ...(n.playableSlots ?? [])])) if (s > 0 && s < j) k--;
  return k;
}

/** The card dealt on feed slot `j` tonight (null: no deck, or the slot is an interruption) */
export function deckCardAt(n: Pick<NightState, 'seed' | 'appAdSlots'> & Partial<Pick<NightState, 'playableSlots' | 'deck'>>, j: number): DeckCard | null {
  const deck = n.deck;
  if (!deck?.length || isInterruption(n, j)) return null;
  const k = deckPosition(n, j);
  const loop = Math.floor(k / deck.length);
  return deck[deckOrder(deck, n.seed, loop)[k % deck.length]];
}

/** The deck by suit (ads last): for the deck view */
export function deckBySuit(deck: DeckCard[]): { type: TypeId; cards: DeckCard[] }[] {
  const types = [...SUITS, ...[...new Set(deck.map((c) => c.type))].filter((t) => !SUITS.includes(t) && t !== 'ads'), 'ads' as TypeId];
  return types.map((type) => ({ type, cards: deck.filter((c) => c.type === type) })).filter((g) => g.cards.length > 0);
}

/** How many cards of each rarity (ads not counted) */
export function deckRarities(deck: DeckCard[]): Record<Rarity, number> {
  const out: Record<Rarity, number> = { common: 0, rare: 0, trending: 0, viral: 0 };
  for (const c of deck) if (c.type !== 'ads') out[c.rarity]++;
  return out;
}

// ---------- tarot-style items: change cards of the deck ----------

/** What a deck item does to the cards you pick: make them rare / viral, or change their category */
export type DeckChange = { kind: 'rarity'; rarity: Rarity } | { kind: 'type'; type: TypeId };

const RANK: Record<Rarity, number> = { common: 0, rare: 1, trending: 2, viral: 3 };

/** Would this change do anything to the card? (never a downgrade: Glow Up on a viral post does nothing) */
export function changes(card: DeckCard, ch: DeckChange): boolean {
  if (card.type === 'ads') return false;
  return ch.kind === 'rarity' ? RANK[ch.rarity] > RANK[card.rarity] : ch.type !== card.type;
}

/** `count` different random posts from the deck (never ads), for a deck item's pick. Deterministic. */
export function deckChoices(deck: DeckCard[], rng: Rng, count: number): string[] {
  const pool = deck.filter((c) => c.type !== 'ads').map((c) => c.id);
  const out: string[] = [];
  while (out.length < count && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

/** Applies a deck item's change to the picked cards (cards it wouldn't change stay as they are). */
export function applyDeckChange(deck: DeckCard[], ids: string[], ch: DeckChange, seed: number, b: Balance = BASE): DeckCard[] {
  return deck.map((c) => {
    if (!ids.includes(c.id) || !changes(c, ch)) return c;
    if (ch.kind === 'rarity') return { ...c, rarity: ch.rarity };
    // a new category: new flavour tags that fit it
    return { ...c, type: ch.type, tags: rollTags(rngFor(seed, 'rebrand', c.id, ch.type), ch.type, b) };
  });
}
