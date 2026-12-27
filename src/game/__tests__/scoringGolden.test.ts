/**
 * Golden scoring snapshot: the exact Seen / Like value of every post (and the steps that built it) across
 * deterministic nights that touch every filter, seal, edition, streaks, Seen hands (combos are off) and every boss.
 *
 * Its job is to guard refactors of the scoring pipeline (e.g. "scoring in named stages"): the snapshot must
 * not change. If a change is MEANT to move numbers (balance tweak, new rule), review the diff and run
 * `npx jest scoringGolden -u` to accept it.
 */
import { startingDeck, FILTER_IDS, SEAL_IDS } from '../deck';
import { ctxFromSave, finishNight, isInteractive, likeCurrent, mustStay, nextPost, startNight } from '../engine';
import { newSave } from '../economy';
import { BOSSES } from '../bosses';
import { bossFor } from '../run';
import { BossId, DeckCard, NightState, Post, SaveData } from '../types';

const RARITIES: DeckCard['rarity'][] = ['common', 'rare', 'trending', 'viral'];

/** Every non-ad card gets a rarity; filters and seals are spread so each one shows up. */
function decorated(seed: number): DeckCard[] {
  let g = 0;
  return startingDeck(seed).map((c) => {
    if (c.type === 'ads') return c;
    const k = g++;
    return {
      ...c,
      rarity: RARITIES[k % RARITIES.length],
      ...(k % 3 === 0 ? { filter: FILTER_IDS[(k / 3) % FILTER_IDS.length] } : {}),
      ...(k % 5 === 1 ? { seal: SEAL_IDS[k % SEAL_IDS.length] } : {}),
    };
  });
}

function saveFor(seed: number, day: number): SaveData {
  const s = newSave(seed);
  return { ...s, firstNightDone: true, day, deck: decorated(seed) };
}

/** a seed whose `day` (3 or 6) has this boss */
function bossSave(id: BossId): SaveData {
  for (let seed = 1; seed < 500; seed++)
    for (const day of [3, 6]) if (bossFor(newSave(seed), day) === id) return saveFor(seed, day);
  throw new Error(`no seed for ${id}`);
}

const fmtSteps = (steps: Post['viewSteps']) => steps.map((s) => `${s.source} ${s.delta >= 0 ? '+' : ''}${s.delta}${s.mult ? ` (×${s.mult})` : ''}`).join(' | ');

/** Plays up to 40 posts, liking 2 of every 3 if it can; returns one line per post plus the totals. */
function play(save: SaveData): string[] {
  const ctx = ctxFromSave(save);
  let n: NightState = { ...startNight(save), target: 1e6 };
  const lines: string[] = [];
  const log = (night: NightState) => {
    const p = night.posts[night.index];
    const tag = `${p.type}/${p.rarity}${p.filter ? `/${p.filter}` : ''}${p.seal ? ` #${p.seal}` : ''}${p.streak ? ` streak${p.streak}` : ''}`;
    lines.push(`${night.index} ${tag} · Seen ${p.viewReward} Like ${p.likeReward}${p.liked ? ' ♥' : ''} · earned ${night.earned}`);
    if (p.viewSteps.length) lines.push(`   seen: ${fmtSteps(p.viewSteps)}`);
    if (p.liked && p.likeSteps.length) lines.push(`   like: ${fmtSteps(p.likeSteps)}`);
  };
  for (let step = 0; step < 40 && !n.ended; step++) {
    const cur = n.posts[n.index];
    if (step % 3 && isInteractive(cur) && !cur.liked && n.handsLeft > 0) n = likeCurrent(n, ctx);
    log(n);
    // (no skips left: it has to like it)
    if (mustStay(n)) n = likeCurrent(n, ctx);
    if (!n.ended) n = nextPost(ctx, n);
  }
  const r = finishNight(ctx, { ...n, ended: n.ended ?? 'asleep' });
  for (const h of r.hands ?? []) {
    lines.push(`HAND ${h.id} ${h.types.map((t, i) => `${t}×${h.runSizes[i]}`).join('+')} · ${h.points} × ${h.mult} = ${h.total} (+${h.extra})${h.clout ? ` · clout ${h.clout}` : ''} · at ${h.at}`);
    h.cards.forEach((steps, k) => lines.push(`   card ${k + 1}${h.liked[k] ? '♥' : ''}: ${steps.map((st) => `${st.by.kind === 'layer' ? st.by.part.id : st.by.kind === 'friend' ? st.by.hit.id : st.by.kind} ${st.to} ${st.op === 'x' ? '×' : '+'}${st.value}`).join(' | ')}`));
  }
  lines.push(`END ${n.ended ?? 'cut'} · earned ${n.earned} · sleep ${Math.round(n.sleepiness)} · passed ${r.passed} · filterClout ${r.filterClout ?? 0} · sealBank ${JSON.stringify(r.sealBank ?? null)}`);
  return lines;
}

describe('scoring golden snapshot', () => {
  it('is deterministic', () => {
    const s = saveFor(3, 2);
    expect(play(s)).toEqual(play(s));
  });

  for (const seed of [1, 2, 3])
    it(`seed ${seed}`, () => {
      expect(play(saveFor(seed, 2)).join('\n')).toMatchSnapshot();
    });

  for (const { id } of BOSSES)
    it(`boss ${id}`, () => {
      expect(play(bossSave(id)).join('\n')).toMatchSnapshot();
    });
});
