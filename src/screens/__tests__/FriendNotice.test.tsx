/** Friends that act outside a night show it: a toast (avatar, name, what happened) after the pack animation, then it's dismissed. */
import { act, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { ensureShop, PACK_MAP } from '../../game/shop';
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

describe('friend notices', () => {
  it('The Dreamer: opening a pack shows "[avatar] The Dreamer · <item>" once the pack is closed, then it goes away', async () => {
    const base = ensureShop(makeSave({ day: 2, dopamine: 100000, history: ['played'], friends: ['dreamer'], items: [] }));
    const itemPack = Object.values(PACK_MAP).find((p) => p.kind === 'items' && p.weight > 0)!;
    useRunStore.setState({ save: { ...base, shop: { ...base.shop!, packs: [{ id: 'pk', packId: itemPack.id, sold: false }] } }, screen: { name: 'home' } });
    await render(<App />);
    await act(async () => useRunStore.getState().openPack('pk'));
    const s = useRunStore.getState().save!;
    expect(s.items).toHaveLength(1);
    expect(s.friendNotices?.[0]).toMatchObject({ friend: 'dreamer', item: s.items[0] });
    // not under the pack animation
    expect(screen.queryByTestId('friend-notice')).toBeNull();
    await act(async () => useRunStore.getState().closePack());
    await settle(300);
    expect(screen.getByTestId('friend-notice')).toBeTruthy();
    expect(screen.getByText('The Dreamer')).toBeTruthy();
    await settle(4000);
    expect(useRunStore.getState().save!.friendNotices ?? []).toHaveLength(0);
    expect(screen.queryByTestId('friend-notice')).toBeNull();
  });
});
