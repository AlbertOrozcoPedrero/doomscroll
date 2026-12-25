/**
 * The morning shop's stage 2, Gift: one of the girls brings wrapped boxes (balance `gift.boxes`, 3). Each holds
 * a friend's effect (filter, rarity or hashtag) on HER category's posts only, or her category's own friend, for
 * your NEXT night only: a buff, not a friend, and nothing the Friends stage sells. Open one for free; each more
 * costs clout (base, then +step each time this morning).
 *
 * What's inside is rolled with the morning (seeded: closing the app changes nothing). Different effects in each
 * box, weighted by rarity like the Friends stage.
 */
import { runBalance } from './locations';
import { FRIEND_MAP, FRIENDS, isLayerFriend } from './friends';
import { roundPrice } from './balance';
import { rngFor, weightedPick } from './rng';
import { GiftState, SaveData, TypeId } from './types';

/**
 * The girls who bring the gifts: each works for a category (the posts she's in). Their cut-outs are
 * assets/girls/<id>.png (scripts/girl-cutouts.ts). Add a girl here as her pictures are made.
 */
export const GIFT_GIRLS = [
  { id: 'freya', name: 'Freya', handle: 'freya.lifts', category: 'fitness' },
  { id: 'kaede', name: 'Kaede', handle: 'kaede.captain', category: 'fitness' },
  { id: 'rin', name: 'Rin', handle: 'rin.zen', category: 'fitness' },
  { id: 'nia', name: 'Nia', handle: 'nia.trustme', category: 'fitness' },
  { id: 'hana', name: 'Hana', handle: 'hana.naps', category: 'pets' },
  { id: 'yara', name: 'Yara', handle: 'yara.squeaks', category: 'pets' },
  { id: 'pip', name: 'Pip', handle: 'pip.tweets', category: 'pets' },
  { id: 'sol', name: 'Sol', handle: 'sol.trains', category: 'pets' },
  { id: 'marisol', name: 'Marisol', handle: 'marisol.swims', category: 'travel' },
  { id: 'lena', name: 'Lena', handle: 'lena.hikes', category: 'travel' },
  { id: 'juno', name: 'Juno', handle: 'juno.snaps', category: 'travel' },
  { id: 'priya', name: 'Priya', handle: 'priya.sketches', category: 'travel' },
  { id: 'mei', name: 'Mei', handle: 'mei.after.dark', category: 'food' },
  { id: 'bianca', name: 'Bianca', handle: 'bianca.cooks', category: 'food' },
  { id: 'lulu', name: 'Lulu', handle: 'lulu.eats.cake', category: 'food' },
  { id: 'ama', name: 'Ama', handle: 'ama.pours', category: 'food' },
] as const satisfies readonly { id: string; name: string; handle: string; category: TypeId }[];
export type GiftGirl = (typeof GIFT_GIRLS)[number]['id'];

/** This morning's boxes */
export function rollGift(save: SaveData): GiftState {
  const b = runBalance(save);
  const rng = rngFor(save.seed, 'gift', save.day);
  const girl = giftGirl(save);
  // her category's own friend, and every effect that isn't another category's
  const pool = FRIENDS.filter((f) => isLayerFriend(f) && b.friends.weight[f.rarity] > 0 && (f.target.kind !== 'type' || f.target.id === girl.category));
  const boxes = [];
  while (boxes.length < b.gift.boxes && pool.length) {
    const f = weightedPick(rng, pool, pool.map((p) => b.friends.weight[p.rarity]));
    pool.splice(pool.indexOf(f), 1);
    boxes.push({ id: `gift${save.day}-${boxes.length}`, friend: f.id, type: girl.category, opened: false });
  }
  return { boxes, opened: 0 };
}

/** The shop with its gift filled in (a shop from before the gift gets one) */
export const withGift = <S extends SaveData>(save: S): S =>
  !save.shop || save.shop.gift ? save : { ...save, shop: { ...save.shop, gift: rollGift(save) } };

/** What opening the next box costs: 0 for the first, then base, base + step… (0 on the Test difficulty) */
export function giftCost(save: SaveData): number {
  const b = runBalance(save);
  const opened = save.shop?.gift?.opened ?? 0;
  if (opened === 0 || b.shop.free) return 0;
  return roundPrice(b.gift.extraBase + b.gift.extraStep * (opened - 1), b);
}

/** Why this box can't be opened (null = it can) */
export function openGiftWhy(save: SaveData, boxId: string): string | null {
  const box = save.shop?.gift?.boxes.find((x) => x.id === boxId);
  if (!box) return 'Gone';
  if (box.opened) return 'Opened';
  return save.clout < giftCost(save) ? 'Not enough clout' : null;
}

/** Open a box: pay (the first is free), and its friend's effect waits for your next night */
export function openGift(save: SaveData, boxId: string): SaveData {
  if (openGiftWhy(save, boxId)) return save;
  const gift = save.shop!.gift!;
  const box = gift.boxes.find((x) => x.id === boxId)!;
  const f = FRIEND_MAP[box.friend];
  return {
    ...save,
    clout: save.clout - giftCost(save),
    nextNightBuffs: [...save.nextNightBuffs, { source: `🎁 ${f.emoji} gift`, friend: f.id, ...(f.target.kind !== 'type' ? { onlyType: box.type } : {}) }],
    shop: { ...save.shop!, gift: { ...gift, opened: gift.opened + 1, boxes: gift.boxes.map((x) => (x.id === boxId ? { ...x, opened: true } : x)) } },
  };
}

/** Which of her pictures she sends as this morning's selfie (index into her `count` pictures) */
export const giftSelfie = (save: Pick<SaveData, 'seed' | 'day'>, count: number) => (count ? Math.floor(rngFor(save.seed, 'selfie', save.day)() * count) : -1);

/** Answer her "good morning" (one of 3; they all lead to the same chat): she then sends her selfie and the gifts */
export function replyGift(save: SaveData, reply: number): SaveData {
  const gift = save.shop?.gift;
  if (!gift || gift.reply !== undefined) return save;
  return { ...save, shop: { ...save.shop!, gift: { ...gift, reply } } };
}

/** Like her selfie (a double tap): just for her, no effect */
export function likeGift(save: SaveData): SaveData {
  const gift = save.shop?.gift;
  if (!gift || gift.liked) return save;
  return { ...save, shop: { ...save.shop!, gift: { ...gift, liked: true } } };
}

/** Her unread messages: 1 until you've answered her */
export const giftUnread = (save: SaveData) => (save.shop?.gift && save.shop.gift.reply === undefined ? 1 : 0);

/** Who brings this morning's gifts (one girl, by the day) */
export const giftGirl = (save: Pick<SaveData, 'day'>) => GIFT_GIRLS[save.day % GIFT_GIRLS.length];
