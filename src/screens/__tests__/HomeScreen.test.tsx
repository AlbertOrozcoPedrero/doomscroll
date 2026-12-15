/** Shop interactions: buy an offer, open a pack, pick from the carousel. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { describeChoice, ensureShop, PACK_MAP } from '../../game/shop';
import { useRunStore } from '../../state/runStore';
import { DragPayload, useDrag } from '../../state/drag';
import { HomeScreen } from '../HomeScreen';

jest.useFakeTimers();

function App() {
  const save = useRunStore((s) => s.save)!;
  return <HomeScreen save={save} onStart={() => {}} />;
}
const settle = (ms = 4000) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

/** drag this onto BUY (jest can't measure: BUY's rect is set by hand); `label`: what BUY says */
async function dropOnBuy(d: DragPayload, label: string) {
  await act(async () => useDrag.getState().start(d, 10, 10));
  expect(screen.getByTestId('zone-shop-buy')).toHaveTextContent(new RegExp(label));
  await act(async () => {
    useDrag.getState().setRect('shop-buy', { x: 0, y: 100, w: 390, h: 60 });

    useDrag.getState().move(-999, -999); // (the finger comes from outside the zone: it's armed)
    useDrag.getState().move(200, 130);
  });
  await act(async () => void useDrag.getState().end());
}

beforeEach(() => {
  useRunStore.setState({ save: ensureShop(makeSave({ day: 2, clout: 100000, history: ['played'] })), screen: { name: 'home' } });
});

