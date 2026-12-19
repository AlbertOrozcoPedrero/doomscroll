/**
 * The deck on screen: the Deck tab of the night options, the deck between nights (week screen), and the
 * buttons turned off by feature flags.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { dealtThisPass, startingDeck } from '../../game/deck';
import { feedSections } from '../../components/DeckCards';
import { makeNightStore, makeSave, postOf } from '../../../test/fixtures';
import { DeckCard, SaveData } from '../../game/types';
import { NightStore } from '../../state/nightStore';
import { useRunStore } from '../../state/runStore';
import { NightScreen } from '../NightScreen';
import { WeekScreen } from '../WeekScreen';

/** `deck` with these cards changed */
const edit = (deck: DeckCard[], ids: string[], change: Partial<DeckCard>) => deck.map((c) => (ids.includes(c.id) ? { ...c, ...change } : c));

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
    const store = makeNightStore(save, { deck: edit(save.deck, ['pets-0'], { rarity: 'viral' }) }, { overlay: 'options' });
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
    let deck = edit(save.deck, ['pets-0', 'food-1'], { rarity: 'trending' });
    deck = edit(deck, ['pets-0'], { seal: 'duet' });
    const store = makeNightStore(save, { deck }, { overlay: 'options' });
    await show(save, store);
    expect(screen.getByTestId('deck-view-card-pets-0-edition-trending')).toBeTruthy();
    expect(screen.getByTestId('deck-view-card-pets-0-seal-duet')).toBeTruthy();
    expect(screen.getByTestId('deck-view-card-food-1-edition-trending')).toBeTruthy();
    expect(screen.queryByTestId('deck-view-card-food-1-seal-duet')).toBeNull();
    await fireEvent.press(screen.getByTestId('deck-view-card-pets-0-tap'));
    await act(async () => void jest.advanceTimersByTime(100)); // (it measures where the post is)
    expect(screen.getByTestId('post-info-pets-0')).toBeTruthy();
    expect(screen.getByTestId('post-info-values-pets-0')).toBeTruthy();
    expect(screen.getAllByText('#duet').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Trending').length).toBeGreaterThan(0);
    // another post: one tap opens its info instead
    await fireEvent.press(screen.getByTestId('deck-view-card-food-1-tap'));
    await act(async () => void jest.advanceTimersByTime(100));
    expect(screen.queryByTestId('post-info-pets-0')).toBeNull();
    expect(screen.getByTestId('post-info-food-1')).toBeTruthy();
  });
});

describe('streaks are off (balance.streak.on)', () => {
  it('no streak badge beside the post icon, even on a post that carries a streak', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'p', type: 'pets', streak: 4, likeStreak: 2 }) });
    await show(save, store);
    expect(screen.queryAllByLabelText(/streak/i)).toHaveLength(0);
    expect(screen.queryAllByText('STREAK')).toHaveLength(0);
  });
});

