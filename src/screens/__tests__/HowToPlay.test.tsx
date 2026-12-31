/** How to play: from the menu, and before a new player's first run; its numbers are balance.ts's, and its last page starts the guided run. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { randomPic } from '../../components/randomPic';
import { endGuide, useGuide } from '../../state/guide';
import { useRunStore } from '../../state/runStore';
import { MenuScreen } from '../MenuScreen';

const menu = async (over: object, more: object = {}) => {
  const save = makeSave(over);
  useRunStore.setState({ save, kept: null, screen: { name: 'menu' } });
  await render(<MenuScreen save={save} canContinue={save.day > 1} onContinue={() => {}} onNewRun={() => {}} onAbandon={() => {}} {...more} />);
  await act(async () => {});
};
const tap = (id: string) => fireEvent.press(screen.getByTestId(id));
afterEach(() => act(() => endGuide()));

it('from the menu: eight pages, then the guided run', async () => {
  await menu({ day: 4 });
  await tap('menu-how-to');
  expect(screen.getAllByTestId(/^how-to-page-/)).toHaveLength(8);
  expect(screen.getByTestId('how-to-play')).toHaveTextContent(/You\s*have\s*20\s*Likes\s*per\s*target/);
  expect(screen.getByTestId('how-to-play')).toHaveTextContent(/Beat\s*all\s*8\s*bosses\s*to\s*win/);
  for (let i = 0; i < 7; i++) await tap('how-to-next');
  await tap('how-to-guided');
  expect(useGuide.getState().step).toBe(0);
  expect(useRunStore.getState().kept!.day).toBe(4);
});

it("before a new player's first run, once; Skip goes on to it", async () => {
  await menu({ day: 1, firstNightDone: false });
  await tap('menu-new-run');
  expect(screen.queryByTestId('start-run')).toBeNull();
  await tap('how-to-skip');
  expect(screen.queryByTestId('how-to-play')).toBeNull();
  expect(screen.getByTestId('start-run')).toBeTruthy();
});

it('not before anyone else\'s, nor right after the guided run', async () => {
  await menu({ day: 1, firstNightDone: true });
  await tap('menu-new-run');
  expect(screen.getByTestId('start-run')).toBeTruthy();
  await screen.unmount();
  await menu({ day: 1, firstNightDone: false }, { starting: true });
  expect(screen.getByTestId('start-run')).toBeTruthy();
});

it('there is always a picture behind what a target paid (retired ones leave gaps)', () => {
  for (let seed = 1; seed <= 300; seed++) for (const feed of ['girls', 'boys', 'both'] as const) expect(randomPic({ seed, day: 3, feed }, 'payout')).toBeDefined();
});
