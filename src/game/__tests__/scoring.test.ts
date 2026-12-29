/** Scoring in named stages (scoring.ts): the runner, apart from any game content. */
import { BASE } from '../balance';
import { runStages, ScoreOp, STAGES } from '../scoring';

const base = { view: 10, like: 4, viewSteps: [], likeSteps: [] };
const op = (o: Partial<ScoreOp> & Pick<ScoreOp, 'stage' | 'kind' | 'value'>): ScoreOp => ({ side: 'both', label: o.stage, ...o });

describe('runStages', () => {
  it('stages run in order (+Points → hooks → retrigger), whatever order ops come in', () => {
    expect(STAGES).toEqual(['points', 'hooks', 'retrigger']);
    const ops = [op({ stage: 'retrigger', kind: 'x', value: 2 }), op({ stage: 'points', kind: 'add', value: 5 })];
    const a = runStages(BASE, base, ops);
    const b = runStages(BASE, base, [...ops].reverse());
    // (10 + 5) × 2
    expect(a.view).toBe(30);
    expect(b).toEqual(a);
    expect(a.viewSteps.map((s) => s.source)).toEqual(['points', 'retrigger']);
  });

  it('sides are separate; within a stage, ops keep their order (+5 then ×2 ≠ ×2 then +5)', () => {
    const r = runStages(BASE, base, [op({ stage: 'points', kind: 'add', value: 5, side: 'seen' }), op({ stage: 'points', kind: 'x', value: 2 })]);
    expect(r.view).toBe(30);
    expect(r.like).toBe(8);
    const s = runStages(BASE, base, [op({ stage: 'points', kind: 'x', value: 2 }), op({ stage: 'points', kind: 'add', value: 5, side: 'seen' })]);
    expect(s.view).toBe(25);
  });

  it('own Points (shown on the post) count only own +Points; multipliers skip values ≤ 0', () => {
    const r = runStages(BASE, { ...base, view: -3 }, [op({ stage: 'points', kind: 'add', value: 2, own: true }), op({ stage: 'points', kind: 'add', value: 7 }), op({ stage: 'retrigger', kind: 'x', value: 2 })]);
    expect(r.ownView).toBe(-1);
    expect(r.view).toBe(12);
    expect(r.ownLike).toBe(6);
    expect(runStages(BASE, { ...base, view: -3 }, [op({ stage: 'retrigger', kind: 'x', value: 2 })]).view).toBe(-3);
  });
});
