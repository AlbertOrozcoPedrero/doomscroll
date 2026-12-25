/**
 * The morning shop comes in stages. Stage 1, Friends: a set of random friends (balance `friends.offers`, 5) you
 * don't have yet, as a list. ADD one for its price (if your bar has room); SELL one of yours from the bar for
 * half. "New set" rolls a fresh set for clout (+1 more each time this morning). Then on to the shop (stage 2).
 *
 * The same stage has a second row, "Amazin' offer": objects (objects.ts, balance `objects.offers`, 3), bought for
 * their price while you have room, and an object pack (objectPack.ts), opened at once. "New set" rolls them all again.
 *
 * The set is seeded by the run, the day and how many sets you bought: closing the app doesn't change it.
 */
import { runBalance } from './locations';
import { addFriend, addFriendWhy, FRIEND_MAP, friendPrice, FRIENDS, sellFriend } from './friends';
import { addObject, addObjectWhy, OBJECT_MAP, LOOSE_OBJECTS, objectPrice, sellObject, objectOdds } from './objects';
import { roundPrice } from './balance';
import { rollObjectPackOffers } from './objectPack';
import { rngFor, weightedPick } from './rng';
import { FriendOffer, ObjectOffer, SaveData, ShopStage, ShopState } from './types';

/** A set of friends you don't have, weighted by rarity (no repeats) */
export function rollFriendOffers(save: SaveData, sets = 0): FriendOffer[] {
  const b = runBalance(save);
  const rng = rngFor(save.seed, 'friends', save.day, sets);
  const pool = FRIENDS.filter((f) => !save.friends.includes(f.id) && b.friends.weight[f.rarity] > 0);
  const out: FriendOffer[] = [];
  while (out.length < b.friends.offers && pool.length) {
    const f = weightedPick(rng, pool, pool.map((p) => b.friends.weight[p.rarity]));
    pool.splice(pool.indexOf(f), 1);
    out.push({ id: `fr${save.day}-${sets}-${out.length}`, friend: f.id, sold: false });
  }
  return out;
}

/** A row of different objects, weighted by tier (you can buy one you already hold) */
export function rollObjectOffers(save: SaveData, sets = 0): ObjectOffer[] {
  const b = runBalance(save);
  const rng = rngFor(save.seed, 'objects', save.day, sets);
  const pool = LOOSE_OBJECTS.filter((o) => b.objects.weight[o.tier] > 0);
  const out: ObjectOffer[] = [];
  while (out.length < b.objects.offers && pool.length) {
    const o = weightedPick(rng, pool, pool.map((p) => objectOdds(p, b)));
    pool.splice(pool.indexOf(o), 1);
    out.push({ id: `ob${save.day}-${sets}-${out.length}`, object: o.id, sold: false });
  }
  return out;
}

/** The shop with its Friends stage filled in (a shop from before the stages gets one; one from before objects, its row) */
export function withFriendStage(save: SaveData, shop: ShopState): ShopState {
  if (shop.friends && shop.objects && shop.objectPacks) return shop;
  const sets = shop.friendSets ?? 0;
  if (shop.friends)
    return { ...shop, objects: shop.objects ?? rollObjectOffers(save, sets), objectPacks: shop.objectPacks ?? rollObjectPackOffers(save, sets) };
  return { ...shop, friends: rollFriendOffers(save, 0), objects: rollObjectOffers(save, 0), objectPacks: rollObjectPackOffers(save, 0), friendSets: 0, stage: 'friends' };
}

export const shopStage = (save: Pick<SaveData, 'shop'>): ShopStage => save.shop?.stage ?? 'friends';

export function setShopStage(save: SaveData, stage: ShopStage): SaveData {
  if (!save.shop || shopStage(save) === stage) return save;
  return { ...save, shop: { ...save.shop, stage } };
}

/** What a friend costs in the shop (0 on the Test difficulty) */
export function friendCost(save: SaveData, friendId: string): number {
  const b = runBalance(save);
  const f = FRIEND_MAP[friendId];
  return !f || b.shop.free ? 0 : friendPrice(f, b);
}

/** Why this offer can't be added right now (null = it can) */
export function buyFriendWhy(save: SaveData, offerId: string): string | null {
  const o = save.shop?.friends?.find((x) => x.id === offerId);
  if (!o) return 'Gone';
  if (o.sold) return 'Added';
  const why = addFriendWhy(save, o.friend, runBalance(save));
  if (why) return why;
  return save.clout < friendCost(save, o.friend) ? 'Not enough clout' : null;
}

/** ADD: the friend joins the end of your bar and the offer is marked as added */
export function buyFriend(save: SaveData, offerId: string): SaveData {
  if (buyFriendWhy(save, offerId)) return save;
  const o = save.shop!.friends!.find((x) => x.id === offerId)!;
  const next = addFriend({ ...save, clout: save.clout - friendCost(save, o.friend) }, o.friend, runBalance(save));
  return { ...next, shop: { ...next.shop!, friends: next.shop!.friends!.map((x) => (x.id === offerId ? { ...x, sold: true } : x)) } };
}

/** SELL: the friend at `index` of your bar leaves for half its price */
export const sellFriendAt = (save: SaveData, index: number): SaveData => sellFriend(save, index, runBalance(save));

/** The next "New set" price: base, +step for each set already bought this morning (0 on Test) */
export function newSetCost(save: SaveData): number {
  const b = runBalance(save);
  if (b.shop.free) return 0;
  const paid = (save.shop?.friendSets ?? 0) - (b.friends.freeSets ?? 0);
  return paid < 0 ? 0 : roundPrice(b.friends.newSetBase + b.friends.newSetStep * paid, b);
}

/** "New set": pay, and the offers are rolled again (friends you have now are left out) */
export function newFriendSet(save: SaveData): SaveData {
  if (!save.shop) return save;
  const cost = newSetCost(save);
  if (save.clout < cost) return save;
  const sets = (save.shop.friendSets ?? 0) + 1;
  const paid = { ...save, clout: save.clout - cost };
  return { ...paid, shop: { ...save.shop, friends: rollFriendOffers(paid, sets), objects: rollObjectOffers(paid, sets), objectPacks: rollObjectPackOffers(paid, sets), friendSets: sets } };
}

// ——— the "Amazin' offer" row: objects ———

/** What an object costs in the shop (0 on the Test difficulty) */
export function objectCost(save: SaveData, objectId: string): number {
  const b = runBalance(save);
  const o = OBJECT_MAP[objectId];
  return !o || b.shop.free ? 0 : objectPrice(o, b);
}

/** Why this object offer can't be bought right now (null = it can) */
export function buyObjectWhy(save: SaveData, offerId: string): string | null {
  const o = save.shop?.objects?.find((x) => x.id === offerId);
  if (!o) return 'Gone';
  if (o.sold) return 'Bought';
  const why = addObjectWhy(save, o.object, runBalance(save));
  if (why) return why;
  return save.clout < objectCost(save, o.object) ? 'Not enough clout' : null;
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
