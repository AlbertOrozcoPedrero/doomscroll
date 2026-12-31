/**
 * What objects do to your run (the ones that don't just change a post: objects.ts `level`, `run`, `pack`, `copy`), in the
 * morning and at night. Their dice are seeded by `key` (which pack or post they're used on), so closing the app doesn't
 * change what comes out.
 */
import { badOf, randomLayer, SUITS } from './deck';
import { addFriend, friendHandle, FRIENDS, friendSellValue, friendsOf, FriendRarity, follows, friendOf } from './friends';
import { HAND_IDS, HAND_NAMES, HandId } from './hands';
import { runBalance } from './runBalance';
import { addObject, LOOSE_OBJECTS, OBJECT_MAP, ObjectGives, objectLabel, objectOdds } from './objects';
import { pick, Rng, rngFor, weightedPick } from './rng';
import { DeckCard, SaveData } from './types';
import { tr } from '../i18n';

/** A copy of a card: it needs a name of its own (and gets a picture of its own: postArt.ts restickDeck); the rest is the original's, its likes and scrolls too. A bad post's number says which kind it is (deck.ts badOf): its copy is the same kind */
export function copyCard(deck: DeckCard[], card: DeckCard, taken: DeckCard[] = []): DeckCard {
  const has = new Set([...deck, ...taken].map((c) => c.id));
  const copy = (k: number) => ({ ...card, id: `${card.type}-x${k}` });
  let k = 1;
  while (has.has(copy(k).id) || badOf(copy(k)) !== badOf(card)) k++;
  return copy(k);
}

/** A random new post with one layer */
function layeredCard(deck: DeckCard[], rng: Rng, taken: DeckCard[]): DeckCard {
  const plain = copyCard(deck, { id: '', type: pick(rng, SUITS), rarity: 'common' }, taken);
  return randomLayer(plain, rng);
}

const rarityOf: Partial<Record<string, FriendRarity[]>> = { friend: ['common', 'uncommon', 'rare'], rare: ['rare'], legend: ['legend'] };
const candidates = (save: SaveData, id: string) => FRIENDS.filter((f) => rarityOf[id]?.includes(f.rarity) && !follows(save, f.id));

/** A Rare friend you don't have (none left: undefined) */
export const findRare = (save: SaveData, rng: Rng) => (candidates(save, 'rare').length ? pick(rng, candidates(save, 'rare')) : undefined);

/** The kind of hand you've made most this run (as many: the better one), not counting "No hand" */
export const mostMade = (save: Pick<SaveData, 'made'>): HandId | undefined =>
  [...HAND_IDS].reverse().filter((id) => id !== 'none' && save.made?.[id]).sort((a, z) => save.made![z]! - save.made![a]!)[0];
/** What all your friends sell for */
export const friendsWorth = (save: SaveData) => friendsOf(save).reduce((a, f) => a + friendSellValue(f, runBalance(save), save.grown), 0);
const UP: Partial<Record<FriendRarity, FriendRarity>> = { common: 'uncommon', uncommon: 'rare' };
/** What your last friend can become: the ones a rarity higher you don't have */
const upFriends = (save: SaveData) => {
  const last = friendOf(save.friends[save.friends.length - 1]);
  return last ? FRIENDS.filter((f) => f.rarity === UP[last.rarity] && !follows(save, f.id)) : [];
};

/** Why an object that works on your run can't be used now (null = it can) */
export function runUseWhy(save: SaveData, g: ObjectGives, /** it's one of your own: its place gets free */ own = false): string | null {
  if (g.kind === 'level' && g.id === 'most') return mostMade(save) ? null : tr('No hits made yet');
  if (g.kind !== 'run') return null;
  const b = runBalance(save);
  if (g.id === 'last') return !OBJECT_MAP[save.lastObject ?? ''] ? tr('No object used yet') : (save.objects ?? []).length - (own ? 1 : 0) < b.objects.slots ? null : tr('No room: sell an object');
  if (g.id === 'sell') return save.friends.length ? null : tr('You have no friends');
  if (g.id === 'slot') return save.extraSlots ? tr('Once a run') : null;
  if (g.id === 'up') return !save.friends.length ? tr('You have no friends') : upFriends(save).length ? null : tr('Your last friend can\'t go higher');
  if (g.id === 'clout') return save.clout > 0 ? null : tr('You have no clout');
  if (g.id === 'objects') return (save.objects ?? []).length - (own ? 1 : 0) < b.objects.slots ? null : tr('No room: sell an object');
  if (save.friends.length >= b.friends.slots) return tr('No room: sell a friend');
  return candidates(save, g.id).length ? null : tr('You know them all');
}

