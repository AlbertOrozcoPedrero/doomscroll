import { fuzzRun } from '../testing/fuzz';
import { ABILITIES } from '../abilities';

// Whole runs with random choices and chaos event listeners: no exceptions, every invariant holds.
describe('fuzz: full runs keep every invariant', () => {
  const cases: [number, boolean, boolean][] = [
    [1, false, false],
    [2, false, true],
    [3, false, true],
    [4, true, true],
    [5, false, true],
  ];
  it.each(cases)('seed %i (Test mode %s, loaded %s)', (seed, test, loaded) => {
    const r = fuzzRun({ seed, test, chaos: true, loaded, maxSteps: 150 });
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
