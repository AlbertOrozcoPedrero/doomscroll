/** The minigames on screen: each opens with its ad, plays, and ends once. Their rules are in fakeAdGames.test.ts and skipBeat.test.ts */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { spotAt, newBath, DOG_X } from '../../components/minigames/bathLogic';
import { BathTime } from '../../components/minigames/BathTime';
import { SLOT_X } from '../../components/minigames/orderLogic';
import { FinalBoarding } from '../../components/minigames/FinalBoarding';
import { chibi, starOf } from '../../components/minigames/kit';
import { MinigameHost } from '../../components/minigames/MinigameHost';
import { OrderUp } from '../../components/minigames/OrderUp';
import { BASE } from '../../game/balance';
import { CHARACTERS } from '../../game/characters';
import { MINIGAMES } from '../../game/minigames';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const pass = async (s: number) => {
  for (let i = 0; i < s * 10; i++) await act(async () => { jest.advanceTimersByTime(100); });
};
const ev = (pageX: number, pageY: number) => ({ nativeEvent: { pageX, pageY } });

it.each(MINIGAMES.map((g) => g.id))('%s: its ad first (a tap skips it), then the game', async (id) => {
  await render(<MinigameHost visible gameId={id} b={BASE} onDone={() => {}} />);
  await fireEvent.press(screen.getByTestId('game-start'));
  await pass(2.7);
  expect(screen.getByText('FAIL')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('game-ad-skip'));
  expect(screen.queryByTestId('game-ad')).toBeNull();
  await pass(0.5);
  expect(screen.getByTestId({ skipBeat: 'skip-beat', bath: 'bath-time', orderUp: 'order-up', boarding: 'final-boarding' }[id]!)).toBeTruthy();
});

it('Bath Time: a finger that never lets go gets soaked and loses, once', async () => {
  const onEnd = jest.fn();
  await render(<BathTime b={BASE} onEnd={onEnd} />);
  await pass(1);
  const u = 1334 / 700;
  const { y } = spotAt(newBath(BASE.playables.bath, () => 0.5), 1);
  const go = (type: string, x: number) => fireEvent(screen.getByTestId('bath-time'), type, ev((750 - 360 * u) / 2 + x * u, y * u));
  await go('responderGrant', DOG_X);
  for (let i = 0; i < 120 && !onEnd.mock.calls.length; i++) {
    await go('responderMove', DOG_X + (i % 2 ? 9 : -9));
    await pass(0.2);
  }
  expect(onEnd.mock.calls).toEqual([[false]]);
});

it('Order Up!: a tap on the counter gets a dish', async () => {
  const onEnd = jest.fn();
  await render(<OrderUp b={BASE} onEnd={onEnd} player={{ character: 'bruno', feed: 'both' }} />);
  await pass(0.3);
  // (the test screen is 750 × 1334: the board is 1.9 times as big, with a margin on the sides)
  const u = 1334 / 700;
  await fireEvent(screen.getByTestId('order-up'), 'responderGrant', ev((750 - 360 * u) / 2 + SLOT_X[1] * u, 650 * u));
  await pass(1);
  expect(screen.getByText(/^[1-3]$/)).toBeTruthy(); // it's being made again
  await pass(40);
  expect(onEnd.mock.calls).toEqual([[false]]);
});

it('Final Boarding: runs to the plane and ends once', async () => {
  const onEnd = jest.fn();
  await render(<FinalBoarding b={BASE} onEnd={onEnd} />);
  await fireEvent(screen.getByTestId('final-boarding'), 'responderGrant', ev(300, 900));
  await fireEvent(screen.getByTestId('final-boarding'), 'responderMove', ev(100, 900));
  await pass(40);
  expect(onEnd).toHaveBeenCalledTimes(1);
});

it('who stars: you, if you play as somebody of that category; else the setting decides', () => {
  expect(starOf('bianca', { character: 'mei', feed: 'boys' }, 0)).toBe('mei');
  expect(starOf('bianca', { character: 'freya', feed: 'boys' }, 0)).toBe('bruno');
  expect(starOf('sol', undefined, 0)).toBe('sol');
});

it('every character has a picture for each pose the games use', () => {
  for (const c of CHARACTERS) for (const mood of ['hello', 'excited', 'win', 'bust'] as const) expect(chibi(c.id, mood).src).toBeDefined();
});
