/**
 * Minigame beatability sims (slow tier): bots play many boards to check the games are winnable in their time.
 */
import { BASE } from '../../game/balance';
import { rngFor } from '../../game/rng';
import { Dir, FrogState, hopFrog, newFrog, stepFrog } from '../../components/minigames/frogLogic';
import { badCount, collapse, findClear, findMove, hasMove, newCrush, reshuffle, swapCells } from '../../components/minigames/crushLogic';

describe('Doom Crossing', () => {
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

describe('Post Crush', () => {
  const cfg = BASE.playables.postCrush;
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
});
