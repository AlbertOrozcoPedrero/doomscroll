/** The shop as the game ships today: Boosts, Boost packs and the week's vouchers. */
import { act, render } from '@testing-library/react-native';
import { HomeScreen } from '../HomeScreen';
import { ensureShop, GOING_VIRAL, PACK_MAP } from '../../game/shop';
import { makeSave } from '../../../test/fixtures';
import { setShopStage } from '../../game/friendShop';

jest.useFakeTimers();
// (the shop's stage 2: the grid)
const shopFor = (seed: number) => setShopStage(ensureShop(makeSave({ seed, day: 2, history: ['played'] })), 'shop');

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

it.each([3, 7, 11])('the shop renders (seed %i; 3 has Going Viral)', async (seed) => {
  const save = shopFor(seed);
  const r = await render(<HomeScreen save={save} onStart={() => {}} />);
  await act(async () => void jest.advanceTimersByTime(100));
  for (const o of save.shop!.offers) expect(r.getByTestId(`offer-${o.id}`)).toBeTruthy();
});
