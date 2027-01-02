/**
 * How many friends play with each mechanic, fewest first, to see which ones need more (src/game/mechanics.ts).
 *
 *   npx tsx scripts/friend-mechanics.ts          the table
 *   npx tsx scripts/friend-mechanics.ts saves    only that one, with what each friend does
 */
import { FRIENDS, FriendRarity, friendHandle, friendText } from '../src/game/friends';
import { Mechanic, MECHANICS, mechanicsOf } from '../src/game/mechanics';

const only = process.argv[2];
if (only && !(only in MECHANICS)) throw new Error(`No mechanic "${only}": ${Object.keys(MECHANICS).join(', ')}`);
const rows = (Object.keys(MECHANICS) as Mechanic[])
  .map((m) => ({ m, friends: FRIENDS.filter((f) => mechanicsOf(f).includes(m)) }))
  .sort((a, b) => a.friends.length - b.friends.length);

if (only) for (const f of rows.find((r) => r.m === only)!.friends) console.log(`${f.rarity.padEnd(9)} ${friendHandle(f).padEnd(24)} ${f.id.padEnd(20)} ${friendText(f)}`);
else {
  const RARITIES: FriendRarity[] = ['common', 'uncommon', 'rare', 'legend'];
  console.log(`${'mechanic'.padEnd(52)} all  ${RARITIES.map((r) => r.padEnd(9)).join('')}`);
  for (const { m, friends } of rows) console.log(`${MECHANICS[m].padEnd(52)} ${String(friends.length).padStart(3)}  ${RARITIES.map((r) => String(friends.filter((f) => f.rarity === r).length || '·').padEnd(9)).join('')}`);
  console.log(`\n${FRIENDS.length} friends (some are in two)`);
}
