import fs from 'fs';
import path from 'path';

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
