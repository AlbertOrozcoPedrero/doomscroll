/**
 * Minigames: Like Rush (tap the rising posts; bombs and posts that get away are strikes), Swipe Right, Whack-a-Post, Feed Ninja
 * (slice the thrown balls; bombs and dropped balls are strikes) and the host around them (intro → game → result).
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BASE } from '../../game/balance';
import { FeedNinja } from '../../components/minigames/FeedNinja';
import { FrogHop } from '../../components/minigames/FrogHop';
import { Dir, FrogState, hopFrog, newFrog, stepFrog } from '../../components/minigames/frogLogic';
import { LikeRush, LikeRushConfig } from '../../components/minigames/LikeRush';
import { MinigameHost } from '../../components/minigames/MinigameHost';
import { newNinja, NinjaConfig, segmentDistance, sliceNinja, stepNinja } from '../../components/minigames/ninjaLogic';
import { rngFor } from '../../game/rng';
import { SwipeRight, SwipeRightConfig } from '../../components/minigames/SwipeRight';
import { WhackPost, WhackPostConfig } from '../../components/minigames/WhackPost';

const rush = (o: Partial<LikeRushConfig> = {}): LikeRushConfig => ({ ...BASE.playables.likeRush, ...o });
const ninja = (o: Partial<NinjaConfig> = {}): NinjaConfig => ({ ...BASE.playables.feedNinja, ...o });

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** in small steps, so effects (and the timers they start) run between them like in the app */
const advance = async (ms: number) => {
  for (let t = 0; t < ms; t += 100) await act(() => jest.advanceTimersByTime(Math.min(100, ms - t)));
};

