/** Shop interactions: buy an offer, open a pack, pick from the carousel. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { ensureShop } from '../../game/shop';
import { useRunStore } from '../../state/runStore';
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
  useRunStore.setState({ save: ensureShop(makeSave({ day: 2, dopamine: 100000, history: ['played'] })), screen: { name: 'home' } });
});

describe('shop', () => {
  it('tap an offer → its card → Buy: sold, card closes', async () => {
    await render(<App />);
    const offer = useRunStore.getState().save!.shop!.offers[0];
    await fireEvent.press(screen.getByTestId(`offer-${offer.id}`));
    await fireEvent.press(screen.getByTestId(`buy-${offer.id}`));
    expect(useRunStore.getState().save!.shop!.offers[0].sold).toBe(true);
    expect(screen.queryByTestId('offer-sheet')).toBeNull();
  });

  it('open a pack, pick a card: it leaves the carousel and the pack closes after the last pick', async () => {
    await render(<App />);
    const pack = useRunStore.getState().save!.shop!.packs[0];
    await fireEvent.press(screen.getByTestId(`pack-${pack.id}`));
    expect(useRunStore.getState().save!.openPack).toBeTruthy();
    await settle();
    const reveal = screen.queryByTestId('pack-reveal');
    if (reveal) await fireEvent.press(reveal);
    await settle();
    const op = useRunStore.getState().save!.openPack!;
    const total = op.choices.length;
    const picks = op.picksLeft;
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
    await fireEvent.press(screen.getByTestId(`pick-${op.choices[0].key}`));
    await settle(600);
    expect(useRunStore.getState().save!.openPack!.picksLeft).toBe(1);
    expect(screen.queryByTestId(`pick-${op.choices[0].key}`)).toBeNull();
    expect(screen.getAllByTestId(/^pick-/)).toHaveLength(op.choices.length - 1);
    await fireEvent.press(screen.getByTestId(`pick-${op.choices[1].key}`));
    await settle(600);
    expect(useRunStore.getState().save!.openPack).toBe(null);
    expect(screen.queryByTestId('pack-modal')).toBeNull();
  });

  it('Skip closes the pack', async () => {
    await render(<App />);
    await fireEvent.press(screen.getByTestId(`pack-${useRunStore.getState().save!.shop!.packs[0].id}`));
    await settle();
    const reveal = screen.queryByTestId('pack-reveal');
    if (reveal) await fireEvent.press(reveal);
    await settle();
    await fireEvent.press(screen.getByTestId('pack-skip'));
    expect(useRunStore.getState().save!.openPack).toBe(null);
  });
});
