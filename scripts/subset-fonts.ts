/**
 * The game's font (M PLUS Rounded 1c, from @expo-google-fonts), cut down to the characters the game can show: whole it has
 * thousands of kanji, 3.6 MB a weight, and the game waits for it to open.
 *
 *   npx tsx scripts/subset-fonts.ts     writes assets/fonts/*.ttf and chars.txt (what's in them)
 *
 * Run it again when a new text brings a character it hasn't got (src/__tests__/fonts.test.ts says so).
 */
import fs from 'fs';
import path from 'path';
// @ts-expect-error (it has no types)
import subsetFont from 'subset-font';
import { charsInGame } from './lib/font-chars';

const ROOT = path.join(__dirname, '..');
const FROM = path.join(ROOT, 'node_modules/@expo-google-fonts/m-plus-rounded-1c');
const TO = path.join(ROOT, 'assets/fonts');

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i));
/** always in, whatever the texts say now: Latin with accents, punctuation, currency, arrows, maths, symbols, all the kana, full-width signs */
const ALWAYS = [...range(0x20, 0x7e), ...range(0xa0, 0x17f), ...range(0x2010, 0x205f), ...range(0x20a0, 0x20bf), ...range(0x2190, 0x22ff), ...range(0x2460, 0x2473), ...range(0x2500, 0x27bf), ...range(0x3000, 0x30ff), ...range(0xff01, 0xff5e)];

async function main() {
  const chars = [...new Set([...ALWAYS, ...charsInGame(ROOT)])].sort((a, b) => a.codePointAt(0)! - b.codePointAt(0)!);
  fs.mkdirSync(TO, { recursive: true });
  for (const w of ['800ExtraBold', '900Black']) {
    const file = `MPLUSRounded1c_${w}.ttf`;
    const whole = fs.readFileSync(path.join(FROM, w, file));
    const cut = await subsetFont(whole, chars.join(''), { targetFormat: 'truetype' });
    fs.writeFileSync(path.join(TO, file), cut);
    console.log(`${file}: ${(whole.length / 1024).toFixed(0)} KB → ${(cut.length / 1024).toFixed(0)} KB`);
  }
  // the Instant filter's handwriting (Caveat, whole in originals/fonts): it has Latin only, what it lacks shows in the phone's own font
  const hand = 'Caveat_700Bold.ttf';
  const whole = fs.readFileSync(path.join(ROOT, 'originals/fonts', hand));
  const cut = await subsetFont(whole, chars.filter((c) => c.codePointAt(0)! < 0x2100).join(''), { targetFormat: 'truetype' });
  fs.writeFileSync(path.join(TO, hand), cut);
  console.log(`${hand}: ${(whole.length / 1024).toFixed(0)} KB → ${(cut.length / 1024).toFixed(0)} KB`);
  fs.writeFileSync(path.join(TO, 'chars.txt'), chars.join(''));
}
void main();
