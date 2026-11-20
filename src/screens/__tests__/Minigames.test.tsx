/** Like Rush (tap posts, avoid bombs, beat the clock) and the host around it (intro → game → result). */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BASE } from '../../game/balance';
import { LikeRush, LikeRushConfig } from '../../components/minigames/LikeRush';
import { MinigameHost } from '../../components/minigames/MinigameHost';

const cfg = (o: Partial<LikeRushConfig> = {}): LikeRushConfig => ({ ...BASE.playables.likeRush, ...o });

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const advance = (ms: number) => act(() => jest.advanceTimersByTime(ms));

describe('Like Rush', () => {
  it('liking the target number of posts wins', async () => {
    const onEnd = jest.fn();
    await render(<LikeRush b={BASE} onEnd={onEnd} config={cfg({ target: 2, bombStart: 0, bombEnd: 0, spawnStart: 0.2, spawnEnd: 0.2 })} />);
    await advance(500);
    const posts = screen.getAllByTestId(/^rush-post-/);
    expect(posts.length).toBeGreaterThanOrEqual(2);
    await fireEvent(posts[0], 'responderGrant');
    await fireEvent(posts[0], 'responderGrant'); // the same post twice counts once
    expect(onEnd).not.toHaveBeenCalled();
    await fireEvent(posts[1], 'responderGrant');
    expect(onEnd).toHaveBeenCalledWith(true);
  });

  it('touching 3 bombs loses', async () => {
    const onEnd = jest.fn();
    await render(<LikeRush b={BASE} onEnd={onEnd} config={cfg({ bombStart: 1, bombEnd: 1, spawnStart: 0.2, spawnEnd: 0.2 })} />);
    await advance(800);
    const bombs = screen.getAllByTestId(/^rush-bomb-/);
    for (const b of bombs.slice(0, 2)) await fireEvent(b, 'responderGrant');
    expect(onEnd).not.toHaveBeenCalled();
    await fireEvent(bombs[2], 'responderGrant');
    expect(onEnd).toHaveBeenCalledWith(false);
  });

  it('running out of time without enough likes loses', async () => {
    const onEnd = jest.fn();
    await render(<LikeRush b={BASE} onEnd={onEnd} config={cfg({ seconds: 2 })} />);
    await advance(2200);
    expect(onEnd).toHaveBeenCalledWith(false);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});

describe('host', () => {
  it('practice: intro → play → result, Back closes', async () => {
    const onDone = jest.fn();
    await render(<MinigameHost visible gameId="likeRush" b={{ ...BASE, playables: { ...BASE.playables, likeRush: cfg({ seconds: 1 }) } }} onDone={onDone} />);
    expect(screen.getByText(/nothing at stake/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('game-start'));
    expect(screen.getByTestId('like-rush')).toBeTruthy();
    await advance(1200);
    expect(screen.getByTestId('game-result')).toHaveTextContent('You lost');
    await fireEvent.press(screen.getByTestId('game-again'));
    expect(screen.getByTestId('like-rush')).toBeTruthy();
    await advance(1200);
    await fireEvent.press(screen.getByTestId('game-done'));
    expect(onDone).toHaveBeenCalledWith(false);
  });

  it('a playable ad shows what is at stake; Not now leaves without playing', async () => {
    const onDone = jest.fn();
    await render(<MinigameHost visible gameId="likeRush" b={BASE} stakes={{ play: '+6% battery', lose: '+12 sleepiness' }} onDone={onDone} />);
    expect(screen.getByText('Win')).toBeTruthy();
    expect(screen.getByText('Lose')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('game-cancel'));
    expect(onDone).toHaveBeenCalledWith(null);
  });
});
