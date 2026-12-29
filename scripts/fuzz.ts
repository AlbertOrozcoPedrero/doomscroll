/** Many fuzz runs: `npm run fuzz [runs]`. Fails loudly on the first broken invariant, like the jest fuzz test. */
import { fuzzRun } from '../src/game/testing/fuzz';

const runs = Number(process.argv[2] ?? 200);
let nights = 0, steps = 0, events = 0, actions = 0;
const t0 = Date.now();
for (let seed = 1; seed <= runs; seed++) {
  const o = { seed, test: seed % 4 === 3, chaos: seed % 3 !== 0, loaded: seed % 2 === 0 };
  try {
    const r = fuzzRun(o);
    if (seed % 25 === 0 && fuzzRun(o).fingerprint !== r.fingerprint) throw new Error('not deterministic');
    nights += r.nights; steps += r.steps; events += r.events; actions += r.actions;
  } catch (e) {
    console.error(`✗ seed ${seed}`, o, e);
    process.exit(1);
  }
}
console.log(`✓ ${runs} runs · ${nights} nights · ${steps} steps · ${events} events · ${actions} event actions · ${((Date.now() - t0) / 1000).toFixed(1)}s`);
