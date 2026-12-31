/**
 * Snapshots for the lab's run history: the balance (flat, for "what changed" diffs) and a catalog of
 * every card / boss with its effect in plain text (for the dashboard's info buttons, and text diffs).
 */
import { getBalance } from '../balance';
import { TYPE_MAP, TYPES } from '../content';
import { newSave, UPGRADES } from '../economy';
import { BOSSES } from '../bosses';
import { describeChoice, GOING_VIRAL } from '../shop';
import { FILTERS } from '../deck';
import { FilterId, TypeId } from '../types';

const LAYER_WORD: Record<string, string> = { rare: 'Hyped', trending: 'Trending', viral: 'Viral' };
const ICON_WORD: Record<string, string> = { heart: 'likes', zzz: 'sleepiness', brain: '🧠' };

/** RichText tokens → plain words: "[type:pets] [see] +2" → "Pets Seen +2" */
export function plain(text: string): string {
  return text
    .replace(/\[([^\]]+)\]/g, (_m, inner: string) => {
      const [k, v] = inner.split(':');
      if (k === 'type') return TYPE_MAP[v as TypeId]?.label ?? v;
      if (k === 'tag') return `#${v}`;
      if (k === 'mult') return `×${v}`;
      if (k === 'see') return 'Seen';
      if (v && (k === 'like' || k === 'skip' || k === 'save' || k === 'foresee')) return v;
      if (k === 'like') return 'Like';
      if (k === 'both') return 'Seen/Like';
      if (k === 'all') return 'any category';
      if (k === 'icon') return ICON_WORD[v] ?? v;
      if (k === 'post') return LAYER_WORD[v] ?? v;
      if (k === 'filter') return FILTERS[v as FilterId]?.name ?? v;
      if (k === 'rarity' || k === 'kind' || k === 'app') return v;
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
  const good = TYPES.filter((t) => t.positive).map((t) => t.id);
  for (const t of good) entry('category', t);
  entry('category', GOING_VIRAL);
  for (const u of UPGRADES) {
    const b = getBalance();
    out.push({ id: `phone:${u.id}`, kind: 'phone', name: u.name, icon: u.emoji, text: [1, 2].map((step) => plain(u.describe(b, step))).join(' · ') });
  }
  for (const b of BOSSES) out.push({ id: `boss:${b.id}`, kind: 'boss', name: b.name, icon: b.icon, rarity: b.tier[0].toUpperCase() + b.tier.slice(1), text: plain(b.description) });
  return out;
}

/** Every number / text / flag of the balance, flat: "bosses.overexposedPerLike" → 0.05 */
export function balanceSnapshot(): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  const walk = (v: unknown, path: string) => {
    if (v === null || v === undefined) return;
    if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') out[path] = v;
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k);
  };
  walk(getBalance(), '');
  return out;
}

/** (runs recorded before 29 Dec 2026 have three difficulties: only their Normal is compared) */
const numbersOf = (b: Record<string, unknown>) => ('normal.run.rounds' in b ? Object.fromEntries(Object.entries(b).filter(([k]) => k.startsWith('normal.')).map(([k, v]) => [k.slice(7), v])) : b);

export interface Change {
  kind: 'balance' | 'text';
  what: string;
  from: string;
  to: string;
}

/** What changed between two snapshots: balance values, and card / boss texts. */
export function diffSnapshots(a: { balance: Record<string, unknown>; catalog: CatalogEntry[] }, b: { balance: Record<string, unknown>; catalog: CatalogEntry[] }): Change[] {
  const out: Change[] = [];
  const from = numbersOf(a.balance), to = numbersOf(b.balance);
  for (const k of new Set([...Object.keys(from), ...Object.keys(to)]))
    if (JSON.stringify(from[k]) !== JSON.stringify(to[k])) out.push({ kind: 'balance', what: k, from: from[k] === undefined ? '—' : String(from[k]), to: to[k] === undefined ? '—' : String(to[k]) });
  const ca = new Map(a.catalog.map((c) => [c.id, c]));
  for (const c of b.catalog) {
    const o = ca.get(c.id);
    if (!o) out.push({ kind: 'text', what: `${c.name} (new)`, from: '—', to: c.text });
    else if (o.text !== c.text || o.name !== c.name) out.push({ kind: 'text', what: c.name, from: o.text, to: c.text });
  }
  for (const o of a.catalog) if (!b.catalog.some((c) => c.id === o.id)) out.push({ kind: 'text', what: `${o.name} (removed)`, from: o.text, to: '—' });
  return out;
}
