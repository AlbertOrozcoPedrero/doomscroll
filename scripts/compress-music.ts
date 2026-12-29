/**
 * The music the app plays, made from the originals: every originals/music/<name>.wav (in the repo, not in the app)
 * becomes assets/music/<name>.m4a (AAC, 64 kbit/s: about a fifth of the size, and it starts on the same sample).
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

/** One song (its name, without .wav) */
export function compress(name: string) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ffmpeg = require('ffmpeg-static') as string;
  fs.mkdirSync(TO, { recursive: true });
  const [wav, m4a] = [path.join(FROM, `${name}.wav`), path.join(TO, `${name}.m4a`)];
  execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', wav, '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'aac', '-b:a', `${KBITS}k`, '-movflags', '+faststart', m4a]);
  console.log(`${name}: ${(fs.statSync(wav).size / 1e6).toFixed(1)} MB → ${(fs.statSync(m4a).size / 1e6).toFixed(1)} MB`);
}

if (require.main === module) for (const f of fs.readdirSync(FROM).filter((x) => x.endsWith('.wav'))) compress(f.slice(0, -4));
