import { fuzzRun } from '../testing/fuzz';

// One short whole run with random choices and chaos listeners: no exceptions, every invariant holds.
// (More seeds and difficulties: fuzz.slow.test.ts.)
it('fuzz: a short run keeps every invariant', () => {
  const r = fuzzRun({ seed: 1, chaos: true, loaded: true, maxNights: 3, maxSteps: 80 });
  expect(r.nights).toBeGreaterThan(0);
  expect(r.actions).toBeGreaterThan(0);
});
