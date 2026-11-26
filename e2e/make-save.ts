// Saves for the e2e flows: npx tsx e2e/make-save.ts [variant] > save.json
//   (none)      a ready-to-shop day-2 save
//   tarot       + 2 friends, and an open item pack (2 picks): Glow Up, Flash Filter, Espresso Shot, Hype It
//   tarot-only  + an open pack with tarot cards only: On Repeat (#relatable), Saturate Filter, Rebrand: Pets
import { newSave } from '../src/game/economy';
import { describeChoice, ensureShop, PACK_MAP } from '../src/game/shop';
import type { SaveData } from '../src/game/types';

const variant = process.argv[2] ?? '';
const base: SaveData = { ...newSave(11), day: 2, firstNightDone: true, dopamine: 99999 } as SaveData;
const pack = (keys: string[], picks: number): SaveData => {
  const s = ensureShop({ ...base, friends: [...base.friends, 'plug', 'cloutchaser'] });
  return { ...s, openPack: { id: `e2e-${variant}`, pack: PACK_MAP.items, choices: keys.map((k) => describeChoice('items', k, s)), picksLeft: picks, taken: [] } };
};
const out =
  variant === 'tarot' ? pack(['glowup', 'filter-flash', 'espresso', 'hypeit'], 2)
  : variant === 'tarot-only' ? pack(['onrepeat', 'filter-saturate', 'rebrand-pets'], 1)
  : base;
console.log(JSON.stringify(out));
