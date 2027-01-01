// Saves for the e2e flows: npx tsx e2e/make-save.ts [variant] > save.json
//   (none)        a ready-to-shop day-2 save
//   shop          + 200 clout
//   feed-pack     + an open feed pack (2 of 5 new posts)
//   object-pack   + an open object pack whose objects each change a post's category
//   hands         a feed of only pets (no ads: every hand is five of them, all score), with a friend who fires on pets and one who never does;
//                 day 10: one hand doesn't reach the target, so the night goes on after it
//   last-like     a target under way with 5 likes left: Pets, Travel, Pets, Food, then your ex; too high to reach
import { startNight } from '../src/game/engine';
import { GUIDED_DAY, GUIDED_SEED, guidedDeck } from '../src/game/guidedRun';
import { gameVersion } from '../src/game/record';
import { OBJECTS } from '../src/game/objects';
import { rollObjectPack } from '../src/game/objectPack';
import { newSave } from '../src/game/economy';
import { ensureShop } from '../src/game/shop';
import { startingDeck } from '../src/game/deck';
import type { SaveData } from '../src/game/types';

const variant = process.argv[2] ?? '';
const base: SaveData = { ...newSave(11), day: 2, firstNightDone: true };
const withObjects = (): SaveData => {
  const s = ensureShop({ ...base, clout: 200 });
  return { ...s, objectPack: { id: 'e2e-objects', size: '1of3', objects: OBJECTS.filter((o) => o.gives.kind === 'type').slice(0, 3).map((o) => o.id), posts: s.deck.filter((c) => c.type === 'travel').slice(0, 6).map((c) => c.id), used: [], changed: [] } };
};
const feedPack = (): SaveData => {
  const s = ensureShop({ ...base, clout: 200 });
  return { ...s, objectPack: rollObjectPack(s, 'e2e-feed', '2of5', 'posts') };
};
const lastLike = () => {
  const s = { ...newSave(GUIDED_SEED), day: GUIDED_DAY, firstNightDone: true, deck: guidedDeck(GUIDED_SEED)! };
  return { ...s, tonight: { v: gameVersion(), phase: 'playing', night: { ...startNight(s), likesLeft: 5, target: 100000 } } };
};
const out =
  variant === 'shop' ? ensureShop({ ...base, clout: 200 })
  : variant === 'object-pack' ? withObjects()
  : variant === 'feed-pack' ? feedPack()
  : variant === 'hands' ? ensureShop({ ...base, day: 10, friends: ['pets.seen.4', 'travel.seen.4'], deck: startingDeck(11).filter((c) => c.type === 'pets') })
  : variant === 'last-like' ? lastLike()
  : base;
console.log(JSON.stringify(out));
