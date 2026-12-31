/**
 * The deck on screen: the Your feed sheet at night (its rail button).
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { dealtThisPass, startingDeck } from '../../game/deck';
import { feedSections } from '../../components/DeckCards';
import { makeNightStore, makeSave, postOf } from '../../../test/fixtures';
import { postValues } from '../../game/shop';
import { DeckCard, SaveData } from '../../game/types';
import { NightStore } from '../../state/nightStore';
import { useRunStore } from '../../state/runStore';
import { NightScreen } from '../NightScreen';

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

describe('Your feed sheet at night', () => {
  it('shows tonight\'s deck by suit, with no totals', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { deck: edit(save.deck, ['pets-0'], { rarity: 'viral' }) }, { overlay: 'feed' });
    await show(save, store);
    expect(screen.queryByTestId('night-feed-view-summary')).toBeNull();
    expect(screen.queryByTestId('night-feed-view-legend')).toBeNull();
    for (const t of ['pets', 'fitness', 'food', 'travel', 'ad']) expect(screen.getByTestId(`night-feed-view-${t}`)).toBeTruthy();
  });

  it('the options sheet has no Feed tab: Bosses opens first', async () => {
    const save = makeSave();
    const store = makeNightStore(save, {}, { overlay: 'options' });
    await show(save, store);
    expect(screen.getByTestId('opt-bosses')).toBeTruthy();
    const tabs = screen.getAllByRole('tab').map((t) => t.props.testID);
    expect(tabs).toEqual(['opt-tab-bosses', 'opt-tab-effects']);
  });

  it("it opens on what remains: only the posts still to come, and the counts are theirs", async () => {
    const save = makeSave();
    const store = makeNightStore(save, {}, { overlay: 'feed' });
    await show(save, store);
    const { deck } = store.getState().night;
    const seen = dealtThisPass(store.getState().night);
    expect(seen.size).toBeGreaterThan(0);
    for (const c of deck!) expect(!!screen.queryByTestId(`night-feed-view-card-${c.id}`)).toBe(!seen.has(c.id));
    expect(screen.getByTestId('night-feed-view-sub').props.children).toBe(`${deck!.length - seen.size} of ${deck!.length} posts left`);
    for (const t of ['pets', 'fitness', 'food', 'travel'] as const) expect(screen.getByTestId(`night-feed-view-count-${t}`)).toHaveTextContent(String(deck!.filter((c) => c.type === t && !seen.has(c.id)).length));
  });

  it('the whole feed: posts already scrolled by this pass are greyed out, the rest are not', async () => {
    const save = makeSave();
    const store = makeNightStore(save, {}, { overlay: 'feed' });
    await show(save, store);
    await fireEvent.press(screen.getByTestId('night-feed-view-which-whole'));
    const night = store.getState().night;
    const seen = dealtThisPass(night);
    expect(screen.getByTestId('night-feed-view-sub').props.children).toBe(`${night.deck!.length} posts`);
    const opacity = (id: string) => StyleSheet.flatten(screen.getByTestId(`night-feed-view-card-${id}`).props.style).opacity;
    for (const c of night.deck!) expect(opacity(c.id)).toBe(seen.has(c.id) ? 0.35 : 1);
  });
});

describe('Feed view: badges and tags', () => {
  it('each post shows its edition badge and its seal; tap one: what it has and what it gives', async () => {
    const save = makeSave();
    let deck = edit(save.deck, ['pets-0', 'food-1'], { rarity: 'trending' });
    deck = edit(deck, ['pets-0'], { seal: 'duet' });
    const store = makeNightStore(save, { deck }, { overlay: 'feed' });
    await show(save, store);
    expect(screen.getByTestId('night-feed-view-card-pets-0-edition-trending')).toBeTruthy();
    expect(screen.getByTestId('night-feed-view-card-pets-0-seal-duet')).toBeTruthy();
    expect(screen.getByTestId('night-feed-view-card-food-1-edition-trending')).toBeTruthy();
    expect(screen.queryByTestId('night-feed-view-card-food-1-seal-duet')).toBeNull();
    await fireEvent.press(screen.getByTestId('night-feed-view-card-pets-0-tap'));
    await act(async () => void jest.advanceTimersByTime(100)); // (it measures where the post is)
    expect(screen.getByTestId('post-info-pets-0')).toBeTruthy();
    expect(screen.getByTestId('post-info-values-pets-0')).toBeTruthy();
    expect(screen.getAllByText('#duet').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Trending').length).toBeGreaterThan(0);
    // another post: one tap opens its info instead
    await fireEvent.press(screen.getByTestId('night-feed-view-card-food-1-tap'));
    await act(async () => void jest.advanceTimersByTime(100));
    expect(screen.queryByTestId('post-info-pets-0')).toBeNull();
    expect(screen.getByTestId('post-info-food-1')).toBeTruthy();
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
    const store = makeNightStore(save, { deck }, { overlay: 'feed' });
    await show(save, store);
    // (on its picture)
    expect(screen.getAllByTestId('look-filter-sparkle').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId('night-feed-view-card-food-2-tap'));
    await act(async () => void jest.advanceTimersByTime(100));
    // named once: its own line, with what it does (no chip by the title too)
    expect(screen.queryByTestId('filter-chip-sparkle')).toBeNull();
    expect(screen.getByTestId('post-info-food-2')).toHaveTextContent(/Sparkle/);
  });

  it('a post\'s info, always in this order: name, Seen / Like, rarity, filter, hashtag (each named once)', async () => {
    const save = makeSave();
    const deck = edit(save.deck, ['food-2'], { filter: 'sparkle', rarity: 'rare', seal: 'duet' });
    const store = makeNightStore(save, { deck }, { overlay: 'feed' });
    await show(save, store);
    await fireEvent.press(screen.getByTestId('night-feed-view-card-food-2-tap'));
    await act(async () => void jest.advanceTimersByTime(100));
    const info = screen.getByTestId('post-info-food-2');
    const text = (n: { children: unknown[] }): string => n.children.map((c) => (typeof c === 'string' ? c : text(c as { children: unknown[] }))).join(' ');
    const all = text(info as unknown as { children: unknown[] }).replace(/\s+/g, ' ');
    const at = ['Food post', '+100 Dopamine in its hit', 'Sparkle', '#duet'].map((w) => all.indexOf(w));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(all.split('Sparkle').length - 1).toBe(1);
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
    expect(screen.getByTestId('hud-clout-tonight')).toHaveTextContent('+1');
  });
});

describe('Your feed: one grid, counts that filter, kept pictures', () => {
  it('each category starts with its icon; posts with a layer come first; a count shows only its category', async () => {
    const save = makeSave();
    const deck = edit(edit(save.deck, ['fitness-3'], { rarity: 'viral', pic: 'freya-2' }), ['fitness-1'], { seal: 'duet' });
    const store = makeNightStore(save, { deck }, { overlay: 'feed' });
    await show(save, store);
    await fireEvent.press(screen.getByTestId('night-feed-view-which-whole'));
    const fitness = deck.filter((c) => c.type === 'fitness').length;
    // the order in the grid: the icon, then the posts with a layer (in the feed's order), then the plain ones
    const ids = screen.getAllByTestId(/^night-feed-view-(fitness$|card-fitness-\d+$)/).map((v) => v.props.testID);
    expect(ids.slice(0, 4)).toEqual(['night-feed-view-fitness', 'night-feed-view-card-fitness-1', 'night-feed-view-card-fitness-3', 'night-feed-view-card-fitness-0']);
    expect(screen.getByTestId('night-feed-view-sub').props.children).toBe(`${deck.length} posts`);

    await fireEvent.press(screen.getByTestId('night-feed-view-count-fitness'));
    expect(screen.queryByTestId('night-feed-view-pets')).toBeNull();
    expect(screen.getByTestId('night-feed-view-sub').props.children).toBe(`Fitness · ${fitness} posts`);
    // again: all
    await fireEvent.press(screen.getByTestId('night-feed-view-count-fitness'));
    expect(screen.getByTestId('night-feed-view-pets')).toBeTruthy();
  });
});

describe('Your feed: the numbers on each post', () => {
  it('its dopamine, its scrolls and its likes; a bad post has none', async () => {
    const save = makeSave();
    const bad = save.deck.find((c) => c.type === 'ads') ?? { id: 'ads-0', type: 'ads' as const, rarity: 'common' as const };
    const deck = edit([...save.deck.filter((c) => c.type !== 'ads'), bad], ['pets-0'], { bonus: 20, scrolls: 3, likes: 2 });
    await show(save, makeNightStore(save, { deck }, { overlay: 'feed' }));
    await fireEvent.press(screen.getByTestId('night-feed-view-which-whole'));
    const gives = postValues(save, deck.find((c) => c.id === 'pets-0')!).seen[0];
    expect(gives).toBe(postValues(save, deck.find((c) => c.id === 'pets-1')!).seen[0] + 20);
    const line = (id: string) => screen.getByTestId(`night-feed-view-card-${id}-stats`);
    expect(line('pets-0')).toHaveTextContent(`${gives}32`);
    expect(line('pets-1')).toHaveTextContent(`${gives - 20}00`);
    expect(screen.getByTestId('night-feed-view-card-pets-0-tap').props.accessibilityLabel).toBe(`Pets post, ${gives} Dopamine, Scrolled away 3 times, Liked 2 times`);
    expect(screen.getByTestId(`night-feed-view-card-${bad.id}`)).toBeTruthy();
    expect(screen.queryByTestId(`night-feed-view-card-${bad.id}-stats`)).toBeNull();
  });
});

describe('the Your feed button under Like', () => {
  it('opens your feed during the night', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'p', type: 'pets' }) });
    await show(save, store);
    // under it: posts left this time through your feed
    const night = store.getState().night;
    expect(screen.getByTestId('feed-button')).toHaveTextContent(String(night.deck!.length - dealtThisPass(night).size));
    await fireEvent.press(rail('feed-button'));
    expect(store.getState().overlay).toBe('feed');
    await act(async () => void jest.advanceTimersByTime(400));
    expect(screen.getByTestId('night-feed-view')).toBeTruthy();
  });
});

describe('bad posts in Your feed', () => {
  it('each is its own kind; tap one: its name and what it does', async () => {
    const save = makeSave();
    const deck = [...save.deck.filter((c) => c.type !== 'ads'), ...[0, 1, 2, 3].map((i) => ({ id: `ads-${i}`, type: 'ads' as const, rarity: 'common' as const }))];
    await show({ ...save, deck }, makeNightStore({ ...save, deck }, { deck }, { overlay: 'feed' }));
    const names = [0, 1, 2, 3].map((i) => screen.getByTestId(`night-feed-view-card-ads-${i}-tap`).props.accessibilityLabel);
    expect(names).toEqual(['Ad', 'Your ex', 'Clickbait', 'Rage bait']);
    await fireEvent.press(screen.getByTestId('night-feed-view-card-ads-3-tap'));
    await act(async () => void jest.advanceTimersByTime(100));
    expect(screen.getByTestId('post-info-ads-3')).toHaveTextContent(/Rage bait.*I\s*don’t\s*let\s*you\s*Like/);
  });
});

describe('the info button under Your feed', () => {
  const open = async (o: Parameters<typeof postOf>[0]) => {
    const save = makeSave();
    await show(save, makeNightStore(save, { current: postOf({ id: 'p', ...o }) }));
  };
  const press = async () => {
    await fireEvent.press(rail('info-button'), { nativeEvent: { locationX: 5, locationY: 5, pageX: 300, pageY: 600 } });
    await act(async () => void jest.advanceTimersByTime(100));
  };

  it('the post explains nothing itself; the tooltip says what its rarity, filter and hashtag do, and its own dopamine', async () => {
    await open({ type: 'pets', rarity: 'rare', filter: 'goldhour', seal: 'motivation', baseView: 4, viewReward: 7 });
    expect(screen.queryByText(/wears off|in its hit|per post/)).toBeNull();
    expect(screen.queryByTestId('info-popover')).toBeNull();
    await press();
    const info = screen.getByTestId('post-info-p');
    for (const t of [/Pets post/, /7/, /\+100\s*Dopamine\s*in\s*its\s*hit/, /Gold\s*Hour/, /#motivation/]) expect(info).toHaveTextContent(t);
  });

  it("Sparkle's luck, and what a bad post does", async () => {
    await open({ type: 'pets', filter: 'sparkle', sparkled: { mult: true, clout: 10 } });
    await press();
    expect(screen.getByTestId('post-info-p')).toHaveTextContent(/Lucky:\s*\+15\s*Rush/);
    await screen.unmount();
    await open({ type: 'ads', bad: 'ragebait' });
    await press();
    expect(screen.getByTestId('post-info-p')).toHaveTextContent(/Rage bait.*I\s*don’t\s*let\s*you\s*Like/);
  });
});

describe('Black & White posts (no category)', () => {
  it('Your feed: they leave their category for their own section, after the categories and before the bad posts', () => {
    const deck = [...startingDeck(1), { id: 'ad-x', type: 'ads' as const, rarity: 'common' as const }];
    const sections = feedSections(edit(deck, ['fitness-2', 'pets-1'], { filter: 'bw' })).map((g) => g.type);
    expect(sections.slice(-5)).toEqual(['bw', 'ad', 'ex', 'clickbait', 'ragebait']);
    const bw = feedSections(edit(deck, ['fitness-2', 'pets-1'], { filter: 'bw' })).find((g) => g.type === 'bw')!;
    expect(bw.cards.map((c) => c.id).sort()).toEqual(['fitness-2', 'pets-1']);
    expect(feedSections(deck).some((g) => g.type === 'bw')).toBe(false);
    // each kind of bad post is its own section
    const bad = [0, 1, 2, 3, 4].map((i) => ({ id: `ads-${i}`, type: 'ads' as const, rarity: 'common' as const }));
    expect(feedSections([...startingDeck(1).filter((c) => c.type !== 'ads'), ...bad]).slice(-4).map((g) => [g.type, g.cards.length])).toEqual([['ad', 2], ['ex', 1], ['clickbait', 1], ['ragebait', 1]]);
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
