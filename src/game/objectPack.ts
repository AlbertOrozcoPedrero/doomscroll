/**
 * Object packs: Balatro's Arcana packs. A pack is not an object: it never takes a slot in your bar. Bought in the
 * shop's "Amazin' offer" row, it opens at once and shows a few random objects (objects.ts) and posts drawn from
 * your feed (your deck's cards). Pick an object and the posts to use it on, in any order; Use changes those posts'
 * deck cards for the rest of the run, like an object used at night.
 *
 * Sizes (balance `objects.packs.sizes`): use 1 of 3 objects, 1 of 5 or 2 of 5. With a pick left the pack stays
 * open for the next one. Skip closes it at any time.
 *
 * How many posts one object can change at once depends on what it gives (balance `objects.maxPosts`): a category
 * up to 3, a filter up to 2, a hashtag or a rarity 1. At night it's as many (the post on screen, then the next good ones).
 *
 * make.delete takes its posts out of your feed (1, as at night). Your own objects (your bar shows on the pack's screen) can
 * be used on the pack's posts too, with the same limits: they spend themselves, not the pack's picks.
 *
 * Pictures: a plain post that gets its first layer gets a picture of its own (the first one of next night's pile
 * no other post keeps) and keeps it, like at night (postArt.ts keepPic); a post that changes category gets one of
 * its new category (restickDeck). Ads have no pictures.
 *
 * There are 5 kinds (balance `objects.packs.kinds`), all opened the same way:
 *   objects   the objects the shop's row has too, and posts from your feed
 *   hands     (Balatro's Celestial packs) a level for a kind of hand each; no posts
 *   dark      (Balatro's Spectral packs) rarer: strong objects found nowhere else, most with a price
 *   friends   (Balatro's Buffoon packs) friends to follow, picked by following them: no posts; one can come Hyped, Trending or Viral
 *   posts     (Balatro's Standard packs) new posts to add to your feed: any category, 5 to 50 dopamine, some with a rarity, a filter or a hashtag
 *
 * What's drawn is seeded by the run, the day and the offer: closing the app doesn't change it.
 */
import { shopPrice } from './balance';
import type { Balance } from './balance';
import { randomPost } from './deck';
import { runBalance } from './runBalance';
import { addFriend, addFriendWhy, drawFriends, friendPool, rollBuzz } from './friends';
import { countUse, giveCard, LOOSE_OBJECTS, needsNoPost, OBJECT_MAP, ObjectDef, ObjectGives, objectLabel, OBJECTS, objectText, postHas, resolveGives, runText, objectOdds, typeBonusText, useUp } from './objects';
import { HAND_ALIAS, mostMade } from './hands';
import { copyCard, packUse, runUse, runUseWhy } from './objectUse';
import { keepPic, planNightArt, restickDeck } from './postArt';
import { nightSeed, rngFor, weightedPick } from './rng';
import { DeckCard, NightArt, ObjectPackKind, ObjectPackOffer, ObjectPackSize, OpenObjectPack, SaveData } from './types';
import { tr } from '../i18n';

export const PACK_SIZES: ObjectPackSize[] = ['1of3', '1of5', '2of5'];
export const OBJECT_PACK_KINDS: ObjectPackKind[] = ['objects', 'hands', 'dark', 'friends', 'posts'];
/** What each kind is called, what its objects are for ("Use 1 of 3 objects …"), and its packet's colours */
export const PACK_KINDS: Record<ObjectPackKind, { name: string; on: string; colors: [string, string, string] }> = {
  objects: { name: tr('Object pack'), on: tr('on posts from your feed'), colors: ['#ffe08a', '#ff7eb3', '#9d7bff'] },
  hands: { name: tr('Algorithm pack'), on: '', colors: ['#a8f0ff', '#6ab7ff', '#7b8cff'] },
  dark: { name: tr('Dark web pack'), on: tr('found nowhere else'), colors: ['#8dffb0', '#4fbf8a', '#9a86c9'] },
  friends: { name: tr('Friend pack'), on: '', colors: ['#ffd0a8', '#ff8f7a', '#ff5f9e'] },
  posts: { name: tr('Feed pack'), on: '', colors: ['#a6fff0', '#3fd9c4', '#1fa7b8'] },
};
/** What a kind of pack lets you do; `of`: how many of how many ("1 of 3") */
export const packText = (kind: ObjectPackKind, of: string) => (kind === 'friends' ? tr`Follow ${of} friends` : kind === 'posts' ? tr`Add ${of} posts to your feed` : kind === 'hands' ? tr`Pick ${of} kinds of hit to level up` : tr`Use ${of} objects ${PACK_KINDS[kind].on}`);
export const packKind = (p: { kind?: ObjectPackKind }): ObjectPackKind => p.kind ?? 'objects';
/** The objects a kind of pack can hold (a friend pack, a feed pack: none) */
export const packPool = (kind: ObjectPackKind, b: Balance): ObjectDef[] => (kind === 'objects' ? LOOSE_OBJECTS : OBJECTS.filter((o) => o.only === kind)).filter((o) => b.objects.weight[o.tier] > 0);

