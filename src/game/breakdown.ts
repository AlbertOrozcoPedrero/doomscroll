import { Combo, Step } from './types';

const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/**
 * "Tap to see why": every line has the same 3 parts —
 *   [who did it]: [what it does] ([what it changed])  — one flowing line
 * e.g.  🤣 MemeDex: Mult ×1.5 (+3)   |   ⚡ If next is [Memes]: +10 🧠
 * Combo steps are replaced by one line per combo that landed.
 */
export type BLine = { rule: { add?: number; mult?: number }; source: string; delta?: number };
export function breakdownLines(steps: Step[], hits: Combo[]): BLine[] {
  const out: BLine[] = [];
  let combosDone = false;
  for (const st of steps) {
    if (st.source === '🔗 Combo') {
      if (combosDone) continue;
      combosDone = true;
      if (!hits.length) {
        out.push({ rule: st.mult !== undefined ? { mult: st.mult } : { add: st.delta }, source: '[icon:link] Combo', delta: st.delta });
        continue;
      }
      // per-combo lines; flat adds are exact, multipliers share the combined change on the last one
      const multStep = steps.find((x) => x.source === '🔗 Combo' && x.mult !== undefined);
      const addStep = steps.find((x) => x.source === '🔗 Combo' && x.mult === undefined);
      // only the combos that touched this value (flat adds only affect Seen)
      const relevant = hits.filter((c) => (c.add ? !!addStep : !!multStep));
      const mults = relevant.filter((c) => !c.add);
      relevant.forEach((c) => {
        const isLastMult = !c.add && c === mults[mults.length - 1];
        out.push({
          rule: c.add ? { add: c.add } : { mult: c.mult },
          source: c.untilHit ? `[icon:bolt] Next [${c.match.kind}:${c.match.id}] post` : `[icon:bolt] If next is [${c.match.kind}:${c.match.id}]`,
          delta: c.add ? c.add : isLastMult ? multStep?.delta : undefined,
        });
      });
      continue;
    }
    out.push({ rule: st.mult !== undefined ? { mult: st.mult } : { add: st.delta }, source: st.source, delta: st.delta });
  }
  return out;
}

export function lineText(l: BLine): string {
  const delta = l.delta !== undefined ? ` (${fmt(l.delta)})` : '';
  if (l.rule.mult !== undefined) return `${l.source}: [mult:${l.rule.mult}]${delta}`;
  const add = l.rule.add ?? 0;
  return `${l.source}: [${add >= 0 ? '+' : '-'}${Math.abs(add)}]`;
}