describe('shop', () => {
  it('tap an offer: its details in a popover pointing at it (no Buy: a hint says to drag it up onto BUY)', async () => {
    await render(<App />);
    const offer = useRunStore.getState().save!.shop!.offers[0];
    await fireEvent(screen.getByTestId(`offer-${offer.id}`), 'accessibilityTap');
    await settle(100);
    expect(screen.getByTestId(`detail-offer-${offer.id}`)).toBeTruthy();
    expect(screen.getByTestId('drag-hint')).toHaveTextContent(/drag it up onto BUY/);
    expect(screen.queryByTestId('offer-sheet')).toBeNull();
    expect(useRunStore.getState().save!.shop!.offers[0].sold).toBe(false);
    await fireEvent.press(screen.getByTestId('shop-detail-close'));
    expect(screen.queryByTestId(`detail-offer-${offer.id}`)).toBeNull();
  });

  it('drag an offer onto BUY (over your profile): bought; BUY says why it can\'t take one', async () => {
    const base = useRunStore.getState().save!;
    useRunStore.setState({ save: { ...base, shop: { ...base.shop!, offers: [{ id: 'oA', kind: 'phone', key: 'likes', sold: false }, { id: 'oB', kind: 'phone', key: 'coffee', sold: false }] } } });
    await render(<App />);
    const before = useRunStore.getState().save!.upgrades.likes;
    await dropOnBuy({ kind: 'offer', id: 'oA', offerKind: 'phone', key: 'likes' }, 'BUY');
    expect(useRunStore.getState().save!.upgrades.likes).toBe(before + 1);
    expect(useRunStore.getState().save!.shop!.offers[0].sold).toBe(true);
    await dropOnBuy({ kind: 'offer', id: 'oA', offerKind: 'phone', key: 'likes' }, 'Sold');
    // not enough clout
    useRunStore.setState((st) => ({ save: { ...st.save!, clout: 0 } }));
    const coffee = useRunStore.getState().save!.upgrades.coffee;
    await dropOnBuy({ kind: 'offer', id: 'oB', offerKind: 'phone', key: 'coffee' }, 'Not enough clout');
    expect(useRunStore.getState().save!.upgrades.coffee).toBe(coffee);
  });

  it('drag a pack onto OPEN: it opens in place of the grid (your profile stays)', async () => {
    await render(<App />);
    const pack = useRunStore.getState().save!.shop!.packs[0];
    // tap: the pack's details
    await fireEvent(screen.getByTestId(`pack-${pack.id}`), 'accessibilityTap');
    await settle(100);
    expect(screen.getByTestId(`detail-pack-${pack.id}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('shop-detail-close'));
    await dropOnBuy({ kind: 'pack', id: pack.id }, 'OPEN');
    expect(useRunStore.getState().save!.openPack).toBeTruthy();
    // the opening plays first (tap skips it), then the cards come in where the grid was
    expect(screen.getByTestId('pack-opening')).toBeTruthy();
    expect(screen.queryByTestId('shop-pack')).toBeNull();
    await fireEvent.press(screen.getByTestId('pack-reveal'));
    await settle(1500);
    expect(screen.queryByTestId('pack-opening')).toBeNull();
    expect(screen.getByTestId('shop-pack')).toBeTruthy();
    expect(screen.queryByTestId('shop-grid')).toBeNull();
    expect(screen.getByTestId('profile-row')).toBeTruthy();
    expect(screen.getByTestId('start-night')).toBeTruthy();
    // while it's open, another pack can't be opened
    await act(async () => useDrag.getState().start({ kind: 'pack', id: useRunStore.getState().save!.shop!.packs[1].id }, 10, 10));
    expect(screen.getByTestId('zone-shop-buy')).toHaveTextContent('Finish the open pack');
    await act(async () => useDrag.getState().cancel());
  });

  it('a Boost pack: its card is used over your profile (USE), used up with a burst, then the pick is spent; the last pick closes the pack', async () => {
    const s0 = useRunStore.getState().save!;
    const choices = ['pets:see', 'food:like'].map((k) => describeChoice('category', k, s0));
    useRunStore.setState({ save: { ...s0, openPack: { id: 'p1', pack: PACK_MAP['category-viral'], choices, picksLeft: 2, taken: [] } } });
    await render(<App />);
    await act(async () => useDrag.getState().start({ kind: 'card', key: 'pets:see', choiceKind: 'category' }, 10, 10));
    expect(screen.getByTestId('zone-pack-take')).toHaveTextContent('USE');
    expect(screen.queryByTestId('zone-pack-use')).toBeNull();
    await act(async () => {
      useDrag.getState().setRect('pack-take', { x: 0, y: 100, w: 390, h: 60 });
      useDrag.getState().move(-999, -999);
      useDrag.getState().move(200, 130);
    });
    await act(async () => void useDrag.getState().end());
    // the burst plays first
    expect(screen.getByTestId('consuming-pets:see')).toBeTruthy();
    expect(useRunStore.getState().save!.openPack!.picksLeft).toBe(2);
    await settle(1500);
    expect(screen.queryByTestId('consuming-pets:see')).toBeNull();
    expect(useRunStore.getState().save!.openPack!.picksLeft).toBe(1);
    expect(screen.queryByTestId('shop-card-pets:see')).toBeNull();
    expect(screen.getByTestId('shop-card-food:like')).toBeTruthy();
    await act(async () => useDrag.getState().start({ kind: 'card', key: 'food:like', choiceKind: 'category' }, 10, 10));
    await act(async () => {
      useDrag.getState().setRect('pack-take', { x: 0, y: 100, w: 390, h: 60 });
      useDrag.getState().move(200, 130);
    });
    await act(async () => void useDrag.getState().end());
    await settle(1500);
    expect(useRunStore.getState().save!.openPack).toBeNull();
    expect(screen.getByTestId('shop-grid')).toBeTruthy();
  });

  it('your algorithm (upgrades so far) opens from the floating •••', async () => {
    await render(<App />);
    await fireEvent.press(screen.getByTestId('algorithm-button'));
    expect(screen.getByTestId('algorithm-sheet')).toBeTruthy();
    expect(screen.getByTestId('algorithm-likes')).toBeTruthy();
  });

  it('Skip closes the pack', async () => {
    await render(<App />);
    const id = useRunStore.getState().save!.shop!.packs[0].id;
    await dropOnBuy({ kind: 'pack', id }, 'OPEN');
    await fireEvent.press(screen.getByTestId('pack-reveal'));
    await settle(1500);
    await fireEvent.press(screen.getByTestId('pack-skip'));
    expect(useRunStore.getState().save!.openPack).toBe(null);
  });
});