/** A size's rules: how many objects you can use, out of how many, its price */
export const packSize = (size: ObjectPackSize, b: Balance) => b.objects.packs.sizes[size];

/** How many posts this object can change at once (0: it takes none) */
export const maxPosts = (o: Pick<ObjectDef, 'gives'>, b: Balance) => {
  const k = o.gives.kind;
  return k === 'level' || k === 'run' || k === 'pack' ? 0 : b.objects.maxPosts[k];
};

/** The most posts any object can change at once (how many you can pick before picking an object) */
export const mostPosts = (b: Balance) => Math.max(...Object.values(b.objects.maxPosts));

/** What a pack costs (0 in Test mode) */
export function objectPackCost(save: SaveData, size: ObjectPackSize, kind: ObjectPackKind = 'objects'): number {
  const b = runBalance(save);
  return shopPrice(packSize(size, b).price + (b.objects.packs.more[kind] ?? 0), b);
}

// ——— the shop row ———

/** The packs on offer, sizes weighted */
export function rollObjectPackOffers(save: SaveData, sets = 0): ObjectPackOffer[] {
  const b = runBalance(save);
  const rng = rngFor(save.seed, 'objectPacks', save.day, sets);
  const sizes = PACK_SIZES.filter((s) => packSize(s, b).weight > 0);
  if (!sizes.length) return [];
  return Array.from({ length: b.objects.packs.offers }, (_, i) => {
    const size = weightedPick(rng, sizes, sizes.map((s) => packSize(s, b).weight));
    const rolled = weightedPick(rng, OBJECT_PACK_KINDS, OBJECT_PACK_KINDS.map((k) => b.objects.packs.kinds[k]));
    const kind = i === 0 ? b.objects.packs.always ?? rolled : rolled;
    return { id: `op${save.day}-${sets}-${i}`, size, ...(kind !== 'objects' ? { kind } : {}), sold: false };
  });
}

/** Why this pack can't be bought right now (null = it can) */
export function buyObjectPackWhy(save: SaveData, offerId: string): string | null {
  const o = save.shop?.objectPacks?.find((x) => x.id === offerId);
  if (!o) return tr('Gone');
  if (o.sold) return tr('Opened');
  if (save.objectPack) return tr('Finish the open pack');
  if (!(save.deck ?? []).length) return tr('Your feed is empty');
  return save.clout < objectPackCost(save, o.size, o.kind) ? tr('Not enough clout') : null;
}

