/** Bath Time, Order Up! and Final Boarding: their rules, and bots that check they can be won and lost */
import { apply, Boarding, newBoarding, steer, stepBoarding, WIDTH, crowdR } from '../../components/minigames/boardingLogic';
import { newBath, spotAt, stepBath, touch } from '../../components/minigames/bathLogic';
import { newOrder, Order, Stop, stepOrder, tapStop } from '../../components/minigames/orderLogic';
import { BASE } from '../balance';
import { rngFor } from '../rng';

const DT = 1 / 30;
const SEEDS = Array.from({ length: 40 }, (_, i) => i);
const share = (won: boolean[]) => won.filter(Boolean).length / won.length;

describe('Bath Time', () => {
  const cfg = BASE.playables.bath;
  /** rubs the first muddy spot to and fro at `speed` units a second, and lets go `react` s after it starts to tremble */
  const bot = (seed: number, react: number, speed = 750) => {
    const rng = rngFor(seed, 'bath');
    const s = newBath(cfg, rng);
    let side = 1;
    for (let k = 0; !s.result && k < 3000; k++) {
      const i = s.mud.findIndex((m) => m > 0);
      const stop = s.mood === 'shake' ? react < cfg.warn : s.mood === 'warn' ? s.age >= react : s.mood !== 'calm';
      if (stop || i < 0) touch(s, null, cfg);
      else {
        const p = spotAt(s, i);
        side = -side;
        touch(s, { x: p.x + (side * speed * DT) / 2, y: p.y }, cfg);
      }
      stepBath(s, DT, cfg, rng);
    }
    return s;
  };
  it('letting go in time wins it; never letting go, scrubbing slowly or doing nothing loses it', () => {
    const won = (react: number, speed?: number) => share(SEEDS.map((x) => bot(x, react, speed).result === 'won'));
    expect(won(0.35)).toBeGreaterThan(0.9);
    expect(won(9)).toBeLessThan(0.05);
    expect(won(0.35, 250)).toBeLessThan(0.1);
    expect(bot(1, 9).soaked).toBe(cfg.maxSoaked);
    const idle = newBath(cfg, rngFor(1, 'bath'));
    for (let k = 0; !idle.result && k < 3000; k++) stepBath(idle, DT, cfg, rngFor(1, 'bath'));
    expect([idle.result, idle.soaked]).toEqual(['lost', 0]);
    expect(idle.t).toBeCloseTo(cfg.seconds, 0);
  });
  it('holding still rubs nothing off, and a shake with no finger on it is harmless', () => {
    const rng = rngFor(2, 'bath');
    const s = { ...newBath(cfg, rng), mood: 'calm' as const };
    const p = spotAt(s, 0);
    touch(s, p, cfg);
    touch(s, p, cfg);
    expect(s.mud[0]).toBe(1);
    touch(s, { x: p.x + 20, y: p.y }, cfg);
    expect(s.mud[0]).toBeLessThan(1);
    touch(s, null, cfg);
    const w = { ...s, mood: 'warn' as const, age: cfg.warn };
    stepBath(w, DT, cfg, rng);
    expect([w.mood, w.soaked]).toEqual(['shake', 0]);
  });
});

describe('Order Up!', () => {
  const cfg = BASE.playables.orderUp;
  const DISHES = ['coffee', 'cake', 'ramen', 'burger'];
  /** serves whoever has the least time left, thinking `think` s before each trip */
  const bot = (seed: number, think: number) => {
    const rng = rngFor(seed, 'o');
    const s: Order = newOrder(cfg, DISHES);
    let free = 0;
    for (let k = 0; !s.result && k < 3000; k++) {
      if (s.queue.length) free = s.t;
      else if (s.t - free >= think) {
        const i = s.tables.map((x, n) => ({ c: x.c, n })).filter((x) => x.c?.mood === 'waiting').sort((a, b) => a.c!.left - b.c!.left)[0]?.n;
        if (i !== undefined) {
          const stops: Stop[] = s.tables[i].c!.wants.filter((w) => !s.hands.includes(w)).map((w) => ({ kind: 'dish', i: DISHES.indexOf(w) }));
          for (const st of [...stops, { kind: 'table', i } as Stop]) tapStop(s, st);
        }
      }
      stepOrder(s, DT, cfg, rng);
    }
    return s;
  };
  it('quick taps win it, slow ones often don’t, no taps lose it', () => {
    const q = share(SEEDS.map((x) => bot(x, 0.7).result === 'won'));
    const slow = share(SEEDS.map((x) => bot(x, 3.2).result === 'won'));
    expect(q).toBeGreaterThan(0.9);
    expect(slow).toBeLessThan(0.4);
    expect(SEEDS.every((x) => bot(x, 999).result === 'lost')).toBe(true);
  });
  it('two hands: a third dish takes the place of the first; a dish comes back after a while', () => {
    const s = newOrder(cfg, DISHES);
    const rng = rngFor(1, 'o');
    for (const i of [0, 1, 2]) tapStop(s, { kind: 'dish', i });
    for (let k = 0; k < 60; k++) stepOrder(s, DT, cfg, rng);
    expect(s.hands).toEqual(['cake', 'ramen']);
    expect(s.counter[2].ready).toBeGreaterThan(s.t);
  });
});

describe('Final Boarding', () => {
  const cfg = BASE.playables.boarding;
  const run = (seed: number, how: (s: Boarding) => void) => {
    const s = newBoarding(cfg, rngFor(seed, 'b'));
    for (let k = 0; !s.result && k < 3000; k++) {
      how(s);
      stepBoarding(s, DT, cfg);
    }
    return s;
  };
  /** heads for the better gate, and round what's in the way (when it `dodges`) */
  const good = (dodges: boolean) => (s: Boarding) => {
    const g = s.gates.find((x) => x.took === undefined);
    const b = dodges ? s.blocks.find((x) => x.hit === undefined && x.z > s.z && x.z - s.z < 13 && !(g && g.z < x.z)) : undefined;
    if (b) {
      const need = WIDTH[b.kind] + crowdR(s.n) + 0.05;
      steer(s, b.x > 0 ? b.x - need : b.x + need);
    } else if (g) steer(s, apply(s.n, g.ops[0]) >= apply(s.n, g.ops[1]) ? -0.5 : 0.5);
  };
  it('the better gates and some dodging fill the plane; standing in one lane or picking at random mostly doesn’t', () => {
    const best = share(SEEDS.map((x) => run(x, good(true)).result === 'won'));
    const blind = share(SEEDS.map((x) => run(x, () => {}).result === 'won'));
    const lane = share(SEEDS.map((x) => run(x, (s) => steer(s, -0.5)).result === 'won'));
    expect(best).toBeGreaterThan(0.9);
    expect(blind).toBeLessThan(0.3);
    expect(lane).toBeLessThan(0.3);
  });
  it('gates do their sums', () => {
    expect([apply(7, { kind: '+', n: 10, why: '' }), apply(7, { kind: 'x', n: 2, why: '' }), apply(7, { kind: '-', n: 8, why: '' }), apply(7, { kind: '/', n: 2, why: '' })]).toEqual([17, 14, 0, 3]);
  });
});
