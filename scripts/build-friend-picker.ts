/**
 * Builds reports/friend-picker.html (the "Friend picker · Balatro jokers" artifact) from
 * scripts/friend-picker.html + reports/balatro-jokers.json + the friends in the game (src/game/friends.ts),
 * so the page's "Friends in the game" list always matches the code.
 *   npx tsx scripts/build-friend-picker.ts
 */
import fs from 'fs';
import path from 'path';
import { FRIENDS, PAIRS } from '../src/game/friends';
import { TYPE_MAP, TYPES } from '../src/game/content';
import { RARITY } from '../src/theme';
import type { TypeId } from '../src/game/types';

const root = path.join(__dirname, '..');
const jokers = JSON.parse(fs.readFileSync(path.join(root, 'reports/balatro-jokers.json'), 'utf8'));

/** Friends grouped into families: the 8 category versions of a friend are one row */
type Family = { id: string; avatar: string; title: string; rarity: string; color: string; text: string; types: { label: string; color: string }[]; count: number };
const fams = new Map<string, Family>();
const typeChip = (t: TypeId) => ({ label: TYPE_MAP[t].label, color: TYPE_MAP[t].colors[0][1] });
for (const f of FRIENDS) {
  const m = /^(?:([a-z]+)-(see|like|share)(x?))$/.exec(f.id);
  const isCat = f.role === 'catAdd';
  const isPair = f.role === 'pairAdd' || f.role === 'pairMult';
  if ((isCat || isPair) && m) {
    const id = `${isCat ? 'cat' : f.role === 'pairMult' ? 'pairx' : 'pair'}-${m[2]}`;
    const generic = isCat ? f.title.replace(/^The \S+ /, 'The [category] ') : f.title.replace(new RegExp(`^The (${PAIRS.map((p) => p.name).join('|')}) `), 'The [pair] ');
    const text = f.description.replace(/(\[type:[a-z]+\]\s*)+/, isCat ? '[category]' : '[pair]').replace(' :', ':');
    const fam = fams.get(id) ?? { id, avatar: f.avatar, title: generic, rarity: f.rarity, color: f.color, text, types: [], count: 0 };
    fam.count++;
    if (isCat) fam.types.push(typeChip(f.type as TypeId));
    else { const p = PAIRS.find((x) => x.types.includes(f.type as TypeId))!; fam.types.push({ label: `${p.name} (${p.types.map((t) => TYPE_MAP[t].label).join(' + ')})`, color: p.color }); }
    fams.set(id, fam);
  } else {
    fams.set(f.id, { id: f.id, avatar: f.avatar, title: f.title, rarity: f.rarity, color: f.color, text: f.description, types: [], count: 1 });
  }
}
const friends = [...fams.values()];
const known = new Set(friends.map((f) => f.id));
for (const c of jokers.cards) for (const id of c.covers?.friends ?? []) if (!known.has(id)) throw new Error(`${c.id}: unknown friend "${id}" in covers`);

const types = Object.fromEntries(TYPES.map((t) => [t.id, { label: t.label, color: t.colors[0][1] }]));
const rarity = Object.fromEntries(Object.entries(RARITY).map(([k, r]) => [k, { color: r.color, letter: r.letter, label: r.label }]));
const data = { ...jokers, friends, types, rarity };
const tpl = fs.readFileSync(path.join(root, 'scripts/friend-picker.html'), 'utf8');
const out = tpl.replace('/*__DATA__*/null', () => JSON.stringify(data).replace(/</g, '\\u003c'));
fs.writeFileSync(path.join(root, 'reports/friend-picker.html'), out);
console.log(`reports/friend-picker.html · ${jokers.cards.length} jokers · ${friends.length} friend families · ${jokers.cards.filter((c: { covers?: unknown }) => c.covers).length} overlaps`);
