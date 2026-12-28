/** The same friend twice in the bar: each one scores, grows, is Viral, sells and leaves on its own (friends.ts joinId). */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE } from '../balance';
import { ctxFromSave } from '../engine';
import { addFriendWhy, follows, friendHandle, friendIn, friendPays, friendPool, friendSellValue, friendsOf, handEffect, join, NO_FACTS, ownIds, sellFriend, withCopies } from '../friends';
import { ChainPost, scorePot } from '../hands';
import { loadSave } from '../storage';
import { makeSave } from '../../../test/fixtures';

const five = (last: Partial<ChainPost> = {}): ChainPost[] => [0, 1, 2, 3, 4].map((i) => ({ id: `${i}`, type: 'pets', seen: 5, ...(i === 4 ? last : {}) }));

it('a second one gets an id of its own, the next free one, and keeps its name', () => {
  expect(ownIds(['rule.again', 'rule.again', 'pets.seen.4', 'rule.again'])).toEqual(['rule.again', 'rule.again~2', 'pets.seen.4', 'rule.again~3']);
  expect(ownIds(['rule.again', 'rule.again', 'rule.again~2'])).toEqual(['rule.again', 'rule.again~3', 'rule.again~2']);
  const s = join(join(makeSave({ friends: [] }), 'rule.again'), 'rule.again');
  expect(s.friends).toEqual(['rule.again', 'rule.again~2']);
  expect(join(sellFriend(s, 0, BASE), 'rule.again').friends).toEqual(['rule.again~2', 'rule.again']);
  expect(friendHandle(friendIn(s, 'rule.again~2')!)).toBe(friendHandle(friendIn(s, 'rule.again')!));
});

it('a mirror and two "again" friends with #relatable: 8 times, each friend for its own', () => {
  const own = withCopies(friendsOf({ friends: ownIds(['rule.copy', 'rule.again', 'rule.again']) }));
  const h = scorePot(BASE, { posts: five({ seal: 'relatable' }) }, 0, () => '', own);
  const why = h.cards[4].filter((st) => st.by.kind === 'seen').map((st) => (st.again ? Object.values(st.again)[0] : null));
  expect(why).toEqual([null, 'relatable', 'rule.copy', 'rule.copy', 'rule.again', 'rule.again', 'rule.again~2', 'rule.again~2']);
});

it('each has its own growth and its own Viral', () => {
  const save = makeSave({ friends: ['triple.grow.2', 'triple.grow.2~2'], grown: { 'triple.grow.2~2': 3 }, buzz: { 'triple.grow.2~2': 'viral' } });
  const [a, b] = friendsOf(save);
  const facts = { ...NO_FACTS, grown: save.grown! };
  expect(handEffect(b, 'triple', 1, facts)!.value).toBeGreaterThan(handEffect(a, 'triple', 1, facts)!.value);
  expect([a.buzz, b.buzz]).toEqual([undefined, 'viral']);
  // (selling the first leaves the second's growth alone)
  expect(sellFriend(save, 0, BASE)).toMatchObject({ friends: ['triple.grow.2~2'], grown: { 'triple.grow.2~2': 3 }, buzz: { 'triple.grow.2~2': 'viral' } });
  const eggs = makeSave({ friends: ['rule.egg.2', 'rule.egg.2~2'], grown: { 'rule.egg.2~2': 4 } });
  const [e1, e2] = friendsOf(eggs).map((f) => friendSellValue(f, BASE, eggs.grown));
  expect(e2 - e1).toBe(8);
});

it('both pay, and both change the night', () => {
  const two = friendsOf({ friends: ['rule.pay.3', 'rule.pay.3~2'] });
  expect(friendPays(two, 0)).toEqual([{ id: 'rule.pay.3', clout: 3 }, { id: 'rule.pay.3~2', clout: 3 }]);
  expect(ctxFromSave(makeSave({ friends: ['rule.skips.6', 'rule.skips.6~2'] })).b.sleep.skips).toBe(ctxFromSave(makeSave()).b.sleep.skips + 12);
});

it('the shop still never offers one you have, whichever of the two is left', () => {
  const save = makeSave({ friends: ['rule.again~2'] });
  expect(follows(save, 'rule.again')).toBe(true);
  expect(addFriendWhy(save, 'rule.again', BASE)).toBe('Already a friend');
  expect(friendPool(save, BASE).some((f) => f.id === 'rule.again')).toBe(false);
});

it('a save keeps both, and one with the same id twice gets them apart', async () => {
  const load = async (friends: string[]) => {
    await AsyncStorage.setItem('doomscroll/save/v3', JSON.stringify(makeSave({ friends, grown: { 'triple.grow.1~2': 2 } })));
    return (await loadSave())!;
  };
  expect((await load(['rule.again', 'rule.again~2'])).friends).toEqual(['rule.again', 'rule.again~2']);
  expect((await load(['rule.again', 'rule.again'])).friends).toEqual(['rule.again', 'rule.again~2']);
  // (renamed friends too)
  expect(await load(['triple.grow.1', 'triple.grow.1~2'])).toMatchObject({ friends: ['triple.grow.2', 'triple.grow.2~2'], grown: { 'triple.grow.2~2': 2 } });
});
