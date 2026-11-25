/**
 * The timed puzzle minigames: Feed Sort (water sort with posts), Post Crush (match-3) and Post Jam
 * (Unblock Me). Their rules (pure functions) and their screens: solving wins, the clock running out loses.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BASE } from '../../game/balance';
import { rngFor } from '../../game/rng';
import { badCount, canSwap, collapse, CrushState, findClear, findLines, findMove, hasMove, newCrush, reshuffle, swapCells, swapMatches } from '../../components/minigames/crushLogic';
import type { TypeId } from '../../game/types';
import { FeedSort } from '../../components/minigames/FeedSort';
import { chained, jamPath, newJam, slideRange, slideTo } from '../../components/minigames/jamLogic';
import { MinigameHost } from '../../components/minigames/MinigameHost';
import { PostCrush } from '../../components/minigames/PostCrush';
import { PostJam } from '../../components/minigames/PostJam';
import { GOOD, isSorted, newSort, pour, pourCount, sortPath, sortTypes } from '../../components/minigames/sortLogic';
import { MINIGAMES } from '../../game/minigames';

// the screen tests step through many frames: give slow machines room
jest.setTimeout(30000);

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const advance = async (ms: number) => {
  for (let t = 0; t < ms; t += 100) await act(() => jest.advanceTimersByTime(Math.min(100, ms - t)));
};

describe('Feed Sort rules', () => {
  const cfg = BASE.playables.feedSort;

  it('boards are good posts only, solvable in minMoves–maxMoves, and nothing starts sorted', () => {
    for (let i = 0; i < 40; i++) {
      const s = newSort(cfg, rngFor(i, 'sort'));
      expect(s.feeds).toHaveLength(cfg.kinds + cfg.empty);
      const all = s.feeds.flat();
      expect(all).toHaveLength(cfg.kinds * cfg.depth);
      expect(all.every((p) => GOOD.includes(p.type))).toBe(true);
      expect(new Set(all.map((p) => p.type)).size).toBe(cfg.kinds);
      expect(s.par).toBeGreaterThanOrEqual(cfg.minMoves);
      expect(s.par).toBeLessThanOrEqual(cfg.maxMoves);
      expect(isSorted(s.feeds, s.depth, s.want)).toBe(false);
      expect(s.want.filter(Boolean)).toHaveLength(cfg.kinds);
    }
  });

  it('pouring: only onto an empty feed or the same category, the whole top run as far as it fits', () => {
    const s = { depth: 4, moves: 0, par: 0, want: [], feeds: [['pets', 'food', 'food'], ['memes', 'food'], ['pets'], []].map((f, k) => f.map((type, i) => ({ id: k * 10 + i, type: type as 'pets' }))) };
    expect(pourCount(s.feeds, 4, 0, 2)).toBe(0); // food onto pets
    expect(pourCount(s.feeds, 4, 0, 1)).toBe(2); // both foods onto food
    expect(pourCount(s.feeds, 4, 0, 3)).toBe(2); // onto an empty feed
    expect(pourCount(s.feeds, 4, 3, 0)).toBe(0); // nothing to move
    expect(pour(s, 0, 1)).toBe(2);
    expect(sortTypes(s)[1]).toEqual(['memes', 'food', 'food', 'food']);
    expect(pour(s, 2, 0)).toBe(1);
    expect(sortTypes(s)[0]).toEqual(['pets', 'pets']);
    expect(s.moves).toBe(2);
  });

  it("following the solver's path sorts every feed", () => {
    const s = newSort(cfg, rngFor(3, 'sort'));
    for (const [a, b] of sortPath(sortTypes(s), s.depth, s.want)!) expect(pour(s, a, b)).toBeGreaterThan(0);
    expect(isSorted(s.feeds, s.depth, s.want)).toBe(true);
    // each category ended up in its own feed, spares empty
    s.feeds.forEach((f, i) => expect(f.map((p) => p.type)).toEqual(s.want[i] ? Array(s.depth).fill(s.want[i]) : []));
  });

  it("a feed full of one category isn't done unless it's that category's feed", () => {
    const want = ['pets', 'food', null] as const;
    expect(isSorted([['food', 'food'], ['pets', 'pets'], []], 2, [...want])).toBe(false);
    expect(isSorted([['pets', 'pets'], ['food', 'food'], []], 2, [...want])).toBe(true);
    expect(isSorted([['pets', 'pets'], [], ['food', 'food']], 2, [...want])).toBe(false);
  });
});

describe('Feed Sort screen', () => {
  const cfg = BASE.playables.feedSort;

  it('tap a feed, then another: solving it in time wins', async () => {
    const onEnd = jest.fn();
    await render(<FeedSort b={BASE} onEnd={onEnd} rng={rngFor(7, 'sort-ui')} />);
    const twin = newSort(cfg, rngFor(7, 'sort-ui'));
    const path = sortPath(sortTypes(twin), cfg.depth, twin.want)!;
    for (const [a, b] of path) {
      await fireEvent(screen.getByTestId(`sort-feed-${a}`), 'responderGrant');
      await fireEvent(screen.getByTestId(`sort-feed-${b}`), 'responderGrant');
    }
    expect(screen.getByTestId('sort-done')).toHaveTextContent(`${cfg.kinds}/${cfg.kinds}`);
    for (const t of twin.want) if (t) expect(screen.getByTestId(`sort-want-${t}`)).toBeTruthy();
    await advance(1200);
    expect(onEnd).toHaveBeenCalledWith(true);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('the clock running out loses', async () => {
    const onEnd = jest.fn();
    await render(<FeedSort b={BASE} onEnd={onEnd} rng={rngFor(7, 'sort-ui')} />);
    await advance(cfg.seconds * 1000 - 300);
    expect(onEnd).not.toHaveBeenCalled();
    expect(screen.getByTestId('sort-done-clock')).toHaveTextContent('1s');
    await advance(500);
    expect(onEnd).toHaveBeenCalledWith(false);
  });
});

describe('Post Crush rules', () => {
  const cfg = BASE.playables.postCrush;

  it('a new board: good posts of `kinds` categories plus `badStart` bad posts, no lines, at least one move', () => {
    for (let i = 0; i < 40; i++) {
      const s = newCrush(cfg, rngFor(i, 'crush'));
      expect(s.kinds).toHaveLength(cfg.kinds);
      const all = s.grid.flat();
      expect(all.filter((g) => !g.bad).every((g) => s.kinds.includes(g.type))).toBe(true);
      expect(all.filter((g) => g.bad).every((g) => ['ex', 'ads', 'news'].includes(g.type))).toBe(true);
      expect(badCount(s)).toBe(cfg.badStart);
      expect(findLines(s)).toEqual([]);
      expect(hasMove(s)).toBe(true);
    }
  });

  it('a swap that lines nothing up is not a move; a matching one clears 3+, posts fall and new ones fill in', () => {
    const rng = rngFor(1, 'crush');
    const s = newCrush(cfg, rng);
    const [a, b] = findMove(s)!;
    expect(swapMatches(s, a, b)).toBe(true);
    expect(swapMatches(s, a, { r: a.r + 5, c: a.c })).toBe(false); // not neighbours
    swapCells(s, a, b);
    const lines = findLines(s);
    expect(lines.length).toBeGreaterThanOrEqual(3);
    const ids = new Set(s.grid.flat().map((g) => g.id));
    collapse(s, lines, rng);
    expect(s.cleared).toBe(lines.length);
    expect(s.grid.flat()).toHaveLength(cfg.rows * cfg.cols);
    // exactly as many new posts as were cleared, all dropping from above the board
    const fresh = s.grid.flat().filter((g) => !ids.has(g.id));
    expect(fresh).toHaveLength(lines.length);
    expect(fresh.every((g) => g.from < 0)).toBe(true);
  });

  it('beatable in 20 s: a player taking the first move they see, one every ~2 s (animations included), mostly gets there', () => {
    const results = Array.from({ length: 60 }, (_, i) => {
      const rng = rngFor(i, 'crush-bot');
      const s = newCrush(cfg, rng);
      for (let m = 0; m < Math.floor(cfg.seconds / 2); m++) {
        const [a, b] = findMove(s)!;
        swapCells(s, a, b);
        for (let c = findClear(s); c.cells.length; c = findClear(s)) collapse(s, c.cells, rng);
        if (!hasMove(s)) reshuffle(s, rng);
        expect(badCount(s)).toBeLessThanOrEqual(cfg.badMax);
      }
      return s.cleared >= cfg.goal;
    });
    expect(results.filter(Boolean).length).toBeGreaterThanOrEqual(45);
  });

  /** a hand-made board: letters are posts (p, f, m, t, d: five kinds, labels only), X is a bad post (an ad) */
  const board = (rows: string[]): CrushState => {
    const T = { p: 'pets', f: 'food', m: 'memes', t: 'travel', d: 'drama', X: 'ads' } as unknown as Record<string, TypeId>;
    let id = 0;
    const grid = rows.map((row, r) => [...row].map((ch) => ({ id: id++, type: T[ch], bad: ch === 'X', from: r })));
    return { rows: rows.length, cols: rows[0].length, kinds: ['p', 'f', 'm', 't', 'd'].map((k) => T[k]), grid, nextId: id, cleared: 0, badChance: 0, badMax: 4 };
  };

  it("bad posts can't be swapped or matched", () => {
    const s = board(['mftd', 'XXXm', 'dmft', 'ftdm']);
    expect(canSwap(s, { r: 0, c: 0 }, { r: 1, c: 0 })).toBe(false);
    expect(canSwap(s, { r: 0, c: 0 }, { r: 0, c: 1 })).toBe(true);
    expect(findLines(s)).toEqual([]); // three bad posts in a row are not a line
  });

  it('a line next to a bad post blows it up: the 3 × 3 around it goes, a bad post in the blast blows up too, all of it counts', () => {
    const s = board([
      'mftdm', //
      'pppft', // the line (row 1, cols 0–2)
      'dXmdf', // a bad post right under it
      'ftXmd', // another, inside the first blast: chain
      'mdftm',
    ]);
    const clear = findClear(s);
    expect(clear.lines).toHaveLength(3);
    expect(clear.blasts).toEqual([{ r: 2, c: 1 }, { r: 3, c: 2 }]);
    const got = new Set(clear.cells.map((p) => `${p.r},${p.c}`));
    // first blast: rows 1–3, cols 0–2; second: rows 2–4, cols 1–3
    for (const k of ['1,0', '3,0', '1,2', '2,2', '4,1', '4,3', '2,3', '3,3']) expect(got.has(k)).toBe(true);
    expect(got.has('0,0')).toBe(false);
    expect(got.has('2,4')).toBe(false);
    expect(clear.cells).toHaveLength(14); // 9 + 9, 4 shared
    collapse(s, clear.cells, rngFor(1, 'x'));
    expect(s.cleared).toBe(14);
    expect(badCount(s)).toBe(0);
  });

  it('a bad post only diagonal to a line stays', () => {
    const s = board(['mftdm', 'pppft', 'dmmXf', 'ftdmd']);
    expect(findClear(s).blasts).toEqual([]);
  });
});

