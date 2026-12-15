/** Shop interactions: buy an offer, open a pack, pick from the carousel. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { describeChoice, ensureShop, PACK_MAP } from '../../game/shop';
import { runBalance } from '../../game/locations';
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
  it('tap an offer: its details in a popover pointing at it (no Buy: a hint says to drag it onto your bar)', async () => {
    await render(<App />);
    const offer = useRunStore.getState().save!.shop!.offers[0];
    await fireEvent(screen.getByTestId(`offer-${offer.id}`), 'accessibilityTap');
    await settle(100);
    expect(screen.getByTestId(`detail-offer-${offer.id}`)).toBeTruthy();
    expect(screen.getByTestId('drag-hint')).toHaveTextContent(/drag it onto your bar to buy/);
    expect(screen.queryByTestId('offer-sheet')).toBeNull();
    expect(useRunStore.getState().save!.shop!.offers[0].sold).toBe(false);
    await fireEvent.press(screen.getByTestId('shop-detail-close'));
    expect(screen.queryByTestId(`detail-offer-${offer.id}`)).toBeNull();
  });

  it('drag an offer onto BUY (over your bar): bought; BUY says why it can\'t take one', async () => {
    const base = useRunStore.getState().save!;
    useRunStore.setState({ save: { ...base, friends: ['fitness-see'], shop: { ...base.shop!, offers: [{ id: 'fA', kind: 'friends', key: 'fitness-like', sold: false }, { id: 'fB', kind: 'friends', key: 'fitness-see', sold: false }] } } });
    await render(<App />);
    await dropOnBuy({ kind: 'offer', id: 'fB', offerKind: 'friends', key: 'fitness-see' }, 'Already your friend');
    expect(useRunStore.getState().save!.friends).toEqual(['fitness-see']);
    await dropOnBuy({ kind: 'offer', id: 'fA', offerKind: 'friends', key: 'fitness-like' }, 'BUY');
    expect(useRunStore.getState().save!.friends).toEqual(['fitness-see', 'fitness-like']);
    expect(useRunStore.getState().save!.shop!.offers[0].sold).toBe(true);
    // not enough clout
    useRunStore.setState((st) => ({ save: { ...st.save!, clout: 0, shop: { ...st.save!.shop!, offers: [{ id: 'i1', kind: 'items', key: 'espresso', sold: false }] } } }));
    await dropOnBuy({ kind: 'offer', id: 'i1', offerKind: 'items', key: 'espresso' }, 'Not enough clout');
    expect(useRunStore.getState().save!.items).toEqual([]);
  });

  it('zones in one row: an item offer gets BUY and USE over the bar; a bag item SELL and USE above it (a night item: USE, greyed); a feed item while a pack shows posts: USE only', async () => {
    const base = useRunStore.getState().save!;
    useRunStore.setState({ save: { ...base, items: ['espresso', 'filter-goldhour'], shop: { ...base.shop!, offers: [{ id: 'i1', kind: 'items', key: 'espresso', sold: false }] } } });
    await render(<App />);
    await act(async () => useDrag.getState().start({ kind: 'offer', id: 'i1', offerKind: 'items', key: 'espresso' }, 10, 10));
    expect(screen.getByTestId('zone-shop-buy')).toHaveTextContent(/BUY/);
    expect(screen.getByTestId('zone-shop-buy-use')).toHaveTextContent(/^USE/);
    await act(async () => void useDrag.getState().cancel());
    await act(async () => useDrag.getState().start({ kind: 'item', index: 0, key: 'espresso' }, 10, 10));
    expect(screen.getByTestId('zone-shop-sell')).toHaveTextContent(/SELL/);
    expect(screen.getByTestId('zone-shop-use')).toHaveTextContent('USE'); // (greyed: a night item)
    await act(async () => void useDrag.getState().cancel());
    // a pack with posts open: the bag's feed item is used on them, not sold
    const s1 = useRunStore.getState().save!;
    useRunStore.setState({ save: { ...s1, openPack: { id: 'p1', pack: PACK_MAP['edits'], choices: ['glowup'].map((k) => describeChoice('items', k, s1)), picksLeft: 1, taken: [] } } });
    await settle(100);
    await act(async () => useDrag.getState().start({ kind: 'item', index: 1, key: 'filter-goldhour' }, 10, 10));
    expect(screen.queryByTestId('zone-shop-sell')).toBeNull();
    expect(screen.getByTestId('zone-shop-use')).toHaveTextContent('USE');
    await act(async () => void useDrag.getState().cancel());
  });

  it('drag a pack onto OPEN: it opens in place of the grid (your profile and bar stay)', async () => {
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
    expect(screen.getByTestId('friends-items-bar')).toBeTruthy();
    expect(screen.getByTestId('start-night')).toBeTruthy();
    // while it's open, another pack can't be opened
    await act(async () => useDrag.getState().start({ kind: 'pack', id: useRunStore.getState().save!.shop!.packs[1].id }, 10, 10));
    expect(screen.getByTestId('zone-shop-buy')).toHaveTextContent('Finish the open pack');
    await act(async () => useDrag.getState().cancel());
  });

  it('a pack\'s friend / item cards go onto your bar (ADD FRIEND / TO YOUR BAG); the last pick closes the pack', async () => {
    const s0 = useRunStore.getState().save!;
    const choices = ['espresso', 'likecoupon', 'dopaminehit'].map((k) => describeChoice('items', k, s0));
    useRunStore.setState({ save: { ...s0, items: [], openPack: { id: 'p1', pack: { id: 'test-items', name: 'Item test pack', icon: '🎒', kind: 'items' as const, size: 5, picks: 2, baseCost: 0, weight: 0 } /* (no item packs in the game now: the pack screen still takes item cards) */, choices, picksLeft: 2, taken: [] } } });
    await render(<App />);
    expect(screen.getByTestId('shop-pack-picks')).toHaveTextContent('Pick 2');
    await act(async () => useDrag.getState().start({ kind: 'card', key: 'espresso', choiceKind: 'items' }, 10, 10));
    expect(screen.getByTestId('zone-pack-take')).toHaveTextContent('TO YOUR BAG');
    expect(screen.queryByTestId('zone-pack-use')).toBeNull(); // not the middle
    await act(async () => {
      useDrag.getState().setRect('pack-take', { x: 0, y: 100, w: 390, h: 60 });

      useDrag.getState().move(-999, -999); // (the finger comes from outside the zone: it's armed)
      useDrag.getState().move(200, 130);
    });
    await act(async () => void useDrag.getState().end());
    expect(useRunStore.getState().save!.items).toEqual(['espresso']);
    expect(screen.queryByTestId('shop-card-espresso')).toBeNull();
    expect(screen.getByTestId('shop-pack-picks')).toHaveTextContent('Pick 1');
    await act(async () => useDrag.getState().start({ kind: 'card', key: 'likecoupon', choiceKind: 'items' }, 10, 10));
    await act(async () => {
      useDrag.getState().setRect('pack-take', { x: 0, y: 100, w: 390, h: 60 });
      useDrag.getState().move(200, 130);
    });
    await act(async () => void useDrag.getState().end());
    expect(useRunStore.getState().save!.items).toEqual(['espresso', 'likecoupon']);
    expect(useRunStore.getState().save!.openPack).toBeNull();
    expect(screen.getByTestId('shop-grid')).toBeTruthy();
  });

  it('a pack without posts (Boost): its card is used over your bar (USE), used up with a burst, then the pick is spent', async () => {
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
  });

  it('friends full: ADD FRIEND says to sell one (SELL is right there, by your clout)', async () => {
    const s0 = useRunStore.getState().save!;
    const slots = runBalance(s0).friends.slots;
    const friends = ['food-see', 'fitness-see', 'pets-see', 'travel-see', 'plug', 'snoop', 'insider', 'oracle'].slice(0, slots);
    useRunStore.setState({ save: { ...s0, friends, openPack: { id: 'p1', pack: PACK_MAP.friends, choices: ['dad', 'stan'].map((k) => describeChoice('friends', k, s0)), picksLeft: 1, taken: [] } } });
    await render(<App />);
    await act(async () => useDrag.getState().start({ kind: 'card', key: 'dad', choiceKind: 'friends' }, 10, 10));
    expect(screen.getByTestId('zone-pack-take')).toHaveTextContent('No room: sell a friend');
    await act(async () => useDrag.getState().cancel());
  });

  it('the friends / items bar replaces the tabs; drag a friend or an item up onto SELL (by your clout) to sell it', async () => {
    useRunStore.setState((st) => ({ save: { ...st.save!, friends: ['food-see', 'fitness-see'], items: ['espresso'] } }));
    await render(<App />);
    expect(screen.getByTestId('friends-items-bar')).toBeTruthy();
    expect(screen.queryByTestId('tab-friends')).toBeNull();
    const before = useRunStore.getState().save!.clout;
    const drag = useDrag.getState();
    // (jest can't measure: put SELL where the profile row would be)
    await act(async () => drag.start({ kind: 'friend', id: 'food-see' }, 300, 300));
    expect(screen.getByTestId('zone-shop-sell')).toBeTruthy();
    await act(async () => {
      useDrag.getState().setRect('shop-sell', { x: 0, y: 40, w: 390, h: 70 });

      useDrag.getState().move(-999, -999); // (the finger comes from outside the zone: it's armed)
      useDrag.getState().move(200, 60);
    });
    await act(async () => void useDrag.getState().end());
    expect(useRunStore.getState().save!.friends).toEqual(['fitness-see']);
    expect(useRunStore.getState().save!.clout).toBeGreaterThan(before);
    expect(screen.queryByTestId('zone-shop-sell')).toBeNull();
    // an item: half its price
    const c1 = useRunStore.getState().save!.clout;
    await act(async () => useDrag.getState().start({ kind: 'item', index: 0, key: 'espresso' }, 200, 300));
    await act(async () => useDrag.getState().move(200, 60));
    await act(async () => void useDrag.getState().end());
    expect(useRunStore.getState().save!.items).toEqual([]);
    expect(useRunStore.getState().save!.clout).toBeGreaterThan(c1);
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