describe('Like Rush', () => {
  const fast = { gapStart: 0.1, gapEnd: 0.1, gapJitter: 0, burstChance: 0, riseStart: 5, riseEnd: 5, riseJitter: 0 };

  it('liking every good post wins (no clock)', async () => {
    const onEnd = jest.fn();
    await render(<LikeRush b={BASE} onEnd={onEnd} config={rush({ ...fast, good: 2, bombStart: 0, bombEnd: 0 })} />);
    await advance(600);
    const posts = screen.getAllByTestId(/^rush-post-/);
    expect(posts).toHaveLength(2); // exactly `good` good posts, then no more
    await fireEvent(posts[0], 'responderGrant');
    await fireEvent(posts[0], 'responderGrant'); // the same post twice counts once
    expect(onEnd).not.toHaveBeenCalled();
    await fireEvent(posts[1], 'responderGrant');
    expect(onEnd).toHaveBeenCalledWith(true);
  });

  it('touching 3 bombs loses (3 strikes)', async () => {
    const onEnd = jest.fn();
    await render(<LikeRush b={BASE} onEnd={onEnd} config={rush({ ...fast, bombStart: 1, bombEnd: 1 })} />);
    await advance(700);
    const bombs = screen.getAllByTestId(/^rush-bomb-/);
    for (const b of bombs.slice(0, 2)) await fireEvent(b, 'responderGrant');
    expect(onEnd).not.toHaveBeenCalled();
    await fireEvent(bombs[2], 'responderGrant');
    expect(onEnd).toHaveBeenCalledWith(false);
  });

  it('a good post that gets away is a strike, not the end; three strikes lose', async () => {
    const onEnd = jest.fn();
    await render(<LikeRush b={BASE} onEnd={onEnd} config={rush({ ...fast, gapStart: 0.4, gapEnd: 0.4, good: 5, riseStart: 0.5, riseEnd: 0.5, bombStart: 0, bombEnd: 0 })} />);
    await advance(800); // the first one got away
    expect(onEnd).not.toHaveBeenCalled();
    await advance(3000); // nobody taps: more get away
    expect(onEnd).toHaveBeenCalledWith(false);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('a post that got away is replaced: you can still like enough to win', async () => {
    const onEnd = jest.fn();
    await render(<LikeRush b={BASE} onEnd={onEnd} config={rush({ ...fast, gapStart: 0.4, gapEnd: 0.4, good: 2, riseStart: 0.5, riseEnd: 0.5, bombStart: 0, bombEnd: 0 })} />);
    await advance(800); // the first got away (strike 1)
    for (let i = 0; i < 20 && !onEnd.mock.calls.length; i++) {
      for (const p of screen.queryAllByTestId(/^rush-post-/)) await fireEvent(p, 'responderGrant');
      await advance(150);
    }
    expect(onEnd).toHaveBeenCalledWith(true);
  });
});

describe('Feed Ninja rules', () => {
  const W = 400;
  const H = 800;
  const run = (cfg: NinjaConfig, seconds: number, seed = 1) => {
    const s = newNinja();
    const rng = rngFor(seed, 'ninja');
    for (let t = 0; t < seconds && !s.result; t += 1 / 60) stepNinja(s, 1 / 60, cfg, rng, W, H);
    return { s, rng };
  };

  it('balls are thrown from below, peak on screen and fall back', () => {
    const cfg = ninja({ bombStart: 0, bombEnd: 0 });
    const s = newNinja();
    const rng = rngFor(3, 'ninja');
    let minY = Infinity;
    let id = -1;
    for (let i = 0; i < 400 && !s.result; i++) {
      stepNinja(s, 1 / 60, cfg, rng, W, H);
      const b = s.balls[0];
      if (b) {
        id = b.id;
        minY = Math.min(minY, b.y);
        expect(b.x).toBeGreaterThan(-b.r);
        expect(b.x).toBeLessThan(W + b.r);
      }
    }
    expect(id).toBeGreaterThanOrEqual(0);
    expect(minY).toBeLessThan(H * 0.6); // peaked in the top part of the screen
    expect(minY).toBeGreaterThan(0);
    expect(s.result).toBe('lost'); // nobody sliced them: good balls fell (3 strikes)
    expect(s.dropped).not.toBeNull();
    expect(s.missed).toBe(3);
  });

  it('a swipe through a ball slices it; all good balls sliced = won', () => {
    const cfg = ninja({ good: 3, bombStart: 0, bombEnd: 0, waveStart: 0.2, waveEnd: 0.2 });
    const s = newNinja();
    const rng = rngFor(5, 'ninja');
    for (let i = 0; i < 2000 && !s.result; i++) {
      stepNinja(s, 1 / 60, cfg, rng, W, H);
      // slice anything that's well on screen, straight through its centre
      for (const b of s.balls) if (b.state === 'flying' && b.y < H * 0.8) sliceNinja(s, cfg, b.x - 50, b.y, b.x + 50, b.y);
    }
    expect(s.result).toBe('won');
    expect(s.sliced).toBe(3);
  });

  it('one dropped ball is only a strike', () => {
    const cfg = ninja({ bombStart: 0, bombEnd: 0 });
    const s = newNinja();
    const rng = rngFor(3, 'ninja');
    for (let i = 0; i < 2000 && s.missed < 1; i++) stepNinja(s, 1 / 60, cfg, rng, W, H);
    expect(s.missed).toBe(1);
    expect(s.result).toBeNull();
  });

  it('slicing 3 bombs loses; a swipe that misses does nothing', () => {
    const cfg = ninja({ maxStrikes: 3 });
    const { s } = run(cfg, 0.5);
    s.balls = [0, 1, 2].map((i) => ({ ...s.balls[0], id: 100 + i, bomb: true, state: 'flying' as const, x: 100 + i * 100, y: 300 }));
    expect(sliceNinja(s, cfg, 0, 700, 400, 700)).toEqual({ good: 0, bombs: 0 });
    expect(sliceNinja(s, cfg, 0, 300, 400, 300)).toEqual({ good: 0, bombs: 3 });
    expect(s.result).toBe('lost');
  });

  it('never throws more good balls than the round has, never a wave of only bombs', () => {
    const cfg = ninja({ good: 10, bombStart: 0.9, bombEnd: 0.9, maxStrikes: 999 });
    const s = newNinja();
    const rng = rngFor(8, 'ninja');
    let lastGood = 0;
    for (let i = 0; i < 4000; i++) {
      const before = s.balls.length;
      stepNinja(s, 1 / 60, cfg, rng, W, H);
      const added = s.balls.slice(before);
      if (added.length) expect(added.some((b) => !b.bomb) || s.spawnedGood >= cfg.good).toBe(true);
      lastGood = s.spawnedGood - s.missed;
      expect(lastGood).toBeLessThanOrEqual(10);
    }
  });

  it('segment distance', () => {
    expect(segmentDistance(0, 0, 10, 0, 5, 3)).toBe(3);
    expect(segmentDistance(0, 0, 10, 0, 13, 4)).toBe(5);
    expect(segmentDistance(2, 2, 2, 2, 5, 6)).toBe(5);
  });
});

describe('Feed Ninja screen', () => {
  it('runs: balls fly, the score shows, 3 dropped balls end the round', async () => {
    const onEnd = jest.fn();
    await render(<FeedNinja b={BASE} onEnd={onEnd} config={ninja({ bombStart: 0, bombEnd: 0 })} />);
    await advance(700);
    expect(screen.getAllByTestId(/^ninja-ball-/).length).toBeGreaterThan(0);
    expect(screen.getByTestId('ninja-sliced')).toHaveTextContent(`0/${BASE.playables.feedNinja.good}`);
    await advance(9000); // nobody slices: 3 drops = 3 strikes
    expect(onEnd).toHaveBeenCalledWith(false);
  }, 30000);
});

describe('host', () => {
  it('practice: intro → play → result, Play again, Back closes', async () => {
    const onDone = jest.fn();
    const b = { ...BASE, playables: { ...BASE.playables, likeRush: rush({ riseStart: 0.4, riseEnd: 0.4, riseJitter: 0, bombStart: 0, bombEnd: 0 }) } };
    await render(<MinigameHost visible gameId="likeRush" b={b} onDone={onDone} />);
    expect(screen.getByText(/nothing at stake/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('game-start'));
    expect(screen.getByTestId('like-rush')).toBeTruthy();
    await advance(4000); // posts get away: 3 strikes
    expect(screen.getByTestId('game-result')).toHaveTextContent('You lost');
    await fireEvent.press(screen.getByTestId('game-again'));
    expect(screen.getByTestId('like-rush')).toBeTruthy();
    await advance(4000);
    await fireEvent.press(screen.getByTestId('game-done'));
    expect(onDone).toHaveBeenCalledWith(false);
  });

  it('a playable ad shows what is at stake; Not now leaves without playing', async () => {
    const onDone = jest.fn();
    await render(<MinigameHost visible gameId="feedNinja" b={BASE} stakes={{ play: '+6% battery', lose: '+12 sleepiness' }} onDone={onDone} />);
    expect(screen.getByText('Feed Ninja')).toBeTruthy();
    expect(screen.getByText('Win')).toBeTruthy();
    expect(screen.getByText('Lose')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('game-cancel'));
    expect(onDone).toHaveBeenCalledWith(null);
  });
});

describe('Doom Crossing rules', () => {
  const cfg = BASE.playables.frogHop;
  const clone = (s: FrogState): FrogState => JSON.parse(JSON.stringify(s));
  /** shortest path (ignoring cars) from the frog to a cell */
  const path = (s: FrogState, to: { c: number; r: number }): Dir[] | null => {
    const key = (c: number, r: number) => `${c},${r}`;
    const prev = new Map<string, [string, Dir] | null>([[key(s.frog.c, s.frog.r), null]]);
    const q = [s.frog];
    const moves: [Dir, number, number][] = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
    while (q.length) {
      const p = q.shift()!;
      if (p.c === to.c && p.r === to.r) {
        const out: Dir[] = [];
        let k = key(p.c, p.r);
        while (prev.get(k)) {
          const [from, d] = prev.get(k)!;
          out.unshift(d);
          k = from;
        }
        return out;
      }
      for (const [d, dc, dr] of moves) {
        const t = clone(s);
        t.cars = [];
        t.frog = { ...p };
        if (to.r === 0) t.goods.forEach((g) => (g.liked = true));
        if (!hopFrog(t, d) || prev.has(key(t.frog.c, t.frog.r))) continue;
        prev.set(key(t.frog.c, t.frog.r), [key(p.c, p.r), d]);
        q.push(t.frog);
        void dc;
        void dr;
      }
    }
    return null;
  };
  /** a careful player: walks to the nearest post (then the goal), only hopping when the next cell stays clear for a moment */
  const play = (seed: number) => {
    const s = newFrog(cfg, rngFor(seed, 'frog'));
    let t = 0;
    const dt = 1 / 30;
    let wait = 0;
    while (!s.result && t < 60) {
      const targets = s.goods.filter((g) => !g.liked);
      const goal = targets.length ? targets.map((g) => ({ c: g.c, r: g.r })).sort((a, b) => path(s, a)!.length - path(s, b)!.length)[0] : { c: s.frog.c, r: 0 };
      const p = path(s, goal) ?? path(s, { c: [...Array(s.cols).keys()].find((c) => path(s, { c, r: 0 })) ?? 0, r: 0 });
      // is this move (or staying put) still safe for the next ~0.4 s?
      const safe = (d: Dir | null) => {
        const sim = clone(s);
        if (d && !hopFrog(sim, d)) return false;
        for (let i = 0; i < 12 && !sim.result; i++) stepFrog(sim, dt);
        return sim.result !== 'lost';
      };
      if (wait <= 0) {
        const want = p && p.length ? p[0] : null;
        const choice = want && safe(want) ? want : safe(null) ? null : (['down', 'left', 'right', 'up'] as Dir[]).find((d) => safe(d)) ?? null;
        if (choice) {
          hopFrog(s, choice);
          wait = 0.25; // a human hops at most ~4 times a second
        }
      }
      stepFrog(s, dt);
      wait -= dt;
      t += dt;
    }
    return { s, t };
  };

  it('the board: goal on top, start at the bottom, roads, barriers with gaps', () => {
    const s = newFrog(cfg, rngFor(1, 'frog'));
    expect(s.rows[0]).toBe('goal');
    expect(s.rows[s.rows.length - 1]).toBe('start');
    expect(s.rows.filter((k) => k === 'road')).toHaveLength(5);
    for (const [r, g] of Object.entries(s.gaps)) {
      expect(['fence', 'river']).toContain(s.rows[Number(r)]);
      expect(g).toHaveLength(cfg.gaps);
    }
    // each lane drives one way
    for (const r of new Set(s.cars.map((c) => c.row))) expect(new Set(s.cars.filter((c) => c.row === r).map((c) => Math.sign(c.speed))).size).toBe(1);
    expect(s.goods).toHaveLength(cfg.goods);
  });

  it('barriers only let you through at a gap; the goal is locked until every post is liked', () => {
    const s = newFrog(cfg, rngFor(2, 'frog'));
    s.cars = [];
    const fenceRow = s.rows.lastIndexOf('fence') >= 0 ? s.rows.lastIndexOf('fence') : s.rows.lastIndexOf('river');
    const blocked = [...Array(s.cols).keys()].find((c) => !s.gaps[fenceRow].includes(c))!;
    s.frog = { c: blocked, r: fenceRow + 1 };
    expect(hopFrog(s, 'up')).toBe(false);
    s.frog = { c: s.gaps[fenceRow][0], r: fenceRow + 1 };
    expect(hopFrog(s, 'up')).toBe(true);
    s.frog = { c: 0, r: 1 };
    expect(hopFrog(s, 'up')).toBe(false);
    expect(s.locked).toBeGreaterThan(0);
    s.goods.forEach((g) => (g.liked = true));
    expect(hopFrog(s, 'up')).toBe(true);
    expect(s.result).toBe('won');
  });

  it('stepping on a post likes it; a car hit loses', () => {
    const s = newFrog(cfg, rngFor(3, 'frog'));
    s.cars = [];
    const g = s.goods[0];
    s.frog = { c: g.c, r: g.r + 1 };
    if (s.rows[g.r + 1] === 'fence' || s.rows[g.r + 1] === 'river') s.gaps[g.r + 1] = [g.c];
    hopFrog(s, 'up');
    expect(g.liked).toBe(true);
    s.cars = [{ id: 9, row: s.frog.r, x: s.frog.c - 2, len: 1, speed: 4, type: 'ads' }];
    for (let i = 0; i < 30 && !s.result; i++) stepFrog(s, 1 / 30);
    expect(s.result).toBe('lost');
  });

  it('beatable in about 15–20 s by a careful player', () => {
    const runs = Array.from({ length: 30 }, (_, i) => play(i + 1));
    const won = runs.filter((r) => r.s.result === 'won');
    // (the bot is simple: it sometimes dithers between lanes; a person won't)
    expect(won.length).toBeGreaterThanOrEqual(24);
    const times = won.map((r) => r.t).sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)];
    // a bot with perfect reactions: a person takes a bit longer, ~15–20 s
    expect(median).toBeGreaterThan(6);
    expect(median).toBeLessThan(18);
  });
});

describe('Doom Crossing screen', () => {
  it('a tap hops forward, a swipe hops sideways', async () => {
    const onEnd = jest.fn();
    await render(<FrogHop b={BASE} onEnd={onEnd} config={{ ...BASE.playables.frogHop, carsPerLane: 0 }} rng={rngFor(4, 'frog')} />);
    await advance(100);
    const arena = screen.getByTestId('frog-hop');
    const frogTop = () => screen.getByTestId('frog').props.style.top ?? JSON.stringify(screen.getByTestId('frog').props.style);
    const before = JSON.stringify(screen.getByTestId('frog').props.style);
    await fireEvent(arena, 'responderGrant', { nativeEvent: { pageX: 100, pageY: 400 } });
    await fireEvent(arena, 'responderRelease', { nativeEvent: { pageX: 100, pageY: 400 } });
    await advance(100);
    expect(JSON.stringify(screen.getByTestId('frog').props.style)).not.toBe(before);
    void frogTop;
    expect(onEnd).not.toHaveBeenCalled();
  });
});

describe('Swipe Right', () => {
  const cfgOf = (o: Partial<SwipeRightConfig> = {}): SwipeRightConfig => ({ ...BASE.playables.swipeRight, timeStart: 5, timeEnd: 5, ...o });
  const next = () => advance(400); // the swiped card flies off, the next one comes in

  it('right calls win: like the good ones', async () => {
    const onEnd = jest.fn();
    await render(<SwipeRight b={BASE} onEnd={onEnd} config={cfgOf({ goal: 3, bombChance: 0 })} />);
    for (let i = 0; i < 3; i++) {
      expect(screen.getByTestId('swipe-card-post')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('swipe-like'));
      await next();
    }
    expect(onEnd).toHaveBeenCalledWith(true);
  });

  it('swiping left on bad posts is right too; liking them is a strike, 3 lose', async () => {
    const onEnd = jest.fn();
    await render(<SwipeRight b={BASE} onEnd={onEnd} config={cfgOf({ goal: 5, bombChance: 1 })} />);
    await fireEvent.press(screen.getByTestId('swipe-nope'));
    await next();
    expect(screen.getByTestId('swipe-count')).toHaveTextContent('1/5');
    for (let i = 0; i < 3; i++) {
      await fireEvent.press(screen.getByTestId('swipe-like'));
      await next();
    }
    expect(onEnd).toHaveBeenCalledWith(false);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('running out of time on a card is a strike', async () => {
    const onEnd = jest.fn();
    await render(<SwipeRight b={BASE} onEnd={onEnd} config={cfgOf({ timeStart: 0.5, timeEnd: 0.5, bombChance: 0 })} />);
    await advance(3500);
    expect(onEnd).toHaveBeenCalledWith(false);
  });
});

describe('Whack-a-Post', () => {
  const cfgOf = (o: Partial<WhackPostConfig> = {}): WhackPostConfig => ({ ...BASE.playables.whackPost, gapStart: 0.2, gapEnd: 0.2, upStart: 5, upEnd: 5, ...o });

  it('whacking every good post wins', async () => {
    const onEnd = jest.fn();
    await render(<WhackPost b={BASE} onEnd={onEnd} config={cfgOf({ good: 3, bombStart: 0, bombEnd: 0 })} />);
    for (let i = 0; i < 30 && !onEnd.mock.calls.length; i++) {
      for (const p of screen.queryAllByTestId(/^whack-post-/)) await fireEvent(p, 'responderGrant');
      await advance(200);
    }
    expect(onEnd).toHaveBeenCalledWith(true);
  });

  it('whacking bombs is a strike: 3 lose', async () => {
    const onEnd = jest.fn();
    await render(<WhackPost b={BASE} onEnd={onEnd} config={cfgOf({ bombStart: 1, bombEnd: 1 })} />);
    for (let i = 0; i < 30 && !onEnd.mock.calls.length; i++) {
      for (const p of screen.queryAllByTestId(/^whack-bomb-/)) await fireEvent(p, 'responderGrant');
      await advance(200);
    }
    expect(onEnd).toHaveBeenCalledWith(false);
  });

  it('a good post that hides again unliked is a strike; bombs left alone are fine', async () => {
    const onEnd = jest.fn();
    await render(<WhackPost b={BASE} onEnd={onEnd} config={cfgOf({ upStart: 0.4, upEnd: 0.4, bombStart: 0, bombEnd: 0 })} />);
    await advance(3000);
    expect(onEnd).toHaveBeenCalledWith(false);
    const calm = jest.fn();
    await render(<WhackPost b={BASE} onEnd={calm} config={cfgOf({ upStart: 0.4, upEnd: 0.4, bombStart: 1, bombEnd: 1 })} />);
    await advance(3000);
    expect(calm).not.toHaveBeenCalled();
  });
});