/** The pack's objects (different ones, tiers weighted) and the posts it draws from your feed */
export function rollObjectPack(save: SaveData, offerId: string, size: ObjectPackSize, kind: ObjectPackKind = 'objects'): OpenObjectPack {
  const b = runBalance(save);
  const rng = rngFor(save.seed, 'objectPack', save.day, offerId);
  if (kind === 'friends') {
    // (not the ones on offer next to it)
    const near = new Set((save.shop?.friends ?? []).filter((o) => !o.sold).map((o) => o.friend));
    const ids = drawFriends(save, friendPool(save, b).filter((f) => !near.has(f.id)), packSize(size, b).objects, b, rng).map((f) => f.id);
    const buzz = Object.fromEntries(ids.flatMap((id) => { const x = rollBuzz(save, b, rng); return x ? [[id, x]] : []; }));
    return { id: offerId, size, kind, objects: ids, buzz, posts: [], used: [], changed: [] };
  }
  if (kind === 'posts') {
    const deck = save.deck ?? [];
    const cards: DeckCard[] = [];
    for (let i = 0; i < packSize(size, b).objects; i++) cards.push(copyCard(deck, { id: '', ...randomPost(rng, b) }, cards));
    // (each with a picture of its own, from next night's piles)
    const shown = restickDeck(deck, [...deck, ...cards], planNightArt(nightSeed(save.seed, save.day))).slice(deck.length);
    return { id: offerId, size, kind, objects: shown.map((c) => c.id), cards: shown, posts: [], used: [], changed: [] };
  }
  const pool = packPool(kind, b);
  const objects: string[] = [];
  while (objects.length < packSize(size, b).objects && pool.length) {
    const o = weightedPick(rng, pool, pool.map((p) => objectOdds(p, b)));
    pool.splice(pool.indexOf(o), 1);
    objects.push(o.id);
  }
  // (Analytics: your most made hit is always one of them)
  const most = kind === 'hands' && save.upgrades.analytics ? mostMade(save) : undefined;
  const its = most && `level.${HAND_ALIAS[most]}`;
  if (its && !objects.includes(its)) objects[Math.floor(rng() * objects.length)] = its;
  const cards = (save.deck ?? []).map((c) => c.id);
  const posts: string[] = [];
  while (kind !== 'hands' && posts.length < b.objects.packs.posts && cards.length) posts.push(cards.splice(Math.floor(rng() * cards.length), 1)[0]);
  return { id: offerId, size, ...(kind !== 'objects' ? { kind } : {}), objects, posts, used: [], changed: [] };
}

/** BUY: pay, and the pack opens (save.objectPack) */
export function buyObjectPack(save: SaveData, offerId: string): SaveData {
  if (buyObjectPackWhy(save, offerId)) return save;
  const o = save.shop!.objectPacks!.find((x) => x.id === offerId)!;
  return {
    ...save,
    clout: save.clout - objectPackCost(save, o.size, o.kind),
    shop: { ...save.shop!, objectPacks: save.shop!.objectPacks!.map((x) => (x.id === offerId ? { ...x, sold: true } : x)) },
    objectPack: rollObjectPack(save, offerId, o.size, packKind(o)),
  };
}

// ——— the open pack ———

/** How many more objects you can use from the open pack */
export function picksLeft(save: SaveData): number {
  const p = save.objectPack;
  return p ? Math.max(0, packSize(p.size, runBalance(save)).picks - p.used.length) : 0;
}

/** The open pack's posts: their deck cards, in the order shown (cards no longer in your feed are left out) */
export function packPosts(save: SaveData): DeckCard[] {
  const deck = save.deck ?? [];
  return (save.objectPack?.posts ?? []).map((id) => deck.find((c) => c.id === id)).filter((c): c is DeckCard => !!c);
}

/** Why this object can't change these posts of the open pack (null = it can): the post limits, the posts */
function postsWhy(save: SaveData, o: ObjectDef, postIds: string[], own = false): string | null {
  if (needsNoPost(o.gives)) {
    if (o.gives.kind === 'pack' && !packPosts(save).length) return tr('No posts here');
    return runUseWhy(save, o.gives, own);
  }
  if (!postIds.length) return packPosts(save).length ? tr('Pick a post') : tr('No posts here');
  const max = maxPosts(o, runBalance(save));
  if (postIds.length > max) return tr`${objectLabel(o)} takes ${max === 1 ? tr('1 post') : tr`up to ${max}`}`;
  const cards = packPosts(save);
  const picked = postIds.map((id) => cards.find((c) => c.id === id));
  if (picked.some((c) => !c) || new Set(postIds).size !== postIds.length) return tr('Not in this pack');
  // a bad post can't be turned into a good one (deleting it is fine)
  if ((o.gives.kind === 'type' || o.gives.kind === 'layer' || o.gives.kind === 'bonus' || o.gives.kind === 'copy') && picked.some((c) => c!.type === 'ads')) return tr('Not on a bad post');
  if (o.gives.kind === 'delete' && (save.deck ?? []).length - postIds.length < 1) return tr('Your feed needs a post');
  if (picked.every((c) => postHas(o.gives, c!))) return postIds.length === 1 ? tr('It has that already') : tr('They have that already');
  return null;
}

/** Why the object at `index` of the open pack can't be used on these posts (null = it can) */
export function applyPackWhy(save: SaveData, index: number, postIds: string[]): string | null {
  const p = save.objectPack;
  if (!p) return tr('No open pack');
  if (picksLeft(save) <= 0) return tr('All used');
  if (p.used.includes(index)) return tr('Used');
  if (p.kind === 'friends') return addFriendWhy(save, p.objects[index], runBalance(save));
  if (p.kind === 'posts') return p.cards?.[index] ? null : tr('Pick a post');
  const o = OBJECT_MAP[p.objects[index]];
  if (!o) return tr('Pick an object');
  return postsWhy(save, o, postIds);
}

