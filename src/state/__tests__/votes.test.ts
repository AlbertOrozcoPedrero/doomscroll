/** The gallery's votes: kept on the phone, and only what changed is sent, counted once. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadVotes, sendVotes, useVotes } from '../votes';

const bodies: { id: string; votes: unknown[] }[] = [];
let answer: () => Promise<{ ok: boolean; status: number }>;
const { vote } = useVotes.getState();

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  useVotes.setState({ mine: {}, counted: {}, batch: null });
  bodies.length = 0;
  answer = async () => ({ ok: true, status: 204 });
  global.fetch = jest.fn(async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    return answer();
  }) as never;
});
afterEach(() => jest.useRealTimers());

it('sends what changed, then only what changes next; nothing but the picture and the vote', async () => {
  vote('hana-7', 1);
  vote('mei-2', -1);
  await sendVotes();
  expect(bodies).toEqual([{ id: expect.stringMatching(/^[a-z0-9]{20}$/), votes: [{ pic: 'hana-7', from: 0, to: 1 }, { pic: 'mei-2', from: 0, to: -1 }] }]);
  vote('hana-7', -1);
  vote('mei-2', -1);
  await sendVotes();
  expect(bodies[1].votes).toEqual([{ pic: 'hana-7', from: 1, to: -1 }, { pic: 'mei-2', from: -1, to: 0 }]);
  expect(bodies[1].id).not.toBe(bodies[0].id);
  await sendVotes();
  expect(bodies).toHaveLength(2);
});

it('a vote taken back before it was sent is never sent', async () => {
  vote('hana-7', 1);
  vote('hana-7', 1);
  await sendVotes();
  expect(bodies).toEqual([]);
});

it('no connection: the same batch goes again after the game restarts, then what changed meanwhile', async () => {
  answer = async () => { throw new Error('offline'); };
  vote('hana-7', 1);
  await sendVotes();
  vote('hana-7', -1);
  await jest.advanceTimersByTimeAsync(0);
  useVotes.setState({ mine: {}, counted: {}, batch: null });
  answer = async () => ({ ok: true, status: 204 });
  await loadVotes();
  expect(useVotes.getState().mine).toEqual({ 'hana-7': -1 });
  expect(bodies[1]).toEqual(bodies[0]);
  expect(bodies[2].votes).toEqual([{ pic: 'hana-7', from: 1, to: -1 }]);
});

it('taps in a row go together, a moment later', async () => {
  vote('hana-7', 1);
  vote('hana-8', 1);
  await jest.advanceTimersByTimeAsync(3000);
  expect(bodies).toHaveLength(1);
  expect(bodies[0].votes).toHaveLength(2);
});
