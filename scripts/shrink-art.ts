/**
 * Keeps the game light: shrinks the pictures in assets/ for the app, and keeps every original in
 * assets-originals/ (same paths, local only, gitignored) so any of them can be put back.
 *
 *   npx tsx scripts/shrink-art.ts          shrink what is new or changed, rebuild the post registry, print the sizes
 *   npx tsx scripts/shrink-art.ts --check  only report pictures that are not shrunk yet (exit 1 if any)
 *
 * Post pictures (assets/posts/<category>/*.jpg|png|webp) become 864 px wide WebP (quality 80): on a phone they look
 * the same as the 1024 px originals (checked side by side on 2026-12-19) at about half the size.
 * The PNGs (assets/girls, assets/menu, assets/shop) stay PNGs, re-saved with a colour palette: same names, same
 * transparency, about a third of the size.
 *
 * Run it after adding pictures (post-art.ts, girl-cutouts.ts, menu-tiles.ts, shop-bg.ts). It knows which files it made
 * (assets-originals/shrunk.json): any other file is taken as a new original, backed up, then shrunk.
 * To undo one: copy it back from assets-originals/ (for a post, delete the .webp too) and run post-art.ts --index.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import sharp from 'sharp';

const ROOT = path.join(__dirname, '..');
const ASSETS = path.join(ROOT, 'assets');
const BACKUP = path.join(ROOT, 'assets-originals');
const MANIFEST = path.join(BACKUP, 'shrunk.json');

/** a post picture's width in the app: 864 px is ~2.2× a 393-point phone, sharp enough for the art */
export const POST_WIDTH = 864;
export const POST_QUALITY = 80;
const PNG_DIRS = ['girls', 'menu', 'shop'];
const IMG = /\.(jpe?g|png|webp)$/i;

const md5 = (file: string) => crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex');
const rel = (file: string) => path.relative(ASSETS, file);
const kb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;

function files(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return fs.statSync(p).isDirectory() ? files(p) : IMG.test(f) ? [p] : [];
  });
}

async function main() {
  const check = process.argv.includes('--check');
  const done: Record<string, string> = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {};
  const posts = files(path.join(ASSETS, 'posts'));
  const pngs = PNG_DIRS.flatMap((d) => files(path.join(ASSETS, d))).filter((f) => f.endsWith('.png'));
  const todo = [...posts, ...pngs].filter((f) => done[rel(f)] !== md5(f));
  if (check) {
    todo.forEach((f) => console.log(`not shrunk: ${rel(f)}`));
    console.log(todo.length ? `${todo.length} pictures to shrink: npx tsx scripts/shrink-art.ts` : 'all pictures are shrunk');
    process.exit(todo.length ? 1 : 0);
  }

  const before = [...posts, ...pngs].reduce((n, f) => n + fs.statSync(f).size, 0);
  for (const f of todo) {
    // a new original: keep it before touching it
    const keep = path.join(BACKUP, rel(f));
    fs.mkdirSync(path.dirname(keep), { recursive: true });
    fs.copyFileSync(f, keep);
    let out = f;
    if (posts.includes(f)) {
      out = f.replace(IMG, '.webp');
      const buf = await sharp(keep).resize({ width: POST_WIDTH, withoutEnlargement: true }).webp({ quality: POST_QUALITY, effort: 6 }).toBuffer();
      if (out !== f) fs.rmSync(f);
      fs.writeFileSync(out, buf);
    } else {
      fs.writeFileSync(out, await sharp(keep).png({ palette: true, quality: 95, compressionLevel: 9, effort: 10 }).toBuffer());
    }
    done[rel(out)] = md5(out);
    console.log(`✓ ${rel(f)}${out !== f ? ` → ${path.basename(out)}` : ''}`);
  }
  fs.mkdirSync(BACKUP, { recursive: true });
  fs.writeFileSync(MANIFEST, JSON.stringify(done, null, 1));

  if (todo.some((f) => posts.includes(f))) execSync('npx tsx scripts/post-art.ts --index', { cwd: ROOT, stdio: 'inherit' });
  const now = [...files(path.join(ASSETS, 'posts')), ...pngs].reduce((n, f) => n + fs.statSync(f).size, 0);
  console.log(`${todo.length} shrunk · pictures: ${kb(before)} → ${kb(now)} · originals kept in assets-originals/`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
