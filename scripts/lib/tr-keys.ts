/** Every text the code asks a translation for: the keys of tr('…') and tr`…` (src/i18n), and where each is */
import fs from 'fs';
import path from 'path';
import ts from 'typescript';

export function trKeys(root: string): Map<string, string> {
  const out = new Map<string, string>();
  const file = (p: string) => {
    const sf = ts.createSourceFile(p, fs.readFileSync(p, 'utf8'), ts.ScriptTarget.Latest, true, p.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const add = (key: string, n: ts.Node) => out.has(key) || out.set(key, `${path.relative(root, p)}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`);
    const visit = (n: ts.Node): void => {
      if (ts.isCallExpression(n) && n.expression.getText() === 'tr' && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0])) add(n.arguments[0].text, n);
      if (ts.isTaggedTemplateExpression(n) && n.tag.getText() === 'tr') {
        const t = n.template;
        add(ts.isTemplateExpression(t) ? t.templateSpans.reduce((s, x, i) => `${s}{${i}}${x.literal.text}`, t.head.text) : t.text, n);
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  };
  const walk = (p: string) => {
    if (fs.statSync(p).isDirectory()) for (const f of fs.readdirSync(p)) f !== '__tests__' && walk(path.join(p, f));
    else if (/\.tsx?$/.test(p)) file(p);
  };
  walk(path.join(root, 'src'));
  walk(path.join(root, 'App.tsx'));
  return out;
}
