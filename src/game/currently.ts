/**
 * What a friend or an object is worth right now: "(currently +6)", for the ones whose amount depends on your run. In the
 * shop (before you buy it too), in your bar and in a pack. The Collection isn't about a run: it shows the plain texts.
 */
import { ctxFromSave } from './engine';
import { buzzText, FriendDef, friendText, handEffect, HandFacts, LAYERED, NO_FACTS, friendOf } from './friends';
import { HAND_IDS, HAND_NAMES } from './hands';
import { runBalance } from './runBalance';
import { OBJECT_MAP, ObjectDef, objectLabel } from './objects';
import { friendsWorth, mostMade } from './objectUse';
import { SaveData } from './types';
import { tr } from '../i18n';

/** Your run in the morning, as the next night will start: nothing seen or made yet tonight */
export function morningFacts(save: SaveData): HandFacts {
  const ctx = ctxFromSave(save);
  // (the posts @forever.folder keeps in your saves take up theirs from the start)
  const kept = Math.min(save.kept?.length ?? 0, ctx.b.start.saves);
  return { ...NO_FACTS, ...ctx.run, skips: ctx.b.sleep.skips, insaves: kept, savesleft: ctx.b.start.saves - kept };
}

/** counted from zero every night: nothing to say in the morning */
const TONIGHT: string[] = ['bad', 'skipped'];

/** What it gives with the run as it is ("+6", "×1.21", "4 of 10"); null: it doesn't depend on it. `night`: tonight has started */
export function friendNow(f: FriendDef, facts: HandFacts, night: boolean): string | null {
  const t = f.target;
  if (t.kind === 'rule') return null;
  if (t.kind === 'hand') return t.id === 'layered' ? tr`${facts.layered} of ${LAYERED}` : null;
  // (the growing ones say what they're at in their own text; what's counted from zero every night, only then)
  if (t.kind !== 'night' || t.id === 'grown' || (!night && (TONIGHT.includes(t.id) || (t.id === 'insaves' && !facts.insaves)))) return null;
  const times = !!f.x || 'xStep' in f;
  const at = (kind: string) => handEffect(f, kind, 0, facts)?.value ?? (times ? 1 : 0);
  const says = (v: number) => (times ? `×${v}` : `+${v}`);
  // (the kind with the most levels)
  const top = [...HAND_IDS].reverse().sort((a, z) => (facts.level[z] ?? 0) - (facts.level[a] ?? 0))[0];
  if (t.id === 'level' && facts.level[top]) return tr`${says(at(top))} for ${HAND_NAMES[top]}`;
  if (t.id !== 'made') return says(at(HAND_IDS[HAND_IDS.length - 1]));
  // (a different amount for each kind of hand: the best one)
  const best = mostMade({ made: facts.made });
  return best ? tr`${says(at(best))} for ${HAND_NAMES[best]}` : says(at(HAND_IDS[HAND_IDS.length - 1]));
}

/** What a friend does, with what it's worth now. `offer`: you don't follow it yet (one that counts your friends counts itself, as it will once you do) */
export function friendTextNow(f: FriendDef, facts: HandFacts, { night = false, offer = false, last }: { night?: boolean; offer?: boolean; /** the last object you used */ last?: string } = {}): string {
  const seen = offer ? { ...facts, friends: facts.friends + 1, uncommon: facts.uncommon + (f.rarity === 'uncommon' ? 1 : 0) } : facts;
  const now = f.target.kind === 'rule' && String(f.target.id) === 'encore' ? lastUsed(last) : friendNow(f, seen, night);
  return `${friendText(f, seen.grown)}${now ? tr` (currently ${now})` : ''}`;
}

/** A friend's tooltip: what it does, and what its Hyped, Trending or Viral gives (none: just the text) */
export const friendLines = (f: FriendDef, text: string): { text: string }[] => [{ text }, ...(f.buzz ? [{ text: buzzText(f.buzz) }] : [])];

const lastUsed = (id?: string) => (id && OBJECT_MAP[id] ? objectLabel(OBJECT_MAP[id]) : tr('none'));

/** What an object would give with the run as it is; null: it doesn't depend on it */
export function objectNow(o: ObjectDef, save: SaveData): string | null {
  const g = o.gives;
  const b = runBalance(save);
  if (g.kind === 'level' && g.id === 'most') {
    const id = mostMade(save);
    return id ? HAND_NAMES[id] : tr('none');
  }
  if (g.kind !== 'run') return null;
  if (g.id === 'sell') return `+${save.friends.some(friendOf) ? Math.min(b.objects.sellMax, friendsWorth(save)) : 0}`;
  if (g.id === 'clout') return `+${Math.max(0, Math.min(b.objects.doubleMax, save.clout))}`;
  if (g.id === 'last') return lastUsed(save.lastObject);
  return null;
}

/** Its text with that in it: "(12 at most, currently +7)", or at the end */
export function withObjectNow(o: ObjectDef, save: SaveData, text: string): string {
  const now = objectNow(o, save);
  if (!now) return text;
  const end = text.indexOf(')');
  return end < 0 ? text + tr` (currently ${now})` : text.slice(0, end) + tr`, currently ${now}` + text.slice(end);
}
