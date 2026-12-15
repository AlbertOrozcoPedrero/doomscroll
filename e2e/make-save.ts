// Saves for the e2e flows: npx tsx e2e/make-save.ts [variant] > save.json
//   (none)        a ready-to-shop day-2 save
//   shop          + 2 friends, a Mystery Pack and an Espresso in the bag, 20 clout; offers: Upgrade Token, Espresso, Friend Request
//   tarot         + 2 friends, a Gold Hour Filter and an Espresso in the bag, an open Edit Pack (2 picks):
//                 Glow Up, Black & White Filter, Hype It
//   tarot-only    + an open Hashtag Pack (1 pick): On Repeat (#relatable), Go Viral
//   boost-pack    + an open Boost Pack (1 pick)
//   friends-pack  + an open Friend Requests pack (1 pick), and your friends bar full
//   hands         a feed of only pets and food (no ads): Seen hands come often (Doubles, Fulls, Pokers)
// (The game has no friends or items yet: these saves use the sample ones, and the flows load them with ?cards=sample.)
import { loadSampleCards } from '../src/game/testing/samples';
loadSampleCards();
import { newSave } from '../src/game/economy';
import { describeChoice, ensureShop, PACK_MAP } from '../src/game/shop';
import { runBalance } from '../src/game/locations';
import { startingDeck } from '../src/game/deck';
import type { SaveData } from '../src/game/types';

const variant = process.argv[2] ?? '';
const base: SaveData = { ...newSave(11), day: 2, firstNightDone: true, dopamine: 99999 } as SaveData;
const withPack = (packId: string, keys: string[], picks: number, o: Partial<SaveData> = {}): SaveData => {
  const s = ensureShop({ ...base, friends: [...base.friends, 'plug', 'cloutchaser'], items: ['filter-goldhour', 'espresso'], ...o });
  const pack = PACK_MAP[packId];
  return { ...s, openPack: { id: `e2e-${variant}`, pack, choices: keys.map((k) => describeChoice(pack.kind, k, s)), picksLeft: picks, taken: [] } };
};
const fixedOffers = (s: SaveData): SaveData => ({
  ...s,
  shop: { ...s.shop!, offers: [{ id: 'oUp', kind: 'items', key: 'upgradetoken', sold: false }, { id: 'oEsp', kind: 'items', key: 'espresso', sold: false }, { id: 'oFr', kind: 'items', key: 'friendrequest', sold: false }] },
});
const slots = runBalance(base).friends.slots;
const full = ['plug', 'cloutchaser', 'snoop', 'insider', 'oracle', 'grandpa', 'algorithm', 'hypebeast'].slice(0, slots - base.friends.length);
const out =
  variant === 'shop' ? fixedOffers(ensureShop({ ...base, friends: [...base.friends, 'plug', 'cloutchaser'], items: ['mysterypack', 'espresso'], clout: 20 }))
  : variant === 'tarot' ? withPack('edits-trending', ['glowup', 'filter-bw', 'hypeit'], 2)
  : variant === 'tarot-only' ? withPack('tags', ['onrepeat', 'goviral'], 1)
  : variant === 'boost-pack' ? withPack('category', ['pets:see', 'food:like', 'travel:see'], 1)
  : variant === 'friends-pack' ? withPack('friends', ['dad', 'gambler', 'stan'], 1, { friends: [...base.friends, ...full] })
  : variant === 'hands' ? ensureShop({ ...base, deck: startingDeck(11).filter((c) => c.type === 'pets' || c.type === 'food') })
  : base;
console.log(JSON.stringify(out));
