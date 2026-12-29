/** The gallery's votes: kept on the phone, and only what changed is sent, with the phone's id so each has one vote per picture. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadTotals, loadVotes, sendVotes, tallyOf, useVotes } from '../votes';

const mockPhone = jest.fn(async () => 'phone-a');
jest.mock('../phone', () => ({ phoneId: () => mockPhone() }));
const bodies: { phone: string; votes: unknown[] }[] = [];
let answer: () => Promise<{ ok: boolean; status: number }>;
const { vote } = useVotes.getState();

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  useVotes.setState({ mine: {}, counted: {}, phone: null, totals: null });
  bodies.length = 0;
  answer = async () => ({ ok: true, status: 204 });
  global.fetch = jest.fn(async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    return answer();
  }) as never;
});
afterEach(() => jest.useRealTimers());

it('sends the votes that changed as they are now, with the phone id and nothing else', async () => {
  vote('hana-7', 1);
  vote('mei-2', -1);
  await sendVotes();
  expect(bodies).toEqual([{ phone: 'phone-a', votes: [{ pic: 'hana-7', vote: 1 }, { pic: 'mei-2', vote: -1 }] }]);
  vote('hana-7', -1);
  vote('mei-2', -1);
  await sendVotes();
  expect(bodies[1].votes).toEqual([{ pic: 'hana-7', vote: -1 }, { pic: 'mei-2', vote: 0 }]);
  await sendVotes();
  expect(bodies).toHaveLength(2);
});

it('a vote taken back before it was sent is never sent', async () => {
  vote('hana-7', 1);
  vote('hana-7', 1);
  await sendVotes();
  expect(bodies).toEqual([]);
});

it.each([['no connection', async () => { throw new Error('offline'); }], ['too many from this address today', async () => ({ ok: false, status: 429 })]])('%s: they go when the game opens again, as they are by then', async (_, fails) => {
  answer = fails;
  vote('hana-7', 1);
  await sendVotes();
  vote('hana-7', -1);
  await jest.advanceTimersByTimeAsync(0);
  useVotes.setState({ mine: {}, counted: {}, phone: null });
  answer = async () => ({ ok: true, status: 204 });
  await loadVotes();
  expect(useVotes.getState().mine).toEqual({ 'hana-7': -1 });
  expect(bodies.at(-1)!.votes).toEqual([{ pic: 'hana-7', vote: -1 }]);
});

it('the id stays with the votes: the save copied to another phone is still the same voter', async () => {
  vote('hana-7', 1);
  await sendVotes();
  useVotes.setState({ mine: {}, counted: {}, phone: null });
  mockPhone.mockResolvedValue('phone-b');
  await loadVotes();
  vote('hana-7', -1);
  await sendVotes();
  expect(bodies.map((b) => b.phone)).toEqual(['phone-a', 'phone-a']);
  mockPhone.mockResolvedValue('phone-a');
});

it('votes sent before they had an id go again with it', async () => {
  await AsyncStorage.setItem('doomscroll/votes/v1', JSON.stringify({ mine: { 'hana-7': 1 }, counted: { 'hana-7': 1 }, batch: null }));
  await loadVotes();
  expect(bodies).toEqual([{ phone: 'phone-a', votes: [{ pic: 'hana-7', vote: 1 }] }]);
});

it('taps in a row go together, a moment later', async () => {
  vote('hana-7', 1);
  vote('hana-8', 1);
  await jest.advanceTimersByTimeAsync(3000);
  expect(bodies).toHaveLength(1);
  expect(bodies[0].votes).toHaveLength(2);
});

it('the totals follow your vote at once, and yours is never counted twice', async () => {
  const tally = () => tallyOf(useVotes.getState(), 'hana-7');
  vote('hana-7', 1);
  await sendVotes();
  expect(tally()).toBeNull();
  // (the 5 likes include yours)
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ 'hana-7': { likes: 5, dislikes: 2 } }) })) as never;
  await loadTotals();
  expect(tally()).toEqual({ likes: 5, dislikes: 2 });
  vote('hana-7', -1);
  expect(tally()).toEqual({ likes: 4, dislikes: 3 });
  await sendVotes();
  expect(tally()).toEqual({ likes: 4, dislikes: 3 });
  vote('hana-7', -1);
  expect(tally()).toEqual({ likes: 4, dislikes: 2 });
  expect(tallyOf(useVotes.getState(), 'mei-1')).toEqual({ likes: 0, dislikes: 0 });
});
