/**
 * Golden scoring snapshot: the exact Seen / Like value of every post (and the steps that built it) across
 * deterministic nights that touch every filter, seal, edition, streaks, Seen hands (combos are off), a spread of friends and every boss.
 *
 * Its job is to guard refactors of the scoring pipeline (e.g. "scoring in named stages"): the snapshot must
 * not change. If a change is MEANT to move numbers (balance tweak, new rule), review the diff and run
 * `npx jest scoringGolden -u` to accept it.
 */
import { startingDeck, FILTER_IDS, SEAL_IDS } from '../deck';
import { ctxFromSave, finishNight, isInteractive, likeCurrent, nextPost, startNight } from '../engine';
import { newSave } from '../economy';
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

const FRIEND_SETS: Record<string, string[]> = {
  starters: [],
  A: ['pets-see', 'food-like', 'plug', 'cloutchaser', 'hypebeast'],
  B: ['gambler', 'mathnerd', 'stan', 'coach', 'littlebro'],
  C: ['doomer', 'tarot', 'algorithm', 'witch', 'wrestler'],
};

function saveFor(seed: number, day: number, friends: string[]): SaveData {
  const s = newSave(seed);
  return { ...s, firstNightDone: true, day, deck: decorated(seed), friends: [...s.friends, ...friends] };
}

/** a seed whose `day` (6 or 7) has this boss */
function bossSave(id: BossId): SaveData {
  for (let seed = 1; seed < 500; seed++)
    for (const day of [6, 7]) if (bossFor(newSave(seed), day) === id) return saveFor(seed, day, FRIEND_SETS.A);
  throw new Error(`no seed for ${id}`);
}

const fmtSteps = (steps: Post['viewSteps']) => steps.map((s) => `${s.source} ${s.delta >= 0 ? '+' : ''}${s.delta}${s.mult ? ` (×${s.mult})` : ''}`).join(' | ');

/** Plays up to 30 posts, liking every other interactive one; returns one line per post plus the totals. */
function play(save: SaveData): string[] {
  const ctx = ctxFromSave(save);
  let n: NightState = startNight(save);
  const lines: string[] = [];
  const log = (night: NightState) => {
    const p = night.posts[night.index];
    const tag = `${p.type}/${p.rarity}${p.filter ? `/${p.filter}` : ''}${p.seal ? ` #${p.seal}` : ''}${p.streak ? ` streak${p.streak}` : ''}`;
    lines.push(`${night.index} ${tag} · Seen ${p.viewReward} Like ${p.likeReward}${p.liked ? ' ♥' : ''} · earned ${night.earned}`);
    if (p.viewSteps.length) lines.push(`   seen: ${fmtSteps(p.viewSteps)}`);
    if (p.liked && p.likeSteps.length) lines.push(`   like: ${fmtSteps(p.likeSteps)}`);
  };
  for (let step = 0; step < 30 && !n.ended; step++) {
    const cur = n.posts[n.index];
    if (step % 2 === 0 && isInteractive(cur) && !cur.liked && n.likesLeft > 0) n = likeCurrent(n, ctx);
    log(n);
    n = nextPost(ctx, n);
  }
  const r = finishNight(ctx, { ...n, ended: n.ended ?? 'asleep' });
  for (const h of r.hands ?? []) lines.push(`HAND ${h.id} ${h.types.join('+')} · ${h.postPoints.map((x, i) => `${x}${h.liked[i] ? '♥' : ''}`).join(',')} · (${h.base}+${h.points - h.base}) × ${h.mult} = ${h.total} (+${h.extra}) · at ${h.at}${h.atEnd ? ' (night end)' : ''}`);
  lines.push(`END ${n.ended ?? 'cut'} · earned ${n.earned} · sleep ${Math.round(n.sleepiness)} · passed ${r.passed} · filterClout ${r.filterClout ?? 0} · sealBank ${JSON.stringify(r.sealBank ?? null)}`);
  return lines;
}

describe('scoring golden snapshot', () => {
  it('is deterministic', () => {
    const s = saveFor(3, 2, FRIEND_SETS.A);
    expect(play(s)).toEqual(play(s));
  });

  for (const [name, friends] of Object.entries(FRIEND_SETS))
    for (const seed of [1, 2])
      it(`friends ${name}, seed ${seed}`, () => {
        expect(play(saveFor(seed, 2, friends)).join('\n')).toMatchSnapshot();
      });

  for (const id of ['muted', 'burnout', 'fatigue', 'overexposed', 'lateshift', 'slump'] as BossId[])
    it(`boss ${id}`, () => {
      expect(play(bossSave(id)).join('\n')).toMatchSnapshot();
    });
});