/** Use one on your run: a level, clout, objects, a friend (the caller takes the object out of your bar first) */
export function runUse(save: SaveData, g: ObjectGives, ...key: (string | number)[]): SaveData {
  if (runUseWhy(save, g)) return save;
  const b = runBalance(save);
  const rng = rngFor(save.seed, 'object-use', save.day, ...key);
  if (g.kind === 'level') {
    const pool = [...HAND_IDS];
    const up = g.id === 'all' ? pool : g.id === 'two' ? [0, 1].map(() => pool.splice(Math.floor(rng() * pool.length), 1)[0]) : g.id === 'most' ? [mostMade(save)!] : [g.id];
    const handLevels = { ...save.handLevels };
    for (const id of up) handLevels[id] = (handLevels[id] ?? 0) + 1;
    return { ...save, handLevels };
  }
  if (g.kind !== 'run') return save;
  if (g.id === 'clout') return { ...save, clout: save.clout + Math.min(b.objects.doubleMax, save.clout) };
  if (g.id === 'last') return addObject(save, save.lastObject!, b);
  if (g.id === 'sell') return { ...save, clout: save.clout + Math.min(b.objects.sellMax, friendsWorth(save)) };
  if (g.id === 'slot') return { ...save, extraSlots: 1 };
  if (g.id === 'up') {
    const { [save.friends[save.friends.length - 1]]: _, ...grown } = save.grown ?? {};
    return addFriend({ ...save, grown, friends: save.friends.slice(0, -1) }, pick(rng, upFriends(save)).id, b);
  }
  if (g.id === 'objects') {
    // (never itself: it would go round for ever)
    const pool = LOOSE_OBJECTS.filter((o) => !(o.gives.kind === 'run' && o.gives.id === 'objects'));
    return [0, 1].reduce((s) => addObject(s, weightedPick(rng, pool, pool.map((o) => objectOdds(o, b))).id, b), save);
  }
  const pool = candidates(save, g.id);
  const f = weightedPick(rng, pool, pool.map((x) => b.friends.weight[x.rarity] || 1));
  const next = addFriend(save, f.id, b);
  return g.id === 'rare' ? { ...next, clout: 0 } : next;
}

/** What came out of using an object on your run, in a few words: "Triple-Double, Triple +1 level", "@viral.like.8" (null: nothing) */
export function useResult(before: SaveData, after: SaveData): string | null {
  const out: string[] = [];
  const up = HAND_IDS.filter((id) => (after.handLevels?.[id] ?? 0) > (before.handLevels?.[id] ?? 0));
  if (up.length) out.push(tr`${up.length === HAND_IDS.length ? tr('Every hit') : up.map((id) => HAND_NAMES[id]).join(', ')} +1 level`);
  for (const id of after.friends) if (!before.friends.includes(id)) out.push(friendHandle(friendOf(id)));
  const had = [...(before.objects ?? [])];
  const got = (after.objects ?? []).filter((id) => (had.includes(id) ? (had.splice(had.indexOf(id), 1), false) : true));
  if (got.length) out.push(got.map((id) => objectLabel(OBJECT_MAP[id])).join(', '));
  if ((after.extraSlots ?? 0) > (before.extraSlots ?? 0)) out.push(tr('+1 friend slot'));
  if (after.clout > before.clout) out.push(`+${after.clout - before.clout} 👑`);
  return out.length ? out.join(' · ') : null;
}

/** Use one on a pack's posts (`ids`): the new deck, the posts that changed, clout */
export function packUse(save: SaveData, g: Extract<ObjectGives, { kind: 'pack' }>, ids: string[], ...key: (string | number)[]): { deck: DeckCard[]; changed: string[]; clout: number } {
  const b = runBalance(save);
  const deck = save.deck ?? [];
  const rng = rngFor(save.seed, 'object-use', save.day, ...key);
  const here = ids.filter((id) => deck.some((c) => c.id === id));
  // (your feed keeps a post)
  const take = (n: number) => {
    const from = here.slice();
    const out: string[] = [];
    while (out.length < Math.min(n, deck.length - 1) && from.length) out.push(from.splice(Math.floor(rng() * from.length), 1)[0]);
    return out;
  };
  if (g.id === 'purge') {
    const gone = take(b.objects.purge.posts);
    return { deck: deck.filter((c) => !gone.includes(c.id)), changed: [], clout: b.objects.purge.clout };
  }
  if (g.id === 'swap') {
    const gone = take(1);
    const added: DeckCard[] = [];
    for (let k = 0; k < b.objects.swapPosts; k++) added.push(layeredCard(deck, rng, added));
    return { deck: [...deck.filter((c) => !gone.includes(c.id)), ...added], changed: [], clout: 0 };
  }
  const type = pick(rng, SUITS);
  const changes = (c: DeckCard) => here.includes(c.id) && c.type !== 'ads' && c.type !== type;
  return { deck: deck.map((c) => (changes(c) ? { ...c, type } : c)), changed: deck.filter(changes).map((c) => c.id), clout: 0 };
}
