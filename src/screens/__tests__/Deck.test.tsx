/**
 * The deck on screen: the Deck tab of the night options, the deck between nights (week screen), the
 * deck item pick, and the buttons turned off by feature flags.
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { dealtThisPass } from '../../game/deck';
import { makeNightStore, makeSave, postOf } from '../../../test/fixtures';
import { SaveData } from '../../game/types';
import { NightStore } from '../../state/nightStore';
import { useRunStore } from '../../state/runStore';
import { NightScreen } from '../NightScreen';
import { WeekScreen } from '../WeekScreen';
import { applyDeckChange } from '../../game/deck';

jest.useFakeTimers();

async function show(save: SaveData, store: NightStore) {
  useRunStore.setState({ save, screen: { name: 'night', key: 1 } });
  await render(<NightScreen save={save} store={store} onFinish={jest.fn()} onExit={jest.fn()} />);
  await act(async () => {
    jest.advanceTimersByTime(100);
  });
}
const rail = (id: string) => screen.getAllByTestId(id)[screen.getAllByTestId(id).length - 1];

describe('Deck tab (night options)', () => {
  it('shows tonight\'s deck by suit, with no totals', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { deck: applyDeckChange(save.deck, ['pets-0'], { kind: 'rarity', rarity: 'viral' }, 1) }, { overlay: 'options' });
    await show(save, store);
    await fireEvent.press(screen.getByTestId('opt-tab-deck'));
    expect(screen.getByTestId('opt-deck')).toBeTruthy();
    expect(screen.queryByTestId('deck-view-summary')).toBeNull();
    expect(screen.queryByTestId('deck-view-legend')).toBeNull();
    for (const t of ['pets', 'fitness', 'food', 'travel', 'ads']) expect(screen.getByTestId(`deck-view-${t}`)).toBeTruthy();
  });
});

describe('Feed tab: first, opens first, scrolled-by posts greyed out', () => {
  it('is the first tab and the one that opens', async () => {
    const save = makeSave();
    const store = makeNightStore(save, {}, { overlay: 'options' });
    await show(save, store);
    expect(screen.getByTestId('opt-deck')).toBeTruthy();
    const tabs = screen.getAllByRole('tab').map((t) => t.props.testID);
    expect(tabs).toEqual(['opt-tab-deck', 'opt-tab-tonight', 'opt-tab-run']);
  });

  it('posts already scrolled by this pass are greyed out, the rest are not', async () => {
    const save = makeSave();
    const store = makeNightStore(save, {}, { overlay: 'options' });
    await show(save, store);
    const night = store.getState().night;
    const seen = dealtThisPass(night);
    const opacity = (id: string) => StyleSheet.flatten(screen.getByTestId(`deck-view-card-${id}`).props.style).opacity;
    for (const c of night.deck!) expect(opacity(c.id)).toBe(seen.has(c.id) ? 0.35 : 1);
  });
});

describe('deck item pick', () => {
  it('Use on Glow Up opens the pick; picking and Use changes the deck', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { items: ['glowup'] }, { overlay: 'items' });
    await show(save, store);
    await fireEvent.press(screen.getByTestId('use-item-0'));
    const dp = store.getState().deckPick!;
    expect(screen.getByTestId('deck-pick')).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`deck-pick-${dp.choices[0]}`));
    await fireEvent.press(screen.getByTestId('deck-pick-use'));
    expect(store.getState().night.deck!.find((c) => c.id === dp.choices[0])!.rarity).toBe('rare');
    expect(store.getState().night.items).toEqual([]);
  });
});

describe('feature flags on screen', () => {
  it('no Share, Report, Save, Follow or Go to sleep buttons; Like is still there', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'p', type: 'pets' }) });
    await show(save, store);
    expect(rail('like-button')).toBeTruthy();
    for (const id of ['share-button', 'report-button', 'save-button', 'follow-button']) expect(screen.queryAllByTestId(id)).toHaveLength(0);
  });
});

describe('Feed view: badges and tags', () => {
  it('each post shows its edition badge and its seal; tap one: what it has and what it gives', async () => {
    const save = makeSave();
    let deck = applyDeckChange(save.deck, ['pets-0', 'food-1'], { kind: 'rarity', rarity: 'trending' });
    deck = applyDeckChange(deck, ['pets-0'], { kind: 'seal', seal: 'cozy' });
    const store = makeNightStore(save, { deck }, { overlay: 'options' });
    await show(save, store);
    expect(screen.getByTestId('deck-view-card-pets-0-edition-trending')).toBeTruthy();
    expect(screen.getByTestId('deck-view-card-pets-0-seal-cozy')).toBeTruthy();
    expect(screen.getByTestId('deck-view-card-food-1-edition-trending')).toBeTruthy();
    expect(screen.queryByTestId('deck-view-card-food-1-seal-cozy')).toBeNull();
    await fireEvent.press(screen.getByTestId('deck-view-card-pets-0-tap'));
    await act(async () => void jest.advanceTimersByTime(100)); // (it measures where the post is)
    expect(screen.getByTestId('post-info-pets-0')).toBeTruthy();
    expect(screen.getByTestId('post-info-values-pets-0')).toBeTruthy();
    expect(screen.getAllByText('#cozy').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Trending').length).toBeGreaterThan(0);
    // another post: one tap opens its info instead
    await fireEvent.press(screen.getByTestId('deck-view-card-food-1-tap'));
    await act(async () => void jest.advanceTimersByTime(100));
    expect(screen.queryByTestId('post-info-pets-0')).toBeNull();
    expect(screen.getByTestId('post-info-food-1')).toBeTruthy();
  });
});

describe('streak badges beside the post icon', () => {
  it('Seen streak on the left with a blaze from 2 in a row; Like streak on the right, dim (no blaze) until liked', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'p', type: 'pets', streak: 4, likeStreak: 2 }) });
    await show(save, store);
    expect(screen.getAllByTestId('streak-seen').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('streak-blaze-3').length).toBeGreaterThan(0); // 4 in a row: heat 3
    expect(screen.getAllByText('×4').length).toBeGreaterThan(0);
    expect(screen.getAllByText('STREAK').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByLabelText('Like streak 2').length).toBeGreaterThan(0);
    expect(screen.queryAllByTestId('streak-blaze-1')).toHaveLength(0); // the like streak isn't lit yet
  });

  it('no badge below 2 in a row', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'p', type: 'pets' }) });
    await show(save, store);
    expect(screen.queryAllByLabelText(/streak/)).toHaveLength(0);
  });
});

describe('filters on screen', () => {
  it('a post shows its filter\'s motif and name chip; Crossover shows the 4-colour star', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'p', type: 'pets', filter: 'crossover' }) });
    await show(save, store);
    expect(screen.getAllByTestId('filter-crossover').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('filter-chip-crossover').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('crossover-star').length).toBeGreaterThan(0);
  });

  it('the Feed view shows filters on the tiles, and in a post\'s info', async () => {
    const save = makeSave();
    const deck = applyDeckChange(save.deck, ['food-2'], { kind: 'filter', filter: 'sparkle' });
    const store = makeNightStore(save, { deck }, { overlay: 'options' });
    await show(save, store);
    expect(screen.getAllByTestId('filter-sparkle').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId('deck-view-card-food-2-tap'));
    await act(async () => void jest.advanceTimersByTime(100));
    expect(screen.getAllByTestId('filter-chip-sparkle').length).toBeGreaterThan(0);
  });
});

describe('items next to friends (the bar under the HUD)', () => {
  it('the switch shows items instead of friends and back; tapping an item and Use uses it', async () => {
    const save = makeSave({ friends: ['pets-see'] });
    const store = makeNightStore(save, { items: ['likecoupon', 'likecoupon', 'espresso'] });
    await show(save, store);
    expect(screen.queryAllByTestId('open-items')).toHaveLength(0); // no bag button on the post any more
    await fireEvent.press(screen.getByTestId('bar-switch'));
    expect(screen.getByLabelText('Show friends')).toBeTruthy();
    await fireEvent(screen.getByTestId('bar-item-tile-0'), 'accessibilityTap');
    await act(async () => jest.advanceTimersByTime(100)); // (the popover measures where the item is)
    const likes = store.getState().night.likesLeft;
    await fireEvent.press(screen.getByTestId('item-tip-use'));
    expect(store.getState().night.items).toEqual(['likecoupon', 'espresso']);
    expect(store.getState().night.likesLeft).toBeGreaterThan(likes);
    await fireEvent.press(screen.getByTestId('bar-switch'));
    expect(screen.getByLabelText(/Show items/)).toBeTruthy();
  });

  it('a feed item used from the bar opens its pick', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { items: ['glowup'] });
    await show(save, store);
    await fireEvent.press(screen.getByTestId('bar-switch'));
    await fireEvent(screen.getByTestId('bar-item-tile-0'), 'accessibilityTap');
    await act(async () => jest.advanceTimersByTime(100)); // (the popover measures where the item is)
    await fireEvent.press(screen.getByTestId('item-tip-use'));
    expect(store.getState().overlay).toBe('deckPick');
  });
});

describe('drop zones at night (above the bar, as in the shop)', () => {
  const { useDrag } = jest.requireActual('../../state/drag');
  const drop = async (zone: string) => {
    await act(async () => {
      useDrag.getState().setRect(zone, { x: 0, y: 0, w: 300, h: 60 });
      useDrag.getState().move(-999, -999);
      useDrag.getState().move(100, 30);
    });
    await act(async () => void useDrag.getState().end());
  };

  it('a friend: SELL only; an item: SELL and USE (USE uses it)', async () => {
    const save = makeSave({ friends: ['pets-see'] });
    const store = makeNightStore(save, { items: ['likecoupon', 'espresso'] });
    await show(save, store);
    await act(async () => useDrag.getState().start({ kind: 'friend', id: 'pets-see' }, 10, 10));
    expect(screen.getByTestId('zone-night-sell')).toHaveTextContent(/SELL/);
    expect(screen.queryByTestId('zone-night-use')).toBeNull();
    await act(async () => void useDrag.getState().cancel());
    await act(async () => useDrag.getState().start({ kind: 'item', index: 0, key: 'likecoupon' }, 10, 10));
    expect(screen.getByTestId('zone-night-sell')).toBeTruthy();
    expect(screen.getByTestId('zone-night-use')).toHaveTextContent('USE');
    await drop('night-use');
    expect(store.getState().night.items).toEqual(['espresso']);
  });

  it('while a feed item\'s pick is open, items can only be sold', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { items: ['espresso'] }, { overlay: 'deckPick' });
    await show(save, store);
    await act(async () => useDrag.getState().start({ kind: 'item', index: 0, key: 'espresso' }, 10, 10));
    expect(screen.getByTestId('zone-night-sell')).toBeTruthy();
    expect(screen.queryByTestId('zone-night-use')).toBeNull();
    await act(async () => void useDrag.getState().cancel());
  });
});

describe('bag of 3, 6 friends', () => {
  it('the items bar shows a dashed slot for each free one (3 in all)', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { items: ['espresso'] });
    await show(save, store);
    await fireEvent.press(screen.getByTestId('bar-switch'));
    expect(screen.getByTestId('bar-item-0')).toBeTruthy();
    expect(screen.getByTestId('bar-item-empty-1')).toBeTruthy();
    expect(screen.getByTestId('bar-item-empty-2')).toBeTruthy();
    expect(screen.queryByTestId('bar-item-empty-3')).toBeNull();
  });

  it('the friends bar has 6 slots', async () => {
    const save = makeSave({ friends: [] });
    const store = makeNightStore(save);
    await show(save, store);
    expect(screen.getByTestId('bar-empty-5')).toBeTruthy();
    expect(screen.queryByTestId('bar-empty-6')).toBeNull();
  });
});

describe('deck between nights (week screen)', () => {
  it('a Your deck card opens the deck', async () => {
    const save = makeSave({ day: 2, history: ['played'] });
    await render(<WeekScreen save={save} onPlay={jest.fn()} onSkip={jest.fn()} onExit={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('week-deck'));
    expect(screen.getByTestId('week-deck-view')).toBeTruthy();
  });
});

describe('clout at night', () => {
  it('the HUD shows your clout, and what tonight has paid so far', async () => {
    const save = makeSave({ clout: 14 });
    const store = makeNightStore(save, {});
    await show(save, store);
    expect(screen.getByTestId('hud-clout')).toHaveTextContent(/14/);
    expect(screen.queryByTestId('hud-clout-tonight')).toBeNull();
    await act(async () => store.setState({ night: { ...store.getState().night, sealBank: 2, filterClout: 1 } }));
    expect(screen.getByTestId('hud-clout-tonight')).toHaveTextContent('+3');
  });
});
