/**
 * The friends' and objects' pictures as the game shows them (ItemPic.tsx: the bar, the store, packs, tooltips; friends
 * also in the scoring strips, HandScoreStrips.tsx): small copies of assets/friends/<alias>.png and
 * assets/objects/<alias>.png, and their index. Friends also in black and white (a phone can't grey a picture on its own
 * everywhere), and tall, big enough to fill the screen (the Friend pack's stories, FriendPackScreen.tsx: an AVIF, as the posts').
 *   npx tsx scripts/friend-panels.ts
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { FRIENDS } from '../src/game/friends';
import { OBJECTS } from '../src/game/objects';

const FROM = 'assets/friends';
const TO = 'assets/friend-panels';
const TALL_TO = 'assets/friend-stories';
const OBJ_FROM = 'assets/objects';
const OBJ_TO = 'assets/object-panels';
const OUT = 'src/components/friendArt.generated.ts';

async function main() {
  mkdirSync(TO, { recursive: true });
  mkdirSync(TALL_TO, { recursive: true });
  mkdirSync(OBJ_TO, { recursive: true });
  const ids = readdirSync(FROM).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)).sort();
  await Promise.all(
    ids.map(async (id) => {
      await sharp(`${FROM}/${id}.png`).resize(480, 480, { fit: 'cover' }).webp({ quality: 80 }).toFile(`${TO}/${id}.webp`);
      await sharp(`${FROM}/${id}.png`).resize(240, 240, { fit: 'cover' }).grayscale().webp({ quality: 75 }).toFile(`${TO}/${id}.off.webp`);
      await sharp(`${FROM}/${id}.png`).resize(620, 1100, { fit: 'cover' }).avif({ quality: 50, effort: 4 }).toFile(`${TALL_TO}/${id}.avif`);
    }),
  );
  const objects = OBJECTS.map((o) => o.id).filter((id) => existsSync(`${OBJ_FROM}/${id}.png`));
  await Promise.all(objects.map((id) => sharp(`${OBJ_FROM}/${id}.png`).resize(360, 360, { fit: 'cover' }).webp({ quality: 80 }).toFile(`${OBJ_TO}/${id}.webp`)));
  // (a friend's picture: by its alias; the pictures already say `rush` where some aliases still say `like`)
  const found = FRIENDS.flatMap((f) => {
    const pic = [f.id, f.id.replace('.like.', '.rush.')].find((x) => ids.includes(x));
    return pic ? [{ id: f.id, pic }] : [];
  });
  const line = ({ id, pic }: { id: string; pic: string }) => `  '${id}': { on: require('../../${TO}/${pic}.webp'), off: require('../../${TO}/${pic}.off.webp'), tall: require('../../${TALL_TO}/${pic}.avif') },`;
  writeFileSync(OUT, `// Made by scripts/friend-panels.ts: don't edit.\n/** a friend's picture by alias: in colour (on), in black and white (off), filling the screen (tall) */\nexport const FRIEND_ART: Record<string, { on: number; off: number; tall: number }> = {\n${found.map(line).join('\n')}\n};\n/** an object's picture by alias */\nexport const OBJECT_ART: Record<string, number> = {\n${objects.map((id) => `  '${id}': require('../../${OBJ_TO}/${id}.webp'),`).join('\n')}\n};\n`);
  console.log(`${found.length} of ${FRIENDS.length} friends and ${objects.length} of ${OBJECTS.length} objects have a picture`);
}
void main();
