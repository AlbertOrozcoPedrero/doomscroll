/**
 * The morning shop, laid out like Balatro's. "Suggested for you" (balance `suggest`): two cards, each a friend you
 * don't have or an object, bought for their price while you have room. "Amazin' offer": one voucher (a subscription,
 * shop.ts currentVoucher: one a round) and two object packs (objectPack.ts), opened
 * at once. You SELL friends and objects from your bar for half.
 *
 * Refresh ("New set") rolls the two suggestions and the two packs again for clout (+1 more each time this morning); the
 * voucher stays. Everything is seeded by the run, the day and how many sets you bought: closing the app doesn't change it.
 */
import { runBalance } from './runBalance';
import { addFriend, addFriendWhy, drawFriends, FRIEND_MAP, friendPool, friendPrice, rollBuzz, sellFriend } from './friends';
import { addObject, addObjectWhy, OBJECT_MAP, LOOSE_OBJECTS, objectPrice, sellObject, objectOdds } from './objects';
import { roundPrice, shopPrice } from './balance';
import { rollObjectPackOffers } from './objectPack';
import { rngFor, weightedPick } from './rng';
import { Buzz, FriendOffer, ObjectOffer, SaveData, ShopState } from './types';
import { tr } from '../i18n';

/** The slot an offer is in (its id ends with it) */
const slotOf = (id: string) => Number(id.slice(id.lastIndexOf('-') + 1));

/** The suggestions: each slot a friend you don't have or an object, weighted by rarity (no repeats). `kept`: the ones there already (For You: only the new slots are rolled) */
export function rollSuggestions(save: SaveData, sets = 0, kept?: { friends: FriendOffer[]; objects: ObjectOffer[] }, first = 0): { friends: FriendOffer[]; objects: ObjectOffer[] } {
  const b = runBalance(save);
  const rng = first ? rngFor(save.seed, 'suggest', save.day, sets, first) : rngFor(save.seed, 'suggest', save.day, sets);
  const friends: FriendOffer[] = [...(kept?.friends ?? [])];
  const objects: ObjectOffer[] = [...(kept?.objects ?? [])];
  const pool = friendPool(save, b).filter((f) => !friends.some((o) => o.friend === f.id));
  const objectPool = LOOSE_OBJECTS.filter((o) => b.objects.weight[o.tier] > 0 && !objects.some((x) => x.object === o.id));
  for (let slot = first; slot < b.suggest.slots && pool.length + objectPool.length; slot++) {
    const kind = weightedPick(rng, ['friend', 'object'] as const, [pool.length ? b.suggest.friend : 0, objectPool.length ? b.suggest.object : 0]);
    if (kind === 'friend') {
      const [f] = drawFriends(save, pool, 1, b, rng);
      const buzz = rollBuzz(save, b, rngFor(save.seed, 'buzz', save.day, sets, slot));
      friends.push({ id: `fr${save.day}-${sets}-${slot}`, friend: f.id, ...(buzz ? { buzz } : {}), sold: false });
    } else {
      const o = weightedPick(rng, objectPool, objectPool.map((p) => objectOdds(p, b)));
      objectPool.splice(objectPool.indexOf(o), 1);
      objects.push({ id: `ob${save.day}-${sets}-${slot}`, object: o.id, sold: false });
    }
  }
  return { friends, objects };
}

/** For You, just bought: its new card joins the ones on offer */
export function withMoreSuggestions(save: SaveData, had: number): SaveData {
  const s = save.shop;
  if (!s?.friends || !s.objects) return save;
  return { ...save, shop: { ...s, ...rollSuggestions(save, s.friendSets ?? 0, { friends: s.friends, objects: s.objects }, had) } };
}

/** What's still on offer in "Suggested for you", slot by slot (`kept`: sold ones that still show: their cards are burning) */
export function suggestions(shop: ShopState | null | undefined, kept: string[] = []): ({ kind: 'friend'; o: FriendOffer } | { kind: 'object'; o: ObjectOffer })[] {
  return [
    ...(shop?.friends ?? []).filter((o) => FRIEND_MAP[o.friend]).map((o) => ({ kind: 'friend' as const, o })),
    ...(shop?.objects ?? []).filter((o) => OBJECT_MAP[o.object]).map((o) => ({ kind: 'object' as const, o })),
  ]
    .filter((x) => !x.o.sold || kept.includes(x.o.id))
    .sort((a, z) => slotOf(a.o.id) - slotOf(z.o.id));
}

