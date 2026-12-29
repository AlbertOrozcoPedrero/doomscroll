/**
 * Keeps the game light, and keeps every picture it was made from.
 *
 *   npx tsx scripts/shrink-art.ts          shrink what is new or changed, rebuild the post registry, print the sizes
 *   npx tsx scripts/shrink-art.ts --check  only report pictures that are not shrunk yet (exit 1 if any)
 *   npx tsx scripts/shrink-art.ts --webp   go back: the game uses the WebP pictures again (run it plain for AVIF)
 *
 * A post picture (assets/posts/<category>/*.jpg|png|webp) is in three places afterwards:
 *   assets-originals/posts/  the file as it came, full size (local only, gitignored)
 *   originals/posts/         864 px WebP, quality 80, in the repo and not in the app: the one to go back to
 *   assets/posts/            864 px AVIF, quality 50, made from the first: what the app has, about half the WebP
 * The PNGs (assets/girls, assets/shop) stay PNGs, re-saved with a colour palette: same names, same
 * transparency, about a third of the size.
 *
 * Run it after adding pictures (post-art.ts, girl-cutouts.ts, shop-bg.ts). It knows which files it made
 * (assets-originals/shrunk.json): any other file is taken as a new original. A new picture in the place of another: the
 * old original stays next to it (<name>.old1.jpg…). src/__tests__/originals.test.ts fails if a WebP or an AVIF is missing.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import sharp from 'sharp';

const ROOT = path.join(__dirname, '..');
const ASSETS = path.join(ROOT, 'assets');
const KEPT = path.join(ROOT, 'originals');
const BACKUP = path.join(ROOT, 'assets-originals');
const MANIFEST = path.join(BACKUP, 'shrunk.json');

/** a post picture's width in the app: 864 px is ~2.2× a 393-point phone, sharp enough for the art */
export const POST_WIDTH = 864;
export const WEBP_QUALITY = 80;
export const AVIF_QUALITY = 50;
const PNG_DIRS = ['girls', 'shop'];
const IMG = /\.(jpe?g|png|webp|avif)$/i;
/** how many at a time */
const AT_ONCE = 6;

const md5 = (file: string) => crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex');
const rel = (file: string) => path.relative(ASSETS, file);
const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;
const size = (list: string[]) => list.reduce((n, f) => n + fs.statSync(f).size, 0);

function files(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return fs.statSync(p).isDirectory() ? files(p) : IMG.test(f) ? [p] : [];
  });
}
function write(file: string, data: Buffer) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
}

/** Keeps a new original; one already there under its name stays too */
function keepOriginal(f: string): string {
  const keep = path.join(BACKUP, rel(f));
  const { dir, name, ext } = path.parse(keep);
  if (fs.existsSync(dir)) {
    for (const had of fs.readdirSync(dir).filter((x) => path.parse(x).name === name && md5(path.join(dir, x)) !== md5(f))) {
      let n = 1;
      while (fs.readdirSync(dir).some((x) => x.startsWith(`${name}.old${n}.`))) n += 1;
      fs.renameSync(path.join(dir, had), path.join(dir, `${name}.old${n}${path.extname(had)}`));
    }
  }
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(f, path.join(dir, name + ext));
  return keep;
}
/** The original of a picture this script made */
function originalOf(f: string): string | undefined {
  const { dir, name } = path.parse(path.join(BACKUP, rel(f)));
  const had = fs.existsSync(dir) ? fs.readdirSync(dir).find((x) => path.parse(x).name === name) : undefined;
  return had && path.join(dir, had);
}
/** are these two the same picture? (0 the same … 255) */
async function apart(a: string, b: string) {
  const [x, y] = await Promise.all([a, b].map((f) => sharp(f).resize(32, 48, { fit: 'fill' }).removeAlpha().raw().toBuffer()));
  return x.reduce((n, v, i) => n + Math.abs(v - y[i]), 0) / x.length;
}

async function shrinkPost(f: string, done: Record<string, string>) {
  const base = rel(f).replace(IMG, '');
  const webp = path.join(KEPT, `${base}.webp`);
  const avif = path.join(ASSETS, `${base}.avif`);
  const mine = done[rel(f)] === md5(f);
  let from = mine ? originalOf(f) : keepOriginal(f);
  if (mine) {
    write(webp, fs.readFileSync(f));
    // (its original was replaced since, or isn't on this computer: from the WebP itself)
    if (!from || (await apart(from, f)) > 6) {
      console.log(`! ${rel(f)}: made from its WebP, not from its original`);
      from = webp;
    }
  } else write(webp, await sharp(from!).resize({ width: POST_WIDTH, withoutEnlargement: true }).webp({ quality: WEBP_QUALITY, effort: 6 }).toBuffer());
  write(avif, await sharp(from!).resize({ width: POST_WIDTH, withoutEnlargement: true }).avif({ quality: AVIF_QUALITY, effort: 4 }).toBuffer());
  fs.rmSync(f);
  delete done[rel(f)];
  done[`${base}.avif`] = md5(avif);
}

const index = () => execSync('npx tsx scripts/post-art.ts --index', { cwd: ROOT, stdio: 'inherit' });

async function main() {
  const done: Record<string, string> = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {};
  const save = () => write(MANIFEST, Buffer.from(JSON.stringify(done, null, 1)));

  if (process.argv.includes('--webp')) {
    for (const f of files(path.join(ASSETS, 'posts')).filter((x) => x.endsWith('.avif'))) {
      const webp = f.replace(IMG, '.webp');
      fs.copyFileSync(path.join(KEPT, rel(webp)), webp);
      fs.rmSync(f);
      delete done[rel(f)];
      done[rel(webp)] = md5(webp);
    }
    save();
    index();
    return;
  }

  // (a post picture in the app is an AVIF: anything else is still to do)
  const posts = files(path.join(ASSETS, 'posts')).filter((f) => !f.endsWith('.avif'));
  const pngs = PNG_DIRS.flatMap((d) => files(path.join(ASSETS, d))).filter((f) => f.endsWith('.png') && done[rel(f)] !== md5(f));
  const todo = [...posts, ...pngs];
  if (process.argv.includes('--check')) {
    todo.forEach((f) => console.log(`not shrunk: ${rel(f)}`));
    console.log(todo.length ? `${todo.length} pictures to shrink: npx tsx scripts/shrink-art.ts` : 'all pictures are shrunk');
    process.exit(todo.length ? 1 : 0);
  }

  const queue = [...posts];
  try {
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let f = queue.shift(); f; f = queue.shift()) await shrinkPost(f, done);
    }));
    for (const f of pngs) {
      write(f, await sharp(keepOriginal(f)).png({ palette: true, quality: 95, compressionLevel: 9, effort: 10 }).toBuffer());
      done[rel(f)] = md5(f);
    }
  } finally {
    save();
  }
  if (posts.length) index();
  console.log(`${todo.length} shrunk · post pictures: ${mb(size(files(path.join(KEPT, 'posts'))))} as WebP → ${mb(size(files(path.join(ASSETS, 'posts'))))} in the app`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
