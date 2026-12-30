import { render, screen } from '@testing-library/react-native';
import { PLAYABLE } from '../../game/characters';
import { PackFace } from '../FriendShop';
import { BLURRED } from '../offerArt.generated';
import { facesSeed, requestFaces } from '../PackOffer';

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
