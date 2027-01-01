/** Every form a post takes shows its filter, hashtag and rarity: your hand, what's coming, your saved posts, the scoring. */
import { act, render, screen, within } from '@testing-library/react-native';
import type { HandScore } from '../../game/hands';
import type { Post } from '../../game/types';
import { HandScoreLayer } from '../HandScoreLayer';
import { HandTracker } from '../HandTracker';
import { SavedPosts } from '../SavedPosts';
import { Animated } from 'react-native';
import { UpcomingStrip } from '../UpcomingStrip';

jest.useFakeTimers();
const LAYERS = { rarity: 'trending', filter: 'goldhour', seal: 'duet' } as const;
const post = { id: 'p1', type: 'pets', pic: 'hana-1', colors: ['#fff', '#000'], ...LAYERS } as unknown as Post;

it('in your hand: the frame and the marks; none on a plain one or an Ad', async () => {
  const card = { type: 'pets' as const, seen: 5, liked: true };
  await render(<HandTracker pot={{ posts: [{ ...card, id: 'a', ...LAYERS }, { ...card, id: 'b' }, { ...card, id: 'c', type: 'ads', dead: true, ...LAYERS }] }} size={5} value={null} scoredIds={new Set()} />);
  const a = within(screen.getByTestId('hand-card-a'));
  expect(a.getByTestId('look-rarity-trending')).toBeTruthy();
  expect(a.getByTestId('mini-filter-goldhour')).toBeTruthy();
  expect(a.getByTestId('mini-seal-duet')).toBeTruthy();
  for (const id of ['b', 'c']) expect(within(screen.getByTestId(`hand-card-${id}`)).queryAllByTestId(/^(mini|look)-/)).toHaveLength(0);
});

it("what's coming: every rarity has its frame, and the marks", async () => {
  await render(<UpcomingStrip current={{ ...post, id: 'now', index: 0, rarity: undefined, filter: undefined, seal: undefined } as unknown as Post} scroll={new Animated.Value(0)} at={new Animated.Value(0)} index={0} back={new Animated.Value(0)} height={600} posts={(['rare', 'trending', 'viral'] as const).map((rarity, i) => ({ ...post, id: rarity, index: i + 1, rarity }))} />);
  // the post on screen first, with the arrow on it
  expect(screen.getAllByTestId('upcoming-cell')).toHaveLength(4); // (the last one: past the end, unseen until it comes in)
  expect(screen.getByTestId('upcoming-arrow')).toBeTruthy();
  for (const r of ['rare', 'trending', 'viral']) expect(screen.getByTestId(`look-rarity-${r}`)).toBeTruthy();
  expect(screen.getAllByTestId('mini-filter-goldhour')).toHaveLength(3);
  expect(screen.getAllByTestId('mini-seal-duet')).toHaveLength(3);
});

it("what's coming, with its layers hidden: only the categories", async () => {
  await render(<UpcomingStrip layers={false} current={{ ...post, id: 'now', index: 0 } as unknown as Post} scroll={new Animated.Value(0)} at={new Animated.Value(0)} index={0} back={new Animated.Value(0)} height={600} posts={(['rare', 'trending', 'viral'] as const).map((rarity, i) => ({ ...post, id: rarity, index: i + 1, rarity }))} />);
  expect(screen.getAllByTestId('upcoming-cell')).toHaveLength(4);
  expect(screen.queryAllByTestId(/^(mini|look)-/)).toHaveLength(0);
});

it('saved: its filter on the picture, its frame and its icons', async () => {
  await render(<SavedPosts posts={[post]} width={110} onPick={jest.fn()} />);
  for (const id of ['look-filter-goldhour', 'look-rarity-trending', 'saved-0-seal-duet', 'saved-0-type']) expect(screen.getByTestId(id)).toBeTruthy();
});

it('scoring: its filter on the picture, its frame and its icons', async () => {
  const hand = { id: 'none', types: ['pets'], postIds: ['p1', 'p2'], runSizes: [2], postLayers: [LAYERS, {}], liked: [true, true], scored: [true, true], chips: 0, baseMult: 1, cards: [[], []], points: 0, mult: 1, total: 0, extra: 0, steps: [], at: 2 } as HandScore;
  await render(<HandScoreLayer queue={[hand]} to={{ x: 0, y: 0 }} screenW={400} artOf={() => 1} onHaptic={jest.fn()} onLand={jest.fn()} onNext={jest.fn()} />);
  await act(async () => void jest.advanceTimersByTime(120));
  const first = within(screen.getByTestId('hand-score-card-0'));
  for (const id of ['look-filter-goldhour', 'hand-score-frame-trending', 'hand-score-icons-0-seal-duet']) expect(first.getByTestId(id)).toBeTruthy();
  expect(within(screen.getByTestId('hand-score-card-1')).queryByTestId(/look-filter|hand-score-frame/)).toBeNull();
});
