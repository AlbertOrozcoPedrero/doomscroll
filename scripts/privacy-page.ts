/**
 * The privacy policy as a web page: store/privacy-policy.md → dist/privacy/index.html (publishes nothing).
 *
 *   npx tsx scripts/privacy-page.ts
 *
 * To publish it (after every change of the policy), always with EXPO_NO_DOTENV, or everything in .env goes up with it:
 *
 *   EXPO_NO_DOTENV=1 npx eas-cli deploy --prod --export-dir dist/privacy
 */
import fs from 'fs';

const OUT = 'dist/privacy';
const inline = (t: string) =>
  t
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/^_(.+)_$/, '<em>$1</em>')
    .replace(/[\w.]+@[\w.]+\.\w+/g, '<a href="mailto:$&">$&</a>');
const md = fs.readFileSync('store/privacy-policy.md', 'utf8');
const body = md.trim().split(/\n\s*\n|(?<=^#.*)\n/m).map((b) => {
  const h = /^(#+) (.*)$/.exec(b);
  return h ? `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>` : `<p>${inline(b)}</p>`;
}).join('\n');
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Privacy Policy: Doom Scroll</title>
<style>
:root { color-scheme: light dark; }
body { max-width: 640px; margin: 0 auto; padding: 32px 20px 64px; font: 17px/1.6 system-ui, sans-serif; overflow-wrap: break-word; }
h1 { font-size: 28px; line-height: 1.25; }
h2 { font-size: 20px; margin-top: 32px; }
</style>
</head>
<body>
${body}
</body>
</html>
`;
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(`${OUT}/index.html`, html);
console.log(`${OUT}/index.html`);
