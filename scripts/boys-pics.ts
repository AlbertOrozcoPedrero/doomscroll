/**
 * Puts the boys' feed pictures in the game: copies the finished ones (reports/incoming/more/<boy>-<n>.jpg) that aren't in it
 * yet to assets/posts/boys/, and writes their captions (src/game/boyCaptions.ts) from scripts/boys-feed.md.
 *
 *   npx tsx scripts/boys-pics.ts, then npx tsx scripts/shrink-art.ts (makes them small and rebuilds the registry)
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..');
const FROM = path.join(ROOT, 'reports/incoming/more');
const TO = path.join(ROOT, 'assets/posts/boys');

const feed = fs.readFileSync(path.join(ROOT, 'scripts/boys-feed.md'), 'utf8');
const lines: string[] = [];
let added = 0;
fs.mkdirSync(TO, { recursive: true });
for (const [, name, body] of feed.matchAll(/^### (\w+).*\n((?:\d+\. .*\n?)+)/gm)) {
  const boy = name.toLowerCase();
  const caps = [...body.matchAll(/^(\d+)\. .+? \| (.+)$/gm)].map(([, n, cap], i) => {
    if (Number(n) !== i + 1) throw new Error(`${boy}: line ${i + 1} is numbered ${n}`);
    const jpg = path.join(FROM, `${boy}-${n}.jpg`);
    if (fs.existsSync(jpg) && !fs.existsSync(path.join(TO, `${boy}-${n}.webp`))) {
      fs.copyFileSync(jpg, path.join(TO, `${boy}-${n}.jpg`));
      added += 1;
    }
    return `    '${cap.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'")}',`;
  });
  lines.push(`  ${boy}: [\n${caps.join('\n')}\n  ],`);
}
fs.writeFileSync(
  path.join(ROOT, 'src/game/boyCaptions.ts'),
  `// Made by scripts/boys-pics.ts from scripts/boys-feed.md (the scenes are there). Don't edit by hand.

/** What each boy says on his posts: one caption per picture, in picture order (index i = <boy>-<i+1>), also for the ones not drawn yet */
export const BOY_CAPTIONS: Record<string, string[]> = {
${lines.join('\n')}
};
`,
);
console.log(`${added} new pictures · captions for ${lines.length} boys`);
