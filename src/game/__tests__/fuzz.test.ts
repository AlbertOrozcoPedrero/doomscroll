import { fuzzRun } from '../testing/fuzz';

// One short whole run with random choices and chaos listeners: no exceptions, every invariant holds.
// (More seeds, and Test mode: fuzz.slow.test.ts.)
it('fuzz: a short run keeps every invariant', () => {
  const r = fuzzRun({ seed: 1, chaos: true, loaded: true, maxNights: 3, maxSteps: 80 });
  expect(r.nights).toBeGreaterThan(0);
  expect(r.actions).toBeGreaterThan(0);
});

it('fuzz: on the last difficulty too', () => {
  expect(fuzzRun({ seed: 2, difficulty: 4, loaded: true, maxNights: 3, maxSteps: 80 }).nights).toBeGreaterThan(0);
});