/** The shop with its suggestions and packs filled in (a shop from before them gets some) */
export function withFriendStage(save: SaveData, shop: ShopState): ShopState {
  // (a morning from when the shop had two long rows: it gets its two suggestions)
  if (shop.friends && shop.objects && shop.friends.length + shop.objects.length > runBalance(save).suggest.slots) shop = { ...shop, ...rollSuggestions(save, shop.friendSets ?? 0) };
  if (shop.friends && shop.objects && shop.objectPacks) return shop;
  const sets = shop.friendSets ?? 0;
  const objectPacks = shop.objectPacks ?? rollObjectPackOffers(save, sets);
  if (shop.friends) return { ...shop, objects: shop.objects ?? [], objectPacks };
  return { ...shop, ...rollSuggestions(save, 0), objectPacks, friendSets: 0 };
}

/** What a friend costs in the shop (0 in Test mode) */
export function friendCost(save: SaveData, friendId: string, buzz?: Buzz): number {
  const b = runBalance(save);
  const f = FRIEND_MAP[friendId];
  return f ? shopPrice(friendPrice({ ...f, buzz }, b), b) : 0;
}

/** Why this offer can't be added right now (null = it can) */
export function buyFriendWhy(save: SaveData, offerId: string): string | null {
  const o = save.shop?.friends?.find((x) => x.id === offerId);
  if (!o) return tr('Gone');
  if (o.sold) return tr('Added');
  const why = addFriendWhy(save, o.friend, runBalance(save));
  if (why) return why;
  return save.clout < friendCost(save, o.friend, o.buzz) ? tr('Not enough clout') : null;
}

/** ADD: the friend joins the end of your bar and the offer is marked as added */
export function buyFriend(save: SaveData, offerId: string): SaveData {
  if (buyFriendWhy(save, offerId)) return save;
  const o = save.shop!.friends!.find((x) => x.id === offerId)!;
  const next = addFriend({ ...save, clout: save.clout - friendCost(save, o.friend, o.buzz) }, o.friend, runBalance(save), o.buzz);
  return { ...next, shop: { ...next.shop!, friends: next.shop!.friends!.map((x) => (x.id === offerId ? { ...x, sold: true } : x)) } };
}

/** SELL: the friend at `index` of your bar leaves for half its price */
export const sellFriendAt = (save: SaveData, index: number): SaveData => sellFriend(save, index, runBalance(save));

/** The next "New set" price: base, +step for each set already bought this morning (0 on Test) */
export function newSetCost(save: SaveData): number {
  const b = runBalance(save);
  const paid = (save.shop?.friendSets ?? 0) - (b.friends.freeSets ?? 0);
  return paid < 0 ? 0 : shopPrice(roundPrice(b.friends.newSetBase + b.friends.newSetStep * paid, b), b);
}

/** Refresh: pay, and the suggestions (friends you have now are left out) and the packs are rolled again, bought ones too. The voucher stays. */
export function newFriendSet(save: SaveData): SaveData {
  if (!save.shop) return save;
  const cost = newSetCost(save);
  if (save.clout < cost) return save;
  const sets = (save.shop.friendSets ?? 0) + 1;
  const paid = { ...save, clout: save.clout - cost };
  return { ...paid, shop: { ...save.shop, ...rollSuggestions(paid, sets), objectPacks: rollObjectPackOffers(paid, sets), friendSets: sets } };
}

// ——— objects ———

/** What an object costs in the shop (0 in Test mode) */
export function objectCost(save: SaveData, objectId: string): number {
  const b = runBalance(save);
  const o = OBJECT_MAP[objectId];
  return o ? shopPrice(objectPrice(o, b), b) : 0;
}

/** Why this object offer can't be bought right now (null = it can) */
export function buyObjectWhy(save: SaveData, offerId: string): string | null {
  const o = save.shop?.objects?.find((x) => x.id === offerId);
  if (!o) return tr('Gone');
  if (o.sold) return tr('Bought');
  const why = addObjectWhy(save, o.object, runBalance(save));
  if (why) return why;
  return save.clout < objectCost(save, o.object) ? tr('Not enough clout') : null;
}

/** BUY: the object joins the end of your objects and the offer is marked as bought */
export function buyObject(save: SaveData, offerId: string): SaveData {
  if (buyObjectWhy(save, offerId)) return save;
  const o = save.shop!.objects!.find((x) => x.id === offerId)!;
  const next = addObject({ ...save, clout: save.clout - objectCost(save, o.object) }, o.object, runBalance(save));
  return { ...next, shop: { ...next.shop!, objects: next.shop!.objects!.map((x) => (x.id === offerId ? { ...x, sold: true } : x)) } };
}

/** SELL: the object at `index` of your bar goes for half its price */
export const sellObjectAt = (save: SaveData, index: number): SaveData => sellObject(save, index, runBalance(save));
