/** The game's vibration comes from one place: src/haptics.ts, and components/Pressable.tsx for all that's tapped. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { dragBy, hold, letGo, moveOn } from '../../test/gestures';
import { LoadoutBar } from '../components/LoadoutBar';
import { Pressable } from '../components/Pressable';
import { FRIENDS } from '../game/friends';
import { haptic } from '../haptics';

const impact = jest.mocked(Haptics.impactAsync);
const notify = jest.mocked(Haptics.notificationAsync);
const select = jest.mocked(Haptics.selectionAsync);
beforeEach(() => [impact, notify, select].forEach((f) => f.mockClear()));

const SRC = join(__dirname, '..');
const files = (readdirSync(SRC, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'));
const using = (what: RegExp) => files.filter((f) => what.test(readFileSync(join(SRC, f), 'utf8'))).map((f) => f.replace(/\\/g, '/'));

it('nobody skips it: only haptics.ts uses expo-haptics, only Pressable.tsx uses the plain Pressable', () => {
  expect(using(/from 'expo-haptics'/)).toEqual(['haptics.ts']);
  expect(using(/import \{[^}]*\b(Pressable|Touchable\w+)\b[^}]*\} from 'react-native'/)).toEqual(['components/Pressable.tsx']);
});

it('a tap vibrates; one whose action vibrated adds nothing; null and disabled: none', async () => {
  await render(
    <>
      <Pressable testID="plain" onPress={() => {}} />
      <Pressable testID="like" onPress={() => haptic('success')} />
      <Pressable testID="none" haptic={null} onPress={() => {}} />
      <Pressable testID="off" disabled onPress={() => {}} />
    </>,
  );
  await fireEvent.press(screen.getByTestId('plain'));
  expect(impact).toHaveBeenCalledTimes(1);
  for (const id of ['like', 'none', 'off']) await fireEvent.press(screen.getByTestId(id));
  expect(impact).toHaveBeenCalledTimes(1);
  expect(notify).toHaveBeenCalledTimes(1);
});

it('a friend dragged in the bar: picked up, over a new place, let go; one that can not move: nothing', async () => {
  const [a, b] = FRIENDS;
  const bar = await render(<LoadoutBar friends={[a.id, b.id]} onMoveFriend={jest.fn()} />);
  const it = () => screen.getByTestId(`friend-${a.id}`);
  await hold(it(), 10, 0);
  expect(impact.mock.calls).toEqual([['medium']]);
  expect(select).not.toHaveBeenCalled();
  await moveOn(it(), 60, 0);
  expect(select).toHaveBeenCalledTimes(1);
  impact.mockClear();
  await letGo(it(), 70, 0);
  expect(impact.mock.calls).toEqual([['light']]);
  impact.mockClear();
  await bar.rerender(<LoadoutBar friends={[a.id, b.id]} />);
  await dragBy(it(), 70, 0);
  expect(impact).not.toHaveBeenCalled();
});
