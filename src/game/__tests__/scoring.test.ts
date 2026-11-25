/** Scoring in named stages (scoring.ts): the runner, apart from any game content. */
import { BASE } from '../balance';
import { editionOps, runStages, ScoreOp, STAGES } from '../scoring';

const base = { view: 10, like: 4, viewSteps: [], likeSteps: [] };
const op = (o: Partial<ScoreOp> & Pick<ScoreOp, 'stage' | 'kind' | 'value'>): ScoreOp => ({ side: 'both', label: o.stage, ...o });

describe('runStages', () => {
  it('stages run in order (+Points → +Mult → ×Mult → friends → retrigger → last), whatever order ops come in', () => {
    expect(STAGES).toEqual(['points', 'mult', 'xmult', 'friends', 'retrigger', 'last']);
    const ops = [op({ stage: 'last', kind: 'x', value: 2 }), op({ stage: 'xmult', kind: 'x', value: 3 }), op({ stage: 'mult', kind: 'mult', value: 1 }), op({ stage: 'points', kind: 'add', value: 5 })];
    const a = runStages(BASE, base, ops);
    const b = runStages(BASE, base, [...ops].reverse());
    // ((10 + 5) × (1 + 1) × 3) × 2
    expect(a.view).toBe(180);
    expect(b).toEqual(a);
    expect(a.viewSteps.map((s) => s.source)).toEqual(['points', 'mult +1 Mult', 'xmult', 'last']);
  });

  it('the +Mult pool is one step: ×(1 + Σ), labelled with its parts', () => {
    const r = runStages(BASE, base, [op({ stage: 'mult', kind: 'mult', value: 2, label: 'A' }), op({ stage: 'mult', kind: 'mult', value: 1, label: 'B', side: 'like' })]);
    expect(r.view).toBe(30);
    expect(r.viewSteps).toEqual([{ source: 'A +2 Mult', delta: 20, mult: 3 }]);
    expect(r.like).toBe(16);
    expect(r.likeSteps).toEqual([{ source: 'A +2 · B +1 Mult', delta: 12, mult: 4 }]);
  });

  it('sides are separate; within a stage, ops keep their order (+5 then ×2 ≠ ×2 then +5)', () => {
    const r = runStages(BASE, base, [op({ stage: 'points', kind: 'add', value: 5, side: 'seen' }), op({ stage: 'points', kind: 'x', value: 2 })]);
    expect(r.view).toBe(30);
    expect(r.like).toBe(8);
    const s = runStages(BASE, base, [op({ stage: 'points', kind: 'x', value: 2 }), op({ stage: 'points', kind: 'add', value: 5, side: 'seen' })]);
    expect(s.view).toBe(25);
  });

  it('own Points (shown on the post) count only own +Points; multipliers skip values ≤ 0', () => {
    const r = runStages(BASE, { ...base, view: -3 }, [op({ stage: 'points', kind: 'add', value: 2, own: true }), op({ stage: 'points', kind: 'add', value: 7 }), op({ stage: 'last', kind: 'x', value: 2 })]);
    expect(r.ownView).toBe(-1);
    expect(r.view).toBe(12);
    expect(r.ownLike).toBe(6);
    expect(runStages(BASE, { ...base, view: -3 }, [op({ stage: 'last', kind: 'x', value: 2 })]).view).toBe(-3);
  });

  it('editions declare their stage: Rare +Points, Trending +Mult, Viral ×Mult last', () => {
    expect(editionOps('rare', BASE).map((o) => [o.stage, o.kind])).toEqual([['points', 'add']]);
    expect(editionOps('trending', BASE).map((o) => [o.stage, o.kind])).toEqual([['mult', 'mult']]);
    expect(editionOps('viral', BASE).map((o) => [o.stage, o.kind])).toEqual([['last', 'x']]);
    expect(editionOps('common', BASE)).toEqual([]);
  });
});
