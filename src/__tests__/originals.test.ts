import fs from 'fs';
import path from 'path';
import { SOUNDS } from '../sounds.generated';

const ROOT = path.join(__dirname, '../..');
/** every file under `dir`, without its extension, that has this one */
const names = (dir: string, ext: string): string[] =>
  (fs.readdirSync(path.join(ROOT, dir), { recursive: true }) as string[]).filter((f) => f.endsWith(ext)).map((f) => f.slice(0, -ext.length)).sort();
const all = (dir: string) => (fs.readdirSync(path.join(ROOT, dir), { recursive: true, withFileTypes: true }) as fs.Dirent[]).filter((f) => f.isFile()).length;

it('every post picture in the app is an AVIF with its WebP kept in originals/ (if not: npx tsx scripts/shrink-art.ts)', () => {
  const app = names('assets/posts', '.avif');
  expect(app.length).toBeGreaterThan(500);
  expect(names('originals/posts', '.webp')).toEqual(app);
  expect(all('assets/posts')).toBe(app.length);
});

it('every song in the app has its WAV kept in originals/ (if not: npx tsx scripts/compress-music.ts)', () => {
  const app = names('assets/music', '.m4a');
  expect(app).toContain('skip-beat');
  expect(names('originals/music', '.wav')).toEqual(app);
  expect(all('assets/music')).toBe(app.length);
});

it('every sound effect too, and the list the game plays has them all', () => {
  const app = names('assets/sfx', '.m4a');
  expect(app).toContain('like');
  // (the WAVs are never committed: only where they were made)
  if (fs.existsSync(path.join(ROOT, 'originals/sfx'))) expect(names('originals/sfx', '.wav')).toEqual(app);
  expect(all('assets/sfx')).toBe(app.length);
  expect(Object.keys(SOUNDS).sort()).toEqual(app);
});
