import { fuzzRun } from '../testing/fuzz';
import { ABILITIES } from '../abilities';
import { Difficulty } from '../balance';

// Whole runs with random choices and chaos event listeners: no exceptions, every invariant holds.
describe('fuzz: full runs keep every invariant', () => {
  const cases: [number, Difficulty, boolean][] = [
    [1, 'normal', false],
    [2, 'hard', true],
    [3, 'easy', true],
    [4, 'test', true],
    [5, 'normal', true],
  ];
  it.each(cases)('seed %i (%s, loaded %s)', (seed, difficulty, loaded) => {
    const r = fuzzRun({ seed, difficulty, chaos: true, loaded, maxSteps: 150 });
    expect(r.nights).toBeGreaterThan(0);
    expect(r.events).toBeGreaterThan(0);
    expect(r.actions).toBeGreaterThan(0);
  });

  it.each(Object.keys(ABILITIES))('as %s, with her ability', (character) => {
    const r = fuzzRun({ seed: 21, character, chaos: true, loaded: true, maxNights: 8, maxSteps: 120 });
    expect(r.nights).toBeGreaterThan(0);
  });

  it('is deterministic (same seed, same run)', () => {
    const a = fuzzRun({ seed: 9, chaos: true, loaded: true, maxNights: 6, maxSteps: 120 });
    const b = fuzzRun({ seed: 9, chaos: true, loaded: true, maxNights: 6, maxSteps: 120 });
    expect(a.fingerprint).toBe(b.fingerprint);
  });

  it('plays without chaos listeners too (real content only)', () => {
    const r = fuzzRun({ seed: 11, loaded: true, maxSteps: 150 });
    expect(r.nights).toBeGreaterThan(0);
  });
});
