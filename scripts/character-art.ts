/**
 * The characters' small art for the screens, from the originals in reports/ (scripts/boys-prompt.md):
 *   assets/characters/portrait/<id>.webp   the selection portrait (New run, Gallery covers)
 *   assets/characters/tile/<id>.webp       the same picture cropped to the face, for the roster (New run)
 *   assets/characters/face/<id>.webp       a boy's face, for his posts and small lists: from his portrait, or his sheet
 *                                          until he has one (the girls' faces come from their cut-outs: GirlFace.tsx)
 * then writes src/components/characterArt.generated.ts: those, and every chibi the screens use. An original that isn't on
 * this computer leaves the file that's already in the game as it is.
 *
 *   npx tsx scripts/character-art.ts
 */
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import sharp from 'sharp';
import { CHARACTERS, PLAYABLE } from '../src/game/characters';

const root = path.join(__dirname, '..');
const at = (...p: string[]) => path.join(root, ...p);
/** Where a boy's face is on his sheet (left, top, size), for the ones with no portrait yet */
const SHEET_FACE: Record<string, [number, number, number]> = {
  lars: [40, 1015, 290], mateo: [20, 975, 270], jude: [15, 975, 270], pranav: [70, 970, 270],
  eliot: [640, 10, 310], trent: [680, 10, 290], milo: [715, 10, 290], rex: [1000, 0, 300],
};
/** The middle of the face on the portrait (x, y, both in portrait widths): the roster tile is cut round it */
const FACE_AT: Record<string, [number, number]> = {
  freya: [0.49, 0.5], finn: [0.5, 0.55], kenji: [0.52, 0.43], ren: [0.5, 0.54], niko: [0.52, 0.48], haru: [0.51, 0.59], yusuf: [0.52, 0.5],
  percy: [0.52, 0.5], silas: [0.51, 0.48], ming: [0.51, 0.5], bruno: [0.53, 0.48], louis: [0.49, 0.49], ato: [0.51, 0.49],
  rin: [0.51, 0.51], kaede: [0.45, 0.53], nia: [0.47, 0.55], hana: [0.47, 0.5], sol: [0.5, 0.52], yara: [0.47, 0.56], pip: [0.5, 0.5], mei: [0.53, 0.52],
  bianca: [0.5, 0.54], lulu: [0.5, 0.52], ama: [0.51, 0.51], lena: [0.5, 0.53], lars: [0.5, 0.47], marisol: [0.51, 0.52], mateo: [0.49, 0.44], juno: [0.51, 0.49],
  priya: [0.5, 0.49], pranav: [0.54, 0.47],
};
const FACE_DEFAULT: [number, number] = [0.51, 0.5];
/** the tile's width, in portrait widths, and its shape (NewRunScreen's cells) */
const TILE_W = 0.56;
const TILE_SHAPE = 1.2;
/** the chibi moods the screens use */
const MOODS = ['hello', 'win', 'jackpot', 'bust'] as const;
/** and the rest, for the menu's stickers only (a tap shows a random one) */
const STICKER_MOODS = ['excited', 'tease', 'thanks', 'flirty', 'goodnight'] as const;

async function main() {
  mkdirSync(at('assets/characters/portrait'), { recursive: true });
  mkdirSync(at('assets/characters/face'), { recursive: true });
  mkdirSync(at('assets/characters/tile'), { recursive: true });
  await Promise.all(CHARACTERS.map(async (c) => {
    const portrait = at(`reports/incoming/more/${c.id}-portrait.jpg`);
    const sheet = at(`reports/post-art-sheets/${c.id}-sheet.jpg`);
    if (existsSync(portrait)) await sharp(portrait).resize(720).webp({ quality: 82 }).toFile(at(`assets/characters/portrait/${c.id}.webp`));
    if (existsSync(portrait)) {
      const { width: W, height: H } = await sharp(portrait).metadata() as { width: number; height: number };
      const [x, y] = FACE_AT[c.id] ?? FACE_DEFAULT;
      const w = Math.round(W * TILE_W);
      const h = Math.round(w * TILE_SHAPE);
      const left = Math.max(0, Math.min(W - w, Math.round(x * W - w / 2)));
      const top = Math.max(0, Math.min(H - h, Math.round(y * W - h / 2)));
      await sharp(portrait).extract({ left, top, width: w, height: h }).resize(200, 240).webp({ quality: 84 }).toFile(at(`assets/characters/tile/${c.id}.webp`));
    }
    if (c.who !== 'boy') return;
    const face = at(`assets/characters/face/${c.id}.webp`);
    if (existsSync(portrait)) await sharp(portrait).extract({ left: 150, top: 130, width: 730, height: 730 }).resize(192, 192).webp({ quality: 84 }).toFile(face);
    else if (existsSync(sheet) && SHEET_FACE[c.id]) await sharp(sheet).extract({ left: SHEET_FACE[c.id][0], top: SHEET_FACE[c.id][1], width: SHEET_FACE[c.id][2], height: SHEET_FACE[c.id][2] }).resize(192, 192).webp({ quality: 84 }).toFile(face);
  }));
  const req = (rel: string) => `require('../../${rel}')`;
  const list = (dir: string) => CHARACTERS.filter((c) => existsSync(at(`assets/characters/${dir}/${c.id}.webp`))).map((c) => `  ${c.id}: ${req(`assets/characters/${dir}/${c.id}.webp`)},`).join('\n');
  const chibis = CHARACTERS.map((c) => {
    const dir = `assets/${c.who}s/chibi/${c.id}`;
    const have = [...MOODS, ...(PLAYABLE.includes(c) ? STICKER_MOODS : [])].filter((m) => existsSync(at(dir, `${m}.webp`)));
    return have.length ? `  ${c.id}: { ${have.map((m) => `${m}: ${req(`${dir}/${m}.webp`)}`).join(', ')} },` : '';
  }).filter(Boolean).join('\n');
  writeFileSync(at('src/components/characterArt.generated.ts'), `// Made by scripts/character-art.ts. Don't edit by hand.
export type ChibiMood = ${[...MOODS, ...STICKER_MOODS].map((m) => `'${m}'`).join(' | ')};

/** Selection portraits (one missing: not made yet) */
export const PORTRAITS: Record<string, number> = {
${list('portrait')}
};

/** The portraits cropped to the face, for the roster */
export const TILES: Record<string, number> = {
${list('tile')}
};

/** The boys' faces */
export const FACES: Record<string, number> = {
${list('face')}
};

export const CHIBI: Record<string, Partial<Record<ChibiMood, number>>> = {
${chibis}
};
`);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