/**
 * Why the object at `index` of your bar can't be used now (null = it can): in the shop, the ones that need no post; in
 * an open pack, on these posts of it too. One of yours spends itself, not the pack's picks.
 */
export function applyOwnedWhy(save: SaveData, index: number, postIds: string[]): string | null {
  const o = OBJECT_MAP[(save.objects ?? [])[index]];
  if (!o) return tr('Pick an object');
  return postsWhy(save, o, save.objectPack ? postIds : [], true);
}

/** The first picture of `type` in tonight's pile that no card keeps (none: the pile's first; ads: none) */
function freePic(deck: DeckCard[], art: NightArt, type: DeckCard['type']): string | undefined {
  const pile = art[type] ?? [];
  const taken = new Set(deck.filter((c) => c.pic).map((c) => c.pic!));
  return pile.find((p) => !taken.has(p)) ?? pile[0];
}

/**
 * The posts get what the object gives (the ones that have it already stay as they are) and keep it on their deck
 * cards; delete takes them out of your feed. Returns the new deck and the posts that changed.
 */
function changePosts(save: SaveData, g: ObjectGives, postIds: string[]): { deck: DeckCard[]; changed: string[] } {
  // pictures come from next night's piles, so they're the ones the screen preloads
  const art = planNightArt(nightSeed(save.seed, save.day));
  const before = save.deck ?? [];
  if (g.kind === 'delete') return { deck: before.filter((c) => !postIds.includes(c.id)), changed: [] };
  if (g.kind === 'copy') {
    const added: DeckCard[] = [];
    for (const c of before) if (postIds.includes(c.id)) for (let k = 0; k < g.id; k++) added.push(copyCard(before, c, added));
    return { deck: restickDeck(before, [...before, ...added], art), changed: [] };
  }
  if (g.kind === 'bonus') {
    const more = runBalance(save).objects.bonus;
    return { deck: before.map((c) => (postIds.includes(c.id) ? { ...c, bonus: (c.bonus ?? 0) + more } : c)), changed: before.filter((c) => postIds.includes(c.id)).map((c) => c.id) };
  }
  const changes = (c: DeckCard) => postIds.includes(c.id) && !postHas(g, c);
  // (a random layer: each post its own)
  const after = before.map((c) => (changes(c) ? giveCard(resolveGives(g, c, rngFor(save.seed, 'layer', save.day, c.id, save.used ?? 0)), c, runBalance(save)) : c));
  let deck: DeckCard[];
  if (g.kind === 'type') deck = restickDeck(before, after, art);
  else {
    deck = after.slice();
    for (let i = 0; i < deck.length; i++) {
      if (!changes(before[i])) continue;
      deck[i] = keepPic(before[i], deck[i], before[i].pic ?? freePic(deck, art, deck[i].type));
    }
  }
  return { deck, changed: before.filter(changes).map((c) => c.id) };
}

/** What an object does, on these posts, your run or the whole pack (`key`: seeds its dice) */
function doObject(save: SaveData, o: ObjectDef, postIds: string[], ...key: (string | number)[]): { save: SaveData; changed: string[] } {
  const g = o.gives;
  if (g.kind === 'pack') {
    const before = save.deck ?? [];
    const r = packUse(save, g, packPosts(save).map((c) => c.id), ...key);
    return { save: { ...save, clout: save.clout + r.clout, deck: restickDeck(before, r.deck, planNightArt(nightSeed(save.seed, save.day))) }, changed: r.changed };
  }
  if (needsNoPost(g)) return { save: runUse(save, g, ...key), changed: [] };
  const { deck, changed } = changePosts(save, g, postIds);
  return { save: { ...save, deck }, changed };
}

