import { render, screen } from '@testing-library/react-native';
import { PLAYABLE } from '../../game/characters';
import { PackFace } from '../FriendShop';
import { CHARACTER_MAP } from '../../game/characters';
import { rollObjectPack } from '../../game/objectPack';
import { startingDeck } from '../../game/deck';
import { newSave } from '../../game/economy';
import { BLURRED, BLURRED_POSTS } from '../offerArt.generated';
import { facesSeed, offerSeed, pilePosts, requestFaces } from '../PackOffer';

it('friend requests show as many faces as friends in the pack, all different, and say how many you can follow', async () => {
  await render(<PackFace kind="friends" count="2/5" seed="a" />);
  expect(screen.getAllByTestId('request-face')).toHaveLength(5);
  expect(screen.getByText('Follow 2 of 5')).toBeTruthy();
  for (const seed of ['a', 'b', 'c']) expect(new Set(requestFaces(seed, 5)).size).toBe(5);
});

it('the same offer always has the same faces (as it flies to be opened too)', () => {
  expect(requestFaces('a', 3)).toEqual(requestFaces('a', 5).slice(0, 3));
});

it('the object pack is a parcel, its count on the label', async () => {
  await render(<PackFace kind="objects" count="1/3" seed="a" />);
  expect(screen.getByTestId('parcel')).toBeTruthy();
  expect(screen.getByText('1/3')).toBeTruthy();
});

it('every playable character has a blurred face (if not: npx tsx scripts/offer-art.ts)', () => {
  expect(BLURRED).toHaveLength(PLAYABLE.length);
});

it('the faces are other ones in every pack and every run, girls and boys alike', () => {
  const sets = [1, 2, 3, 4, 5, 6].flatMap((seed) => ['op3-0-0', 'op3-0-1', 'op3-1-0', 'op6-0-0', 'op9-0-0'].map((id) => requestFaces(facesSeed({ seed }, id), 5)));
  expect(new Set(sets.map((s) => s.map((f) => BLURRED.indexOf(f)).join())).size).toBe(sets.length);
  expect(new Set(sets.flat()).size).toBe(BLURRED.length);
});

it('the feed pack is a pile of as many blurred posts as it has; every playable character has one', async () => {
  await render(<PackFace kind="posts" count="2/5" seed="a" />);
  expect(screen.getAllByTestId('pile-post')).toHaveLength(5);
  expect(screen.getByText('Add 2 of 5')).toBeTruthy();
  expect(BLURRED_POSTS.map((x) => x.who).sort()).toEqual(PLAYABLE.map((c) => c.id).sort());
});

it('nobody in the pile is in the posts inside, nor their pair', () => {
  const piles = new Set<string>();
  for (let seed = 1; seed <= 60; seed++) {
    const save = { ...newSave(seed), deck: startingDeck(seed), day: 3 };
    const o = { id: `op3-0-${seed % 2}`, size: '1of5' as const, kind: 'posts' as const };
    const inside = rollObjectPack(save, o.id, o.size, 'posts').cards!.map((c) => c.pic!.replace(/-\d+$/, ''));
    expect(inside).toHaveLength(5);
    const pile = pilePosts(offerSeed(save, o), 5).map((i) => BLURRED_POSTS[i].who);
    expect(pile.filter((w) => inside.includes(w) || inside.includes(CHARACTER_MAP[w].pair))).toEqual([]);
    piles.add(pile.join());
  }
  expect(piles.size).toBeGreaterThan(55);
});

it('the dark web pack is a chat: what they have and what you can take', async () => {
  await render(<PackFace kind="dark" count="1/3" seed="a" />);
  expect(screen.getByTestId('deal')).toBeTruthy();
  expect(screen.getByText('I have 3. Take 1.')).toBeTruthy();
});

it.each([['1/3', 1, 2], ['1/5', 1, 4], ['2/5', 2, 3]])('the Algorithm pack is a slider for each of its objects, only as many lit as you can pick (%s)', async (count, on, off) => {
  await render(<PackFace kind="hands" count={count} seed="a" />);
  expect(screen.getAllByTestId('slider-on')).toHaveLength(on);
  expect(screen.getAllByTestId('slider-off')).toHaveLength(off);
  expect(screen.getByText(`Level up ${count.replace('/', ' of ')}`)).toBeTruthy();
});
