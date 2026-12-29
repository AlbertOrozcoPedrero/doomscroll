// Saves for the e2e flows: npx tsx e2e/make-save.ts [variant] > save.json
//   (none)        a ready-to-shop day-2 save
//   shop          + 200 clout (the shop's own offers and packs)
//   boost-pack    + an open Boost Pack (2 picks): Pets Seen, Food Like, Travel Seen
//   feed-pack     + an open feed pack (2 of 5 new posts)
//   object-pack   + an open object pack whose objects each change a post's category
//   hands         a feed of only pets (no ads: every hand is five of them, all score), with a friend who fires on pets and one who never does;
//                 day 10: one hand doesn't reach the target, so the night goes on after it
import { OBJECTS } from '../src/game/objects';
import { rollObjectPack } from '../src/game/objectPack';
import { newSave } from '../src/game/economy';
import { describeChoice, ensureShop, PACK_MAP } from '../src/game/shop';
import { startingDeck } from '../src/game/deck';
import type { SaveData } from '../src/game/types';

const variant = process.argv[2] ?? '';
const base: SaveData = { ...newSave(11), day: 2, firstNightDone: true };
const withPack = (packId: string, keys: string[], picks: number): SaveData => {
  const s = ensureShop({ ...base, clout: 200 });
  const pack = PACK_MAP[packId];
  return { ...s, openPack: { id: `e2e-${variant}`, pack, choices: keys.map((k) => describeChoice(pack.kind, k, s)), picksLeft: picks, taken: [] } };
};
const withObjects = (): SaveData => {
  const s = ensureShop({ ...base, clout: 200 });
  return { ...s, objectPack: { id: 'e2e-objects', size: '1of3', objects: OBJECTS.filter((o) => o.gives.kind === 'type').slice(0, 3).map((o) => o.id), posts: s.deck.filter((c) => c.type === 'travel').slice(0, 6).map((c) => c.id), used: [], changed: [] } };
};
const feedPack = (): SaveData => {
  const s = ensureShop({ ...base, clout: 200 });
  return { ...s, objectPack: rollObjectPack(s, 'e2e-feed', '2of5', 'posts') };
};
const out =
  variant === 'shop' ? ensureShop({ ...base, clout: 200 })
  : variant === 'boost-pack' ? withPack('category-viral', ['pets:see', 'food:like', 'travel:see'], 2)
  : variant === 'object-pack' ? withObjects()
  : variant === 'feed-pack' ? feedPack()
  : variant === 'hands' ? ensureShop({ ...base, day: 10, friends: ['pets.seen.4', 'travel.seen.4'], deck: startingDeck(11).filter((c) => c.type === 'pets') })
  : base;
console.log(JSON.stringify(out));