/** USE one of the pack's objects (or follow one of its friends): the posts change; the object is spent; the pack stays open for its next pick (none left: its screen closes it in a moment) */
export function applyPack(save: SaveData, index: number, postIds: string[]): SaveData {
  if (applyPackWhy(save, index, postIds)) return save;
  const p = save.objectPack!;
  if (p.kind === 'friends') {
    const id = p.objects[index];
    return { ...addFriend(save, id, runBalance(save), p.buzz?.[id]), objectPack: { ...p, used: [...p.used, index], changed: [] } };
  }
  if (p.kind === 'posts') {
    const deck = save.deck ?? [];
    const c = p.cards![index];
    // (one of your objects added a post with its id meanwhile: another one; the same for its picture)
    const card = deck.some((x) => x.id === c.id) ? copyCard(deck, c, p.cards) : c;
    return { ...save, deck: restickDeck(deck, [...deck, card], planNightArt(nightSeed(save.seed, save.day))), objectPack: { ...p, used: [...p.used, index], changed: [] } };
  }
  const r = doObject(countUse(save, p.objects[index]), OBJECT_MAP[p.objects[index]], postIds, p.id, index);
  return { ...r.save, objectPack: { ...p, used: [...p.used, index], changed: r.changed } };
}

/** USE one of your own objects, in the shop or on the open pack's posts: it leaves your bar (the pack's picks stay) */
export function applyOwned(save: SaveData, index: number, postIds: string[]): SaveData {
  if (applyOwnedWhy(save, index, postIds)) return save;
  const o = OBJECT_MAP[save.objects![index]];
  // (it leaves your bar first: what it brings can take its place)
  const r = doObject(useUp(save, index), o, postIds, save.objectPack?.id ?? `shop-${save.used ?? 0}`, 'own', o.id, (save.objects ?? []).length);
  return !save.objectPack ? r.save : { ...r.save, objectPack: { ...save.objectPack, changed: r.changed } };
}

/** All used, or Skip: the pack closes (what you didn't use is lost) */
export const closeObjectPack = (save: SaveData): SaveData => (save.objectPack ? { ...save, objectPack: null } : save);

/** What an object does in a pack, in token text: "Pick up to 3 posts: they become [type:food] posts for the rest of the run" */
export function packObjectText(o: ObjectDef, b: Balance): string {
  const g = o.gives;
  const n = maxPosts(o, b);
  const many = n > 1;
  switch (g.kind) {
    case 'type':
      return many ? tr`Pick up to ${n} posts: they become [type:${g.id}] posts for the rest of the run${typeBonusText(b)}` : tr`Pick 1 post: it becomes a [type:${g.id}] post for the rest of the run${typeBonusText(b)}`;
    case 'filter':
      if (g.id === 'goldhour') return many ? tr`Pick up to ${n} posts: they get [filter:goldhour]` : tr('Pick 1 post: it gets [filter:goldhour]');
      return many ? tr`Pick up to ${n} posts: they get [filter:${g.id}] for the rest of the run` : tr`Pick 1 post: it gets [filter:${g.id}] for the rest of the run`;
    case 'seal':
      return many ? tr`Pick up to ${n} posts: they get [tag:${g.id}] for the rest of the run` : tr`Pick 1 post: it gets [tag:${g.id}] for the rest of the run`;
    case 'rarity':
      return many ? tr`Pick up to ${n} posts: they become [post:${g.id}] for the rest of the run` : tr`Pick 1 post: it becomes [post:${g.id}] for the rest of the run`;
    case 'layer':
      return many ? tr`Pick up to ${n} posts: they get a random rarity, filter or hashtag` : tr('Pick 1 post: it gets a random rarity, filter or hashtag');
    case 'delete':
      return many ? tr`Pick up to ${n} posts: they leave your feed for the rest of the run` : tr('Pick 1 post: it leaves your feed for the rest of the run');
    case 'bonus':
      return many ? tr`Pick up to ${n} posts: they give +${b.objects.bonus} Dopamine more for the rest of the run` : tr`Pick 1 post: it gives +${b.objects.bonus} Dopamine more for the rest of the run`;
    case 'copy':
      return g.id === 1 ? tr('Pick 1 post: 1 copy of it joins your feed for the rest of the run') : tr`Pick 1 post: ${g.id} copies of it join your feed for the rest of the run`;
    default:
      return runText(g, b) ?? '';
  }
}

/** What an object does where you're neither in a night nor in a pack (shop, Collection): both, if they differ (`pack`: what the second is called) */
export function objectTexts(o: ObjectDef, b: Balance, pack = tr('In a pack')): { label?: string; text: string }[] {
  if (needsNoPost(o.gives)) return [{ text: objectText(o, b) }];
  return [{ label: tr('In the feed'), text: objectText(o, b) }, { label: pack, text: packObjectText(o, b) }];
}
