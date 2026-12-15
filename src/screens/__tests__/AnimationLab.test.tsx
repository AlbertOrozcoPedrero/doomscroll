/**
 * The animation lab (main menu → Animations): a hand built post by post on the strip scores with the real
 * rules and lands in the lab's 🧠 counter; "Score now" plays the moment straight away.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { handDuration } from '../../components/HandScoreLayer';
import { AnimationLabScreen, labPosts } from '../AnimationLabScreen';
import { handOfPosts, scoreHand } from '../../game/hands';
import { getBalance } from '../../game/balance';

jest.useFakeTimers();
const tick = async (ms: number) => {
  for (let t = 0; t < ms; t += 50) await act(async () => void jest.advanceTimersByTime(50));
};
const counter = () => {
  const flat = (c: unknown): string => (typeof c === 'string' || typeof c === 'number' ? String(c) : Array.isArray(c) ? c.map(flat).join('') : c && typeof c === 'object' && 'props' in (c as any) ? flat((c as any).props.children) : '');
  return flat(screen.getByTestId('anim-lab-earned').props.children);
};

describe('labPosts', () => {
  it('makes the chosen hand, with the chosen likes', () => {
    const posts = labPosts('full', 'pictures', 2, 1);
    expect(posts.map((p) => p.type)).toEqual(['fitness', 'fitness', 'fitness', 'pets', 'pets']);
    expect(posts.map((p) => !!p.liked)).toEqual([true, false, false, false, true]);
    expect(handOfPosts(posts)?.id).toBe('full');
    // a #Duet: the first post and its copy (it counts as two)
    expect(labPosts('triple', 'duet', 1, 1).map((p) => [p.id, !!p.liked])).toEqual([['lab-1-0', true], ['lab-1-0~duet', true], ['lab-1-2', false]]);
    expect(handOfPosts(labPosts('triple', 'duet', 0, 1))?.id).toBe('triple');
    expect(labPosts('twoDoubles', 'plain', 'all', 1).every((p) => p.liked)).toBe(true);
  });
});

describe('the lab screen', () => {
  it('Build + score: the posts join the strip, the hand scores and lands in the counter', async () => {
    await render(<AnimationLabScreen onBack={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('anim-lab-hand-double'));
    await fireEvent.press(screen.getByTestId('anim-lab-likes-0'));
    await fireEvent.press(screen.getByTestId('anim-lab-build'));
    await tick(600);
    expect(screen.getByTestId('hand-chip-lab-1-0')).toBeTruthy();
    await tick(2000);
    expect(screen.getByTestId('hand-score-name-double')).toBeTruthy();
    await tick(6000);
    expect(screen.queryByTestId('hand-score-layer')).toBeNull();
    const want = scoreHand(getBalance(), handOfPosts(labPosts('double', 'pictures', 0, 1))!, 0).total;
    expect(counter()).toBe(String(want));
  });

  it('Score now: the moment plays straight away, at the chosen speed', async () => {
    await render(<AnimationLabScreen onBack={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('anim-lab-hand-poker'));
    await fireEvent.press(screen.getByTestId('anim-lab-pace-2'));
    await fireEvent.press(screen.getByTestId('anim-lab-score'));
    await tick(100);
    expect(screen.getByTestId('hand-score-name-poker')).toBeTruthy();
    // at 2× it's done well within its full length
    await tick(handDuration(scoreHand(getBalance(), handOfPosts(labPosts('poker', 'pictures', 0, 1))!, 0)) + 500);
    expect(screen.queryByTestId('hand-score-layer')).toBeNull();
  });
});
