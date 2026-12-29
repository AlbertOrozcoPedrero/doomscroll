import fs from 'fs';
import path from 'path';
import { charsInGame } from '../../scripts/lib/font-chars';

it("the game's font has every character its texts use (if not: npx tsx scripts/subset-fonts.ts)", () => {
  const root = path.join(__dirname, '../..');
  const has = new Set(fs.readFileSync(path.join(root, 'assets/fonts/chars.txt'), 'utf8'));
  expect(charsInGame(root).filter((c) => !has.has(c))).toEqual([]);
});
