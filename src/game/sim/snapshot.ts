/**
 * Snapshots for the lab's run history: the balance (flat, for "what changed" diffs) and a catalog of
 * every card / boss with its effect in plain text (for the dashboard's info buttons, and text diffs).
 */
import { Difficulty, getBalance } from '../balance';
import { TYPE_MAP, TYPES } from '../content';
import { newSave, UPGRADES } from '../economy';
import { FRIENDS, friendText } from '../friends';
import { allItemKeys, itemInfo } from '../items';
import { BOSSES } from '../bosses';
import { describeChoice, GOING_VIRAL } from '../shop';
import { TypeId } from '../types';

const ICON_WORD: Record<string, string> = { flag: 'reports', heart: 'likes', share: 'shares', bookmark: 'saves', report: 'reports', battery: 'battery', zzz: 'sleepiness', brain: '🧠' };

/** RichText tokens → plain words: "[type:pets] [see] +2" → "Pets Seen +2" */
export function plain(text: string): string {
  return text
    .replace(/\[([^\]]+)\]/g, (_m, inner: string) => {
      const [k, v] = inner.split(':');
      if (k === 'type') return TYPE_MAP[v as TypeId]?.label ?? v;
      if (k === 'tag') return `#${v}`;
      if (k === 'mult') return `×${v}`;
      if (k === 'see') return 'Seen';
      if (k === 'like') return 'Like';
      if (k === 'share') return 'Share';
      if (k === 'both') return 'Seen/Like';
      if (k === 'all') return 'any category';
      if (k === 'icon') return ICON_WORD[v] ?? v;
      if (k === 'post' || k === 'rarity' || k === 'kind' || k === 'app') return v;
      if (/^[+−-]\d/.test(k)) return k;
      return inner;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

export interface CatalogEntry {
  /** kind:key, the same key the lab's picks use */
  id: string;
  kind: string;
  name: string;
  icon: string;
  rarity?: string;
  text: string;
}

export function catalog(): CatalogEntry[] {
  const s = newSave(1);
  const out: CatalogEntry[] = [];
  const entry = (kind: string, key: string, extra: Partial<CatalogEntry> = {}) => {
    const c = describeChoice(kind as never, key, s);
    out.push({ id: `${kind}:${key}`, kind, name: c.title.replace(/\s*·\s*Lvl.*$/, ''), icon: c.icon, rarity: c.rarity, text: plain(c.description), ...extra });
  };
  for (const f of FRIENDS) if (!f.starter) entry('friends', f.id, { text: plain(friendText(f, 1)) + (f.types.length ? ` · shares: ${f.types.map((t) => TYPE_MAP[t].label).join(', ')}` : '') });
  for (const k of allItemKeys()) entry('items', k, { text: plain(itemInfo(k).description) });
  const good = TYPES.filter((t) => t.positive).map((t) => t.id);
  for (const t of good) entry('category', t);
  entry('category', GOING_VIRAL);
  for (const t of good) entry('feed', `${t}:1`);
  for (const u of UPGRADES) {
    const b = getBalance('normal');
    out.push({ id: `phone:${u.id}`, kind: 'phone', name: u.name, icon: u.emoji, text: plain(`Level 1: ${u.describe(1, b)} · Level 2: ${u.describe(2, b)}`) });
  }
  for (const b of BOSSES) out.push({ id: `boss:${b.id}`, kind: 'boss', name: b.name, icon: b.icon, rarity: b.tier === 'major' ? 'Sunday' : 'Saturday', text: plain(b.description) });
  return out;
}

/** Every number / text / flag of each difficulty's balance, flat: "normal.bosses.overexposedPerLike" → 0.05 */
export function balanceSnapshot(): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  const walk = (v: unknown, path: string) => {
    if (v === null || v === undefined) return;
    if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') out[path] = v;
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k);
  };
  for (const d of ['easy', 'normal', 'hard'] as Difficulty[]) walk(getBalance(d), d);
  return out;
}

export interface Change {
  kind: 'balance' | 'text';
  what: string;
  from: string;
  to: string;
}

/** What changed between two snapshots: balance values, and card / boss texts. */
export function diffSnapshots(a: { balance: Record<string, unknown>; catalog: CatalogEntry[] }, b: { balance: Record<string, unknown>; catalog: CatalogEntry[] }): Change[] {
  const out: Change[] = [];
  const keys = new Set([...Object.keys(a.balance), ...Object.keys(b.balance)]);
  // a value changed in every difficulty is listed once (as "all.x")
  const byTail = new Map<string, { d: string; from: unknown; to: unknown }[]>();
  for (const k of keys) {
    if (JSON.stringify(a.balance[k]) === JSON.stringify(b.balance[k])) continue;
    const [d, ...rest] = k.split('.');
    const tail = rest.join('.');
    byTail.set(tail, [...(byTail.get(tail) ?? []), { d, from: a.balance[k], to: b.balance[k] }]);
  }
  for (const [tail, xs] of byTail) {
    const same = xs.length === 3 && xs.every((x) => JSON.stringify(x.from) === JSON.stringify(xs[0].from) && JSON.stringify(x.to) === JSON.stringify(xs[0].to));
    for (const x of same ? [{ ...xs[0], d: 'all' }] : xs) out.push({ kind: 'balance', what: `${x.d === 'all' ? '' : x.d + ' · '}${tail}`, from: x.from === undefined ? '—' : String(x.from), to: x.to === undefined ? '—' : String(x.to) });
  }
  const ca = new Map(a.catalog.map((c) => [c.id, c]));
  for (const c of b.catalog) {
    const o = ca.get(c.id);
    if (!o) out.push({ kind: 'text', what: `${c.name} (new)`, from: '—', to: c.text });
    else if (o.text !== c.text || o.name !== c.name) out.push({ kind: 'text', what: c.name, from: o.text, to: c.text });
  }
  for (const o of a.catalog) if (!b.catalog.some((c) => c.id === o.id)) out.push({ kind: 'text', what: `${o.name} (removed)`, from: o.text, to: '—' });
  return out;
}
