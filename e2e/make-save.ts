// Writes a ready-to-shop day-2 save for the e2e smoke tests: npx tsx e2e/make-save.ts > /tmp/e2e-save.json
import { newSave } from '../src/game/economy';
const b = newSave(11);
console.log(JSON.stringify({ ...b, day: 2, firstNightDone: true, dopamine: 99999 }));
