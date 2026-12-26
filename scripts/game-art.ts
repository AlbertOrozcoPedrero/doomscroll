/**
 * The pictures of the bedrooms, bosses, vouchers and packs: from what ChatGPT made (reports/incoming/more, messages in
 * reports/chatgpt-relay/assetsbuild.py) to the sizes the game uses, and the list of them (src/components/gameArt.generated.ts).
 *
 *   npx tsx scripts/game-art.ts
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { BOSSES } from '../src/game/bosses';
import { PLAYABLE } from '../src/game/characters';
import { UPGRADES } from '../src/game/economy';
import { OBJECT_PACK_KINDS } from '../src/game/objectPack';

const FROM = 'reports/incoming/more';
/** two vouchers were asked for under the names they had then */
const VOUCHER_FILE: Record<string, string> = { likes: 'hand', foresee: 'reveal' };

const SETS = [
  { name: 'ROOM_ART', doc: "each pair's bedroom at night, by the girl's id", dir: 'rooms', w: 1024, h: 1536, ids: PLAYABLE.filter((c) => c.who === 'girl').map((c) => c.id), file: (id: string) => `room-${id}` },
  { name: 'MORNING_ART', doc: 'the same bedrooms in the morning', dir: 'mornings', w: 1024, h: 1536, ids: PLAYABLE.filter((c) => c.who === 'girl').map((c) => c.id), file: (id: string) => `morning-${id}` },
  { name: 'BOSS_ART', doc: 'the weekend bosses', dir: 'bosses', w: 480, h: 480, ids: BOSSES.map((b) => b.id as string), file: (id: string) => `boss-${id}` },
  { name: 'VOUCHER_ART', doc: 'the vouchers', dir: 'vouchers', w: 360, h: 360, ids: UPGRADES.map((u) => u.id as string), file: (id: string) => `voucher-${VOUCHER_FILE[id] ?? id}` },
  { name: 'PACK_ART', doc: 'the packs, by kind', dir: 'packs', w: 640, h: 640, ids: OBJECT_PACK_KINDS as string[], file: (id: string) => `pack-${id}` },
];

async function main() {
  const out = ["// Made by scripts/game-art.ts: don't edit."];
  for (const s of SETS) {
    mkdirSync(`assets/${s.dir}`, { recursive: true });
    out.push(`/** ${s.doc} */`, `export const ${s.name}: Record<string, number> = {`);
    for (const id of s.ids) {
      const from = `${FROM}/${s.file(id)}.jpg`;
      const to = `assets/${s.dir}/${id}.webp`;
      if (existsSync(from)) await sharp(from).resize(s.w, s.h, { fit: 'cover' }).webp({ quality: 82 }).toFile(to);
      if (!existsSync(to)) console.log(`missing: ${s.file(id)}`);
      else out.push(`  ${id}: require('../../${to}'),`);
    }
    out.push('};');
  }
  writeFileSync('src/components/gameArt.generated.ts', out.join('\n') + '\n');
}
main();