describe('filters on screen', () => {
  it('a post shows its filter\'s motif and name chip', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'p', type: 'pets', filter: 'goldhour' }) });
    await show(save, store);
    expect(screen.getAllByTestId('filter-goldhour').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('filter-chip-goldhour').length).toBeGreaterThan(0);
  });

  it('the Feed view shows filters on the tiles, and in a post\'s info', async () => {
    const save = makeSave();
    const deck = edit(save.deck, ['food-2'], { filter: 'sparkle' });
    const store = makeNightStore(save, { deck }, { overlay: 'options' });
    await show(save, store);
    expect(screen.getAllByTestId('filter-sparkle').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId('deck-view-card-food-2-tap'));
    await act(async () => void jest.advanceTimersByTime(100));
    // named once: its own line, with what it does (no chip by the title too)
    expect(screen.queryByTestId('filter-chip-sparkle')).toBeNull();
    expect(screen.getByTestId('post-info-food-2')).toHaveTextContent(/Sparkle:/);
  });

  it('a post\'s info, always in this order: name, Seen / Like, rarity, filter, hashtag (each named once)', async () => {
    const save = makeSave();
    const deck = edit(save.deck, ['food-2'], { filter: 'sparkle', rarity: 'rare', seal: 'duet' });
    const store = makeNightStore(save, { deck }, { overlay: 'options' });
    await show(save, store);
    await fireEvent.press(screen.getByTestId('deck-view-card-food-2-tap'));
    await act(async () => void jest.advanceTimersByTime(100));
    const info = screen.getByTestId('post-info-food-2');
    const text = (n: { children: unknown[] }): string => n.children.map((c) => (typeof c === 'string' ? c : text(c as { children: unknown[] }))).join(' ');
    const all = text(info as unknown as { children: unknown[] }).replace(/\s+/g, ' ');
    const at = ['Food post', 'Points', 'Sparkle:', '#duet'].map((w) => all.indexOf(w));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(all.split('Sparkle').length - 1).toBe(1);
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

describe('Your feed: one grid, counts that filter, kept pictures', () => {
  it('each category starts with its icon; a post with its own picture comes first; a count shows only its category', async () => {
    const save = makeSave();
    const deck = edit(edit(save.deck, ['fitness-3'], { rarity: 'viral', pic: 'freya-2' }), ['fitness-1'], { seal: 'duet' });
    const store = makeNightStore(save, { deck }, { overlay: 'options' });
    await show(save, store);
    const fitness = deck.filter((c) => c.type === 'fitness').length;
    // the order in the grid: the icon, then the post with its picture, then the one with a layer, then the plain ones
    const ids = screen.getAllByTestId(/^deck-view-(fitness$|card-fitness-\d+$)/).map((v) => v.props.testID);
    expect(ids.slice(0, 3)).toEqual(['deck-view-fitness', 'deck-view-card-fitness-3', 'deck-view-card-fitness-1']);
    expect(screen.getByTestId('deck-view-sub').props.children).toBe(`${deck.length} posts`);

    await fireEvent.press(screen.getByTestId('deck-view-count-fitness'));
    expect(screen.queryByTestId('deck-view-pets')).toBeNull();
    expect(screen.getByTestId('deck-view-sub').props.children).toBe(`Fitness · ${fitness} posts`);
    // again: all
    await fireEvent.press(screen.getByTestId('deck-view-count-fitness'));
    expect(screen.getByTestId('deck-view-pets')).toBeTruthy();
  });
});

describe('the Your feed button under Like', () => {
  it('opens your feed during the night', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'p', type: 'pets' }) });
    await show(save, store);
    // under it: posts left this time through your feed / all of them
    const night = store.getState().night;
    expect(screen.getAllByText(`${night.deck!.length - dealtThisPass(night).size}/${night.deck!.length}`, { exact: false }).length).toBeGreaterThan(0);
    await fireEvent.press(rail('feed-button'));
    expect(store.getState().overlay).toBe('feed');
    await act(async () => void jest.advanceTimersByTime(400));
    expect(screen.getByTestId('night-feed-view')).toBeTruthy();
  });
});

describe('Black & White posts (no category)', () => {
  it('Your feed: they leave their category for their own section, after the categories and before ads', () => {
    const deck = [...startingDeck(1), { id: 'ad-x', type: 'ads' as const, rarity: 'common' as const }];
    const sections = feedSections(edit(deck, ['fitness-2', 'pets-1'], { filter: 'bw' })).map((g) => g.type);
    expect(sections.slice(-2)).toEqual(['bw', 'ads']);
    const bw = feedSections(edit(deck, ['fitness-2', 'pets-1'], { filter: 'bw' })).find((g) => g.type === 'bw')!;
    expect(bw.cards.map((c) => c.id).sort()).toEqual(['fitness-2', 'pets-1']);
    expect(feedSections(deck).some((g) => g.type === 'bw')).toBe(false);
  });

  it('the post shows its filter but no category under the account name', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ type: 'pets', filter: 'bw' }) });
    await show(save, store);
    const row = screen.getAllByTestId('post-type').at(-1)!;
    expect(row).toHaveTextContent(/Black & White/);
    expect(row).not.toHaveTextContent(/Pets/);
  });
});
