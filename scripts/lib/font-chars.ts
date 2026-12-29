/** Every character in the game's code (its texts are all in there), emoji left out: the font hasn't got them, the phone draws them */
import fs from 'fs';
import path from 'path';

export function charsInGame(root: string): string[] {
  const out = new Set<string>();
  const read = (p: string) => {
    if (fs.statSync(p).isDirectory()) for (const f of fs.readdirSync(p)) f !== '__tests__' && read(path.join(p, f));
    else if (/\.tsx?$/.test(p)) for (const c of fs.readFileSync(p, 'utf8')) if (c >= ' ' && !/\p{Extended_Pictographic}|\p{Emoji_Modifier}|[\u200d\ufe0f\u20e3]/u.test(c)) out.add(c);
  };
  read(path.join(root, 'src'));
  read(path.join(root, 'App.tsx'));
  return [...out];
}
