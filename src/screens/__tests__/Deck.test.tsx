/**
 * The deck on screen: the Deck tab of the night options, the deck between nights (week screen), the
 * deck item pick, and the buttons turned off by feature flags.
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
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
  it('shows tonight\'s deck by suit with rare / viral counts', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { deck: applyDeckChange(save.deck, ['pets-0'], { kind: 'rarity', rarity: 'viral' }, 1) }, { overlay: 'options' });
    await show(save, store);
    await fireEvent.press(screen.getByTestId('opt-tab-deck'));
    expect(screen.getByTestId('opt-deck')).toBeTruthy();
    expect(screen.getByTestId('deck-view-summary').props.children.join('')).toContain('64 posts · 0 rare · 1 viral');
    for (const t of ['pets', 'fitness', 'food', 'travel', 'ads']) expect(screen.getByTestId(`deck-view-${t}`)).toBeTruthy();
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
    for (const id of ['share-button', 'report-button', 'save-button', 'follow-button', 'go-to-sleep']) expect(screen.queryAllByTestId(id)).toHaveLength(0);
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