describe('Post Crush screen', () => {
  const cfg = BASE.playables.postCrush;

  it('swiping into a neighbour swaps; lines clear and count as likes; the goal wins', async () => {
    const onEnd = jest.fn();
    const seedRng = rngFor(2, 'crush-ui');
    await render(<PostCrush b={BASE} onEnd={onEnd} config={{ ...cfg, goal: 3 }} rng={seedRng} />);
    // the same board, to find a move
    const twin = newCrush(cfg, rngFor(2, 'crush-ui'));
    const [a, b] = findMove(twin)!;
    const tile = screen.getByTestId(`crush-${a.r}-${a.c}`);
    await fireEvent(tile, 'responderGrant', { nativeEvent: { pageX: 100, pageY: 100 } });
    await fireEvent(tile, 'responderMove', { nativeEvent: { pageX: 100 + (b.c - a.c) * 60, pageY: 100 + (b.r - a.r) * 60 } });
    await fireEvent(tile, 'responderRelease', { nativeEvent: {} });
    await advance(1500);
    expect(onEnd).toHaveBeenCalledWith(true);
  });

  it('tap, then tap a neighbour, also swaps; a swap with no line swaps back', async () => {
    const onEnd = jest.fn();
    await render(<PostCrush b={BASE} onEnd={onEnd} rng={rngFor(4, 'crush-ui')} />);
    const twin = newCrush(cfg, rngFor(4, 'crush-ui'));
    // a pair that doesn't line up
    let bad: [number, number] | null = null;
    for (let c = 0; c < cfg.cols - 1 && !bad; c++) if (!swapMatches(twin, { r: 0, c }, { r: 0, c: c + 1 })) bad = [0, c];
    const before = screen.getByTestId('crush-liked').props.children;
    await fireEvent(screen.getByTestId(`crush-0-${bad![1]}`), 'responderGrant', { nativeEvent: { pageX: 0, pageY: 0 } });
    await fireEvent(screen.getByTestId(`crush-0-${bad![1]}`), 'responderRelease', { nativeEvent: {} });
    await fireEvent(screen.getByTestId(`crush-0-${bad![1] + 1}`), 'responderGrant', { nativeEvent: { pageX: 0, pageY: 0 } });
    await fireEvent(screen.getByTestId(`crush-0-${bad![1] + 1}`), 'responderRelease', { nativeEvent: {} });
    await advance(600);
    expect(screen.getByTestId('crush-liked').props.children).toEqual(before);
    // then a real move by taps
    const [a, b] = findMove(twin)!;
    for (const p of [a, b]) {
      await fireEvent(screen.getByTestId(`crush-${p.r}-${p.c}`), 'responderGrant', { nativeEvent: { pageX: 0, pageY: 0 } });
      await fireEvent(screen.getByTestId(`crush-${p.r}-${p.c}`), 'responderRelease', { nativeEvent: {} });
    }
    await advance(1500);
    expect(screen.getByTestId('crush-liked')).not.toHaveTextContent(`0/${cfg.goal}`);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('the clock running out loses', async () => {
    const onEnd = jest.fn();
    await render(<PostCrush b={BASE} onEnd={onEnd} rng={rngFor(4, 'crush-ui')} />);
    await advance(cfg.seconds * 1000 + 200);
    expect(onEnd).toHaveBeenCalledWith(false);
  });
});

describe('Post Jam rules', () => {
  const cfg = BASE.playables.postJam;

  it('one good post on the exit row, bad posts only around it, solvable in minMoves–maxMoves slides', () => {
    for (let i = 0; i < 30; i++) {
      const s = newJam(cfg, rngFor(i, 'jam'));
      expect(s.blocks).toHaveLength(cfg.blocks + 1);
      expect(s.blocks.filter((b) => b.good)).toHaveLength(1);
      expect(s.blocks[0]).toMatchObject({ good: true, r: s.exitRow, dir: 'h' });
      expect(s.blocks.slice(1).every((b) => ['ex', 'ads', 'news'].includes(b.type))).toBe(true);
      // nothing lies across the exit row
      expect(s.blocks.slice(1).some((b) => b.dir === 'h' && b.r === s.exitRow)).toBe(false);
      expect(s.par).toBeGreaterThanOrEqual(cfg.minMoves);
      expect(s.par).toBeLessThanOrEqual(cfg.maxMoves);
      // harder than "move each blocker once": several different posts move, and the way out is chained
      expect(new Set(jamPath(s.size, s.blocks)!.map(([id]) => id)).size).toBeGreaterThanOrEqual(cfg.minDistinct);
      expect(chained(s)).toBe(true);
    }
  });

  it('chained: a post in the way that can clear the exit row in one slide is not a chain', () => {
    const s = newJam(cfg, rngFor(1, 'jam'));
    // just the good post and one standing post in its way, free to move
    const free = { ...s, blocks: [s.blocks[0], { id: 1, r: s.exitRow, c: 4, len: 2, dir: 'v' as const, good: false, type: 'ads' as const }] };
    expect(chained(free)).toBe(false);
    // a post above it pins it, one below too: now it can't get off the row
    const pinned = { ...free, blocks: [...free.blocks, { id: 2, r: 0, c: 4, len: 2, dir: 'v' as const, good: false, type: 'ads' as const }, { id: 3, r: s.exitRow + 2, c: 4, len: 2, dir: 'v' as const, good: false, type: 'ads' as const }] };
    expect(chained(pinned)).toBe(true);
  });

  it('blocks slide only along their length and never through each other; the good post at the hole wins', () => {
    const s = newJam(cfg, rngFor(5, 'jam'));
    for (const bk of s.blocks) {
      const [lo, hi] = slideRange(s, bk.id);
      const pos = bk.dir === 'h' ? bk.c : bk.r;
      expect(lo).toBeLessThanOrEqual(pos);
      expect(hi).toBeGreaterThanOrEqual(pos);
    }
    // the good post is blocked at the start
    expect(slideRange(s, 0)[1]).toBeLessThan(s.size - 2);
    const path = jamPath(s.size, s.blocks)!;
    for (const [id, to] of path) expect(slideTo(s, id, to)).toBe(true);
    expect(s.won).toBe(true);
    expect(s.moves).toBe(s.par);
  });
});

describe('Post Jam screen', () => {
  const cfg = BASE.playables.postJam;
  const drag = async (id: string, dx: number, dy: number) => {
    const el = screen.getByTestId(id);
    await fireEvent(el, 'responderGrant', { nativeEvent: { pageX: 200, pageY: 300 } });
    await fireEvent(el, 'responderMove', { nativeEvent: { pageX: 200 + dx, pageY: 300 + dy } });
    await fireEvent(el, 'responderRelease', { nativeEvent: {} });
  };

  it('dragging blocks along the solution gets the good post out: won', async () => {
    const onEnd = jest.fn();
    await render(<PostJam b={BASE} onEnd={onEnd} rng={rngFor(6, 'jam-ui')} />);
    const twin = newJam(cfg, rngFor(6, 'jam-ui'));
    // the board's cell size (the test window is 750 × 1334)
    const cell = Math.floor(Math.min((750 - 64) / twin.size, (1334 - 280) / twin.size, 66));
    for (const [id, to] of jamPath(twin.size, twin.blocks)!) {
      const bk = twin.blocks.find((x) => x.id === id)!;
      const from = bk.dir === 'h' ? bk.c : bk.r;
      await drag(`jam-${bk.good ? 'good' : 'bad'}-${id}`, bk.dir === 'h' ? (to - from) * cell : 0, bk.dir === 'v' ? (to - from) * cell : 0);
      slideTo(twin, id, to);
    }
    expect(screen.getByTestId('jam-moves')).toHaveTextContent(`${twin.par} moves`);
    await advance(800);
    expect(onEnd).toHaveBeenCalledWith(true);
  });

  it("a block can't be dragged through another; the clock running out loses", async () => {
    const onEnd = jest.fn();
    await render(<PostJam b={BASE} onEnd={onEnd} rng={rngFor(6, 'jam-ui')} />);
    await drag('jam-good-0', 2000, 0); // straight at the blockers: stops at the first one
    expect(onEnd).not.toHaveBeenCalled();
    // a block moved there and back counts twice (it remembers where it is between drags)
    const twin = newJam(cfg, rngFor(6, 'jam-ui'));
    const cell = Math.floor(Math.min((750 - 64) / twin.size, (1334 - 280) / twin.size, 66));
    const before = Number(String(screen.getByTestId('jam-moves').props.children).split(' ')[0]);
    const bk = twin.blocks.slice(1).find((x) => {
      const [lo, hi] = slideRange(twin, x.id);
      return hi > lo;
    })!;
    const [lo, hi] = slideRange(twin, bk.id);
    const from = bk.dir === 'h' ? bk.c : bk.r;
    const to = from === hi ? lo : hi;
    const d = (to - from) * cell;
    await drag(`jam-bad-${bk.id}`, bk.dir === 'h' ? d : 0, bk.dir === 'v' ? d : 0);
    await advance(300);
    await drag(`jam-bad-${bk.id}`, bk.dir === 'h' ? -d : 0, bk.dir === 'v' ? -d : 0);
    expect(screen.getByTestId('jam-moves')).toHaveTextContent(`${before + 2} moves`);
    await advance(cfg.seconds * 1000 + 200);
    expect(onEnd).toHaveBeenCalledWith(false);
  });
});

describe('Post Jam: a clear way out', () => {
  it('a small nudge of the good post toward a clear hole sends it out (won); a nudge that is blocked does nothing', async () => {
    const cfg = BASE.playables.postJam;
    const twin = newJam(cfg, rngFor(6, 'jam-ui'));
    const onEnd = jest.fn();
    await render(<PostJam b={BASE} onEnd={onEnd} rng={rngFor(6, 'jam-ui')} />);
    const cell = Math.floor(Math.min((750 - 64) / twin.size, (1334 - 280) / twin.size, 66));
    const drag = async (id: string, dx: number, dy: number) => {
      const el = screen.getByTestId(id);
      await fireEvent(el, 'responderGrant', { nativeEvent: { pageX: 200, pageY: 300 } });
      await fireEvent(el, 'responderMove', { nativeEvent: { pageX: 200 + dx, pageY: 300 + dy } });
      await fireEvent(el, 'responderRelease', { nativeEvent: {} });
    };
    // blocked: a nudge doesn't count as a move
    await drag('jam-good-0', cell * 0.3, 0);
    expect(screen.getByTestId('jam-moves')).toHaveTextContent('0 moves');
    // clear the way (every slide of the solution but the last), then just nudge it
    const path = jamPath(twin.size, twin.blocks)!;
    for (const [id, to] of path.slice(0, -1)) {
      const bk = twin.blocks.find((x) => x.id === id)!;
      const from = bk.dir === 'h' ? bk.c : bk.r;
      await drag(`jam-${bk.good ? 'good' : 'bad'}-${id}`, bk.dir === 'h' ? (to - from) * cell : 0, bk.dir === 'v' ? (to - from) * cell : 0);
      slideTo(twin, id, to);
    }
    expect(onEnd).not.toHaveBeenCalled();
    await drag('jam-good-0', cell * 0.3, 0);
    await advance(800);
    expect(onEnd).toHaveBeenCalledWith(true);
  });
});

describe('the new games are in the rotation', () => {
  it('each has rules and a component the host can start', async () => {
    for (const id of ['feedSort', 'postCrush', 'postJam']) expect(MINIGAMES.some((g) => g.id === id)).toBe(true);
    const onDone = jest.fn();
    await render(<MinigameHost visible gameId="postJam" b={BASE} onDone={onDone} />);
    expect(screen.getByText('Post Jam')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('game-start'));
    expect(screen.getByTestId('post-jam')).toBeTruthy();
    await advance(BASE.playables.postJam.seconds * 1000 + 300);
    expect(screen.getByTestId('game-result')).toHaveTextContent('You lost');
  });
});
