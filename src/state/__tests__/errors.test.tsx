/** The game's errors: written on the phone, sent to our Worker with where they happened, and a screen instead of a blank one. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

jest.mock('../phone', () => ({ phoneId: async () => 'phone-a' }));
// (not `fetch`: opening the game again puts the real one back)
const mockPost = jest.fn();
let mockIds = 0;
jest.mock('../../server', () => ({ post: (...a: unknown[]) => mockPost(...a), randomId: () => `id${++mockIds}` }));
type Mod = typeof import('../errors');
interface Sent { phone: string; error: import('../errors').ErrorReport }
const KEY = 'doomscroll/errors/v1';
const settle = () => new Promise((r) => setTimeout(r, 20));
const G = globalThis as unknown as { ErrorUtils: { getGlobalHandler(): unknown; setGlobalHandler(h: unknown): void } };

let sent: Sent[];
let status: number;
let handler: (e: unknown, fatal?: boolean) => void;
const before = jest.fn();
const was = G.ErrorUtils;
/** The game opens */
const open = (): Mod => {
  let m!: Mod;
  jest.isolateModules(() => void (m = require('../errors')));
  return m;
};
beforeEach(async () => {
  await AsyncStorage.clear();
  sent = [];
  status = 204;
  before.mockClear();
  mockPost.mockImplementation(async (path: string, body: Sent) => {
    if (status === 204 && path === '/errors') sent.push(body);
    return { ok: status < 300, status };
  });
  G.ErrorUtils = { getGlobalHandler: () => before, setGlobalHandler: (h) => void (handler = h as typeof handler) };
});
afterAll(() => void (G.ErrorUtils = was));

it('one that closes the game is written before it closes, with where it was, and sent once', async () => {
  const m = open();
  m.errorsAt(() => ({ screen: 'night', run: 'abcdefgh1' }));
  await m.watchErrors(true);
  const e = new TypeError('x is not a function');
  before.mockImplementation(async () => expect(await AsyncStorage.getItem(KEY)).toBeTruthy());
  handler(e, true);
  expect(before).not.toHaveBeenCalled();
  await settle();
  expect(before).toHaveBeenCalledWith(e, true);
  handler(e, true);
  await settle();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ phone: 'phone-a', error: { screen: 'night', run: 'abcdefgh1', fatal: true, message: 'TypeError: x is not a function' } });
  expect(sent[0].error.stack).toBeTruthy();
});

it('no connection: it goes the next time the game opens', async () => {
  status = 500;
  const m = open();
  await m.watchErrors(true);
  await m.reportError(new Error('a'));
  await settle();
  expect(sent).toHaveLength(0);
  status = 204;
  await open().watchErrors(true);
  await settle();
  expect(sent.map((s) => s.error.message)).toEqual(['Error: a']);
  expect(await AsyncStorage.getItem(KEY)).toBe('[]');
});

it('never too many or too long, and one the server refuses is let go', async () => {
  const m = open();
  await m.watchErrors(true);
  status = 400;
  await m.reportError('not even an Error');
  await settle();
  expect(await AsyncStorage.getItem(KEY)).toBe('[]');
  status = 204;
  for (let i = 0; i < 30; i++) await m.reportError(new Error(`${i}${'x'.repeat(9000)}`));
  await settle();
  expect(sent.length).toBeLessThanOrEqual(10);
  for (const { error } of sent) expect([error.message.length <= 500, error.stack!.length <= 4000]).toEqual([true, true]);
});

it('while we make the game nothing is sent, and errors are left alone', async () => {
  const m = open();
  const set = jest.spyOn(G.ErrorUtils, 'setGlobalHandler');
  await m.watchErrors();
  await m.reportError(new Error('a'));
  await settle();
  expect(set).not.toHaveBeenCalled();
  expect(sent).toHaveLength(0);
});

it('one while drawing shows its screen, and its button goes back to the game', async () => {
  const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
  const { ErrorCatcher } = require('../../components/ErrorScreen') as typeof import('../../components/ErrorScreen');
  let broken = true;
  const Game = () => {
    if (broken) throw new Error('boom');
    return <Text>the game</Text>;
  };
  const onMenu = jest.fn(() => void (broken = false));
  await render(<ErrorCatcher onMenu={onMenu}><Game /></ErrorCatcher>);
  expect(screen.getByTestId('error-screen')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('error-menu'));
  expect(onMenu).toHaveBeenCalledTimes(1);
  expect(screen.getByText('the game')).toBeTruthy();
  quiet.mockRestore();
});
