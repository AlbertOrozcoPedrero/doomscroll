/**
 * The music the app plays, made from the originals: every originals/music/<name>.wav (in the repo, not in the app)
 * becomes assets/music/<name>.m4a (AAC, 64 kbit/s: about a fifth of the size, and it starts on the same sample).
 * The sound effects too: originals/sfx → assets/sfx, and the list of them (src/sounds.generated.ts).
 *
 *   npx tsx scripts/compress-music.ts
 *
 * AAC in an .m4a and not MP3: an MP3 starts some tens of ms late, and a game played to the beat can't.
 */
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..');
const FROM = path.join(ROOT, 'originals/music');
const TO = path.join(ROOT, 'assets/music');
export const KBITS = 64;

function light(wav: string, m4a: string) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ffmpeg = require('ffmpeg-static') as string;
  fs.mkdirSync(path.dirname(m4a), { recursive: true });
  execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', wav, '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'aac', '-b:a', `${KBITS}k`, '-movflags', '+faststart', m4a]);
}

/** One song (its name, without .wav) */
export function compress(name: string) {
  const [wav, m4a] = [path.join(FROM, `${name}.wav`), path.join(TO, `${name}.m4a`)];
  light(wav, m4a);
  console.log(`${name}: ${(fs.statSync(wav).size / 1e6).toFixed(1)} MB → ${(fs.statSync(m4a).size / 1e6).toFixed(1)} MB`);
}

/** Every sound effect, and the list the game plays them from */
export function compressSounds() {
  const from = path.join(ROOT, 'originals/sfx');
  const names = fs.readdirSync(from).filter((x) => x.endsWith('.wav')).map((x) => x.slice(0, -4)).sort();
  let size = 0;
  const lines = names.map((n) => {
    const [wav, m4a] = [path.join(from, `${n}.wav`), path.join(ROOT, `assets/sfx/${n}.m4a`)];
    light(wav, m4a);
    size += fs.statSync(m4a).size;
    // (16 bit, one channel)
    const ms = Math.round(((fs.statSync(wav).size - 44) / 2 / 44100) * 1000);
    return `  ${n}: { file: require('../assets/sfx/${n}.m4a'), ms: ${ms} },`;
  });
  fs.writeFileSync(path.join(ROOT, 'src/sounds.generated.ts'), `// Made by scripts/compress-music.ts from originals/sfx. Don't edit it.\n/** each sound effect, and how long it is */\nexport const SOUNDS = {\n${lines.join('\n')}\n} as const;\n`);
  console.log(`${names.length} sounds: ${(size / 1e3).toFixed(0)} kB`);
}

if (require.main === module) {
  for (const f of fs.readdirSync(FROM).filter((x) => x.endsWith('.wav'))) compress(f.slice(0, -4));
  compressSounds();
}
