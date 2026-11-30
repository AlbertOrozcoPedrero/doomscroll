/** The shop as the game ships today: no friends, no items (tests load samples in test/setup.js; this file drops them). */
import { act, render } from '@testing-library/react-native';
import { HomeScreen } from '../HomeScreen';
import { ensureShop, GOING_VIRAL, PACK_MAP } from '../../game/shop';
import { unloadSampleCards } from '../../game/testing/samples';
import { makeSave } from '../../../test/fixtures';

jest.useFakeTimers();
beforeAll(() => unloadSampleCards());
const shopFor = (seed: number) => ensureShop(makeSave({ seed, day: 2, friends: [], items: [], history: ['played'] }));

it('only Boosts and Boost packs are offered (and the week\'s vouchers); Going Viral shows up', () => {
  let viral = false;
  for (let seed = 1; seed <= 30; seed++) {
    const shop = shopFor(seed).shop!;
    viral ||= shop.offers.some((o) => o.key === GOING_VIRAL);
    expect(shop.offers.every((o) => o.kind === 'category')).toBe(true);
    expect(shop.packs.every((p) => PACK_MAP[p.packId].kind === 'category')).toBe(true);
  }
  expect(viral).toBe(true);
});

it.each([3, 7, 11])('the shop renders with no cards (seed %i; 3 has Going Viral)', async (seed) => {
  const save = shopFor(seed);
  const r = await render(<HomeScreen save={save} onStart={() => {}} />);
  await act(async () => void jest.advanceTimersByTime(100));
  for (const o of save.shop!.offers) expect(r.getByTestId(`offer-${o.id}`)).toBeTruthy();
});
