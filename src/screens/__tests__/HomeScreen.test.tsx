/** Shop interactions: buy an offer, open a pack, pick from the carousel. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { ensureShop, FEED_PACKS, PACK_MAP } from '../../game/shop';
import { useRunStore } from '../../state/runStore';
import { useDrag } from '../../state/drag';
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

beforeEach(() => {
  useRunStore.setState({ save: ensureShop(makeSave({ day: 2, clout: 100000, history: ['played'] })), screen: { name: 'home' } });
});

describe('shop', () => {
  it('a friend offer opens as a card with Add; one you already have can\'t be bought; buying plays the card animation, then takes it', async () => {
    const base = useRunStore.getState().save!;
    useRunStore.setState({ save: { ...base, friends: ['fitness-see'], shop: { ...base.shop!, offers: [{ id: 'fA', kind: 'friends', key: 'fitness-like', sold: false }, { id: 'fB', kind: 'friends', key: 'fitness-see', sold: false }] } } });
    await render(<App />);
    await fireEvent.press(screen.getByTestId('offer-fA'));
    expect(screen.getByTestId('offer-card-fA')).toBeTruthy();
    expect(screen.getByLabelText(/^Add · /)).toBeTruthy();
    expect(screen.getAllByText('Friend suggestion')).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('buy-fA'));
    expect(useRunStore.getState().save!.friends).toEqual(['fitness-see']); // not yet: the card is being used
    await settle(200); // (it reads where the floating card is first)
    await settle(3000);
    expect(useRunStore.getState().save!.friends).toEqual(['fitness-see', 'fitness-like']);
    await fireEvent.press(screen.getByTestId('offer-fB'));
    expect(screen.getByLabelText('Already your friend')).toBeTruthy();
    expect(useRunStore.getState().save!.friends).toEqual(['fitness-see', 'fitness-like']);
  });

  it('tap an offer → its card → Buy: the card is used, then sold and the dialog closes', async () => {
    await render(<App />);
    const offer = useRunStore.getState().save!.shop!.offers[0];
    await fireEvent.press(screen.getByTestId(`offer-${offer.id}`));
    await fireEvent.press(screen.getByTestId(`buy-${offer.id}`));
    await settle(200); // (it reads where the floating card is first)
    await settle(3000);
    expect(useRunStore.getState().save!.shop!.offers[0].sold).toBe(true);
    expect(screen.queryByTestId('offer-sheet')).toBeNull();
    // bought: tapping it again opens nothing
    await fireEvent.press(screen.getByTestId(`offer-${offer.id}`));
    expect(screen.queryByTestId('offer-sheet')).toBeNull();
  });

  it('open a pack, pick a card: it leaves the carousel and the pack closes after the last pick', async () => {
    await render(<App />);
    // (Edit / Hashtag packs float over posts of your feed: tarot tests)
    const pack = useRunStore.getState().save!.shop!.packs.find((p) => !FEED_PACKS.includes(PACK_MAP[p.packId].kind))!;
    await fireEvent.press(screen.getByTestId(`pack-${pack.id}`));
    // a confirm screen first (the pack itself), then Open buys and opens it
    expect(screen.getByTestId('pack-sheet')).toBeTruthy();
    expect(useRunStore.getState().save!.openPack).toBeFalsy();
    await fireEvent.press(screen.getByTestId(`buy-pack-${pack.id}`));
    await settle(500);
    expect(useRunStore.getState().save!.openPack).toBeTruthy();
    await settle();
    const reveal = screen.queryByTestId('pack-reveal');
    if (reveal) await fireEvent.press(reveal);
    await settle();
    const op = useRunStore.getState().save!.openPack!;
    const total = op.choices.length;
    const picks = op.picksLeft;
    // tapping the card itself never picks it: only the Take button does
    const card = screen.queryByTestId(`card-${op.choices[0].key}`); // carousel packs only (friends use a list)
    if (card) {
      await fireEvent.press(card);
      expect(useRunStore.getState().save!.openPack!.taken).toEqual([]);
    }
    await fireEvent.press(screen.getByTestId(`pick-${op.choices[0].key}`));
    await settle(600);
    if (picks > 1) {
      // still open, one card fewer
      expect(screen.getAllByTestId(/^pick-/)).toHaveLength(total - 1);
      expect(screen.queryByTestId(`pick-${op.choices[0].key}`)).toBeNull();
    } else {
      expect(useRunStore.getState().save!.openPack).toBe(null);
      expect(screen.queryByTestId('pack-modal')).toBeNull();
    }
  });

  it('a keep-2 pack: first pick removes that card and stays open, second pick closes it', async () => {
    const run = useRunStore.getState();
    run.openPack(run.save!.shop!.packs[0].id);
    // make it a "keep 2" pack for this scenario
    useRunStore.setState((st) => ({ save: { ...st.save!, openPack: { ...st.save!.openPack!, picksLeft: 2 } } }));
    await render(<App />);
    await settle();
    const reveal = screen.queryByTestId('pack-reveal');
    if (reveal) await fireEvent.press(reveal);
    await settle();
    const op = useRunStore.getState().save!.openPack!;
    expect(screen.getByText('Pick 2')).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`pick-${op.choices[0].key}`));
    await settle(600);
    expect(useRunStore.getState().save!.openPack!.picksLeft).toBe(1);
    expect(screen.getByText('1 left')).toBeTruthy();
    expect(screen.queryByTestId(`pick-${op.choices[0].key}`)).toBeNull();
    expect(screen.getAllByTestId(/^pick-/)).toHaveLength(op.choices.length - 1);
    await fireEvent.press(screen.getByTestId(`pick-${op.choices[1].key}`));
    await settle(600);
    expect(useRunStore.getState().save!.openPack).toBe(null);
    expect(screen.queryByTestId('pack-modal')).toBeNull();
  });

  it('friend packs are a list of suggestions with "Add friend"; other packs are a card carousel with a full-width Take', async () => {
    const packs = useRunStore.getState().save!.shop!.packs;
    const kinds = packs.map((p) => p.packId.split('-')[0]);
    // seed 1 shop: friends, perk, friends
    expect(kinds).toContain('friends');
    useRunStore.getState().openPack(packs[kinds.indexOf('friends')].id);
    await render(<App />);
    await settle();
    const r1 = screen.queryByTestId('pack-reveal');
    if (r1) await fireEvent.press(r1);
    await settle();
    expect(screen.getByTestId('friend-suggestions')).toBeTruthy();
    expect(screen.getAllByLabelText('Add').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId('pack-skip'));

    // an Item pack (Edit / Hashtag packs float over posts of your feed: tarot tests)
    const s0 = useRunStore.getState().save!;
    const other = s0.shop!.packs.findIndex((p, i) => !p.sold && kinds[i] !== 'friends');
    useRunStore.setState({ save: { ...s0, shop: { ...s0.shop!, packs: s0.shop!.packs.map((p, i) => (i === other ? { ...p, packId: 'items' } : p)) } } });
    useRunStore.getState().openPack(useRunStore.getState().save!.shop!.packs[other].id);
    await settle();
    const r2 = screen.queryByTestId('pack-reveal');
    if (r2) await fireEvent.press(r2);
    await settle();
    expect(screen.getByTestId('carousel')).toBeTruthy();
    expect(screen.getAllByText('Take').length).toBeGreaterThan(0);
    expect(screen.getByText('Pick 1')).toBeTruthy();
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
      useDrag.getState().move(200, 60);
    });
    await act(async () => void useDrag.getState().end());
    expect(useRunStore.getState().save!.friends).toEqual(['fitness-see']);
    expect(useRunStore.getState().save!.clout).toBeGreaterThan(before);
    expect(screen.queryByTestId('zone-shop-sell')).toBeNull();
    // an item: half its price
    const c1 = useRunStore.getState().save!.clout;
    await act(async () => useDrag.getState().start({ kind: 'item', index: 0, key: 'espresso' }, 200, 60));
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
    await fireEvent.press(screen.getByTestId(`pack-${id}`));
    await fireEvent.press(screen.getByTestId(`buy-pack-${id}`));
    await settle();
    const reveal = screen.queryByTestId('pack-reveal');
    if (reveal) await fireEvent.press(reveal);
    await settle();
    await fireEvent.press(screen.getByTestId('pack-skip'));
    expect(useRunStore.getState().save!.openPack).toBe(null);
  });
});
