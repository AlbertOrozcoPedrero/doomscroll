/**
 * What players think of the gallery's pictures (the counter: server/), to choose the ones to draw again.
 *
 *   npx tsx scripts/votes.ts                  the pictures, worst first, and a page to look at them: reports/votes/index.html
 *   npx tsx scripts/votes.ts --girl=hana      only hers (or his)
 *   npx tsx scripts/votes.ts --retire=hana-7  takes a picture out of the game for good, once its replacement is in
 *
 * Worst first: the share of dislikes we can be sure of (Wilson's lower bound), so 40 of 50 goes before 1 of 1.
 * A replacement never takes the old number: it gets the character's next one (shown for each), so votes never mix.
 */
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { ask } from './lib/server';
import { ART_IDS, BAD_PIC_IDS, BOY_PIC_IDS } from '../src/game/artIds.generated';

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'reports/votes');
/** the pictures taken out: their WebP, in the same folders as originals/posts */
const RETIRED = path.join(ROOT, 'originals/retired');
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);

const files = (dir: string): string[] => (fs.existsSync(dir) ? (fs.readdirSync(dir, { recursive: true }) as string[]) : []).filter((f) => /-\d+\.\w+$/.test(f));
const idOf = (f: string) => path.basename(f, path.extname(f));
const who = (id: string) => id.split('-')[0];
const num = (id: string) => Number(id.split('-')[1]);
const app = new Map(files(path.join(ROOT, 'assets/posts')).map((f) => [idOf(f), f]));

/** What each picture shows, from where its scene is written */
function scenes(): Record<string, string> {
  const out: Record<string, string> = {};
  let girl = '';
  for (const line of fs.readFileSync(path.join(ROOT, 'src/game/girlCaptions.ts'), 'utf8').split('\n')) {
    girl = /^ {2}([a-z]+): \[/.exec(line)?.[1] ?? girl;
    const s = /^ {4}\/\/ (\d+) (.+)/.exec(line);
    if (s) out[`${girl}-${s[1]}`] = s[2];
  }
  let boy = '';
  for (const line of fs.readFileSync(path.join(ROOT, 'scripts/boys-feed.md'), 'utf8').split('\n')) {
    boy = /^### ([A-Z][a-z]+)/.exec(line)?.[1].toLowerCase() ?? boy;
    const s = /^(\d+)\. (.+?)(?: \| .*)?$/.exec(line);
    if (s && boy) out[`${boy}-${s[1]}`] = s[2];
  }
  return out;
}

/** The number a character's next picture gets: after the last one there ever was */
const nextOf = (id: string) => `${who(id)}-${Math.max(...[...app.keys(), ...files(RETIRED).map(idOf)].filter((x) => who(x) === who(id)).map(num)) + 1}`;

function wilson(bad: number, n: number): number {
  if (!n) return 0;
  const z = 1.96, p = bad / n;
  return (p + (z * z) / (2 * n) - z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n);
}

function retire(id: string) {
  const f = app.get(id);
  if (!f) throw new Error(`There's no picture ${id} in assets/posts`);
  const webp = f.replace(/\.\w+$/, '.webp');
  const from = path.join(ROOT, 'originals/posts', webp);
  if (!fs.existsSync(from)) throw new Error(`${id} has no original in originals/posts: run npx tsx scripts/shrink-art.ts first`);
  fs.mkdirSync(path.dirname(path.join(RETIRED, webp)), { recursive: true });
  fs.renameSync(from, path.join(RETIRED, webp));
  // (the AVIF is made from the WebP that was just kept)
  fs.rmSync(path.join(ROOT, 'assets/posts', f));
  execSync('npx tsx scripts/post-art.ts --index', { cwd: ROOT, stdio: 'inherit' });
  console.log(`${id} is out of the game; its original: originals/retired/${webp}. Leave its caption where it is: the others go by their place.`);
}

async function main() {
  const out = arg('retire');
  if (out) return retire(out);
  const votes = (await ask('GET', '/votes')) as Record<string, { likes: number; dislikes: number }>;
  const scene = scenes();
  const all = [...Object.values(ART_IDS), ...Object.values(BAD_PIC_IDS), BOY_PIC_IDS].flatMap((x) => x ?? []);
  const pics = all
    .filter((id) => !arg('girl') || who(id) === arg('girl'))
    .map((id) => ({ id, ...(votes[id] ?? { likes: 0, dislikes: 0 }) }))
    .map((p) => ({ ...p, score: wilson(p.dislikes, p.likes + p.dislikes), next: nextOf(p.id), scene: scene[p.id] ?? '' }));
  const voted = pics.filter((p) => p.likes + p.dislikes).sort((a, z) => z.score - a.score || z.dislikes - a.dislikes || a.likes - z.likes);
  const sum = (k: 'likes' | 'dislikes') => voted.reduce((n, p) => n + p[k], 0);
  const head = `${sum('likes')} likes and ${sum('dislikes')} dislikes, on ${voted.length} of ${pics.length} pictures`;
  console.log(head);
  const worst = voted.filter((p) => p.dislikes);
  if (worst.length) console.log(`\n${'picture'.padEnd(12)} likes  dislikes  replacement   scene`);
  for (const p of worst.slice(0, 40)) console.log(`${p.id.padEnd(12)} ${String(p.likes).padStart(5)}  ${String(p.dislikes).padStart(8)}  ${p.next.padEnd(12)}  ${p.scene.slice(0, 100)}`);

  const html = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'votes.json'), JSON.stringify({ when: new Date().toISOString(), pics: voted }, null, 1));
  fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Doom Scroll: votes</title>
<style>:root{color-scheme:light dark}body{font:14px/1.4 system-ui;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:20px 16px}img{width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:10px}b{font-size:16px}p{margin:4px 0}</style>
<h1>Votes, worst first</h1><p>${head}. ${new Date().toLocaleString('en-GB')}</p><main>
${voted.map((p) => `<div><img loading="lazy" alt="" src="../../assets/posts/${app.get(p.id)}"><p><b>${p.id}</b></p><p>${p.dislikes} dislikes, ${p.likes} likes</p><p>${html(p.scene)}</p></div>`).join('\n')}
</main></html>`);
  console.log(`\nWith the pictures: ${path.relative(ROOT, path.join(OUT, 'index.html'))}`);
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
