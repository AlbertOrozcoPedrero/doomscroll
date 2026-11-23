/**
 * Friends made from Balatro jokers (picked in the Friend picker; see docs/BALATRO_JOKERS.md).
 * No category: you can't share with them. Each has its own role in balance.ts → friendFx (what levels
 * up) and its fixed numbers in friendRules. They read the night (`s.night`) and the run (`s.run`).
 */
import type { AppHooks, AppState } from './apps';
import { BASE } from './balance';
import { TYPE_MAP } from './content';
import type { Action } from './events';
import type { FriendDef, FriendRole } from './friends';
import { allItemKeys, itemInfo, randomItemKey } from './items';
import { pick } from './rng';
import type { NightState, Post, RunInfo, TypeId } from './types';

type Effect = (v: number, run?: RunInfo) => { description: string; hooks: AppHooks };
export type MakeFriend = (id: string, title: string, avatar: string, color: string, rarity: FriendDef['rarity'], type: TypeId | null, role: FriendRole, effect: Effect, extra?: Partial<FriendDef>) => FriendDef;

const R = BASE.friendRules;
const pct = (v: number) => `${Math.round(v * 100)}%`;
/** "1 in 6" when that's exact, else a percentage */
const chance = (p: number) => (Number.isInteger(Math.round(1e6 / p) / 1e6) && p < 1 ? `a 1 in ${Math.round(1 / p)}` : `a ${pct(p)}`);
const r2 = (v: number) => Math.round(v * 100) / 100;
/** ×m on a positive value (bad posts are never made worse) */
const times = (x: number, m: number) => (x > 0 && m !== 1 ? Math.round(x * m) : x);
const FIB = new Set([1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144]);
/** A post's slot tonight: 1 = the first post */
const slot = (p: Post) => p.index + 1;
const legendItems = () => allItemKeys().filter((k) => itemInfo(k).rarity === 'legend');
/** Bad posts (negative categories, ads included) seen tonight */
const badSeen = (n?: NightState) => Object.entries(n?.typeSeen ?? {}).reduce((a, [t, c]) => a + (TYPE_MAP[t as TypeId]?.positive ? 0 : c ?? 0), 0);
const tonight = (run?: RunInfo) => (run ? ` (tonight: [type:${run.nightCategory}])` : '');
/** Posts seen since this friend came (before tonight's, plus tonight's so far) */
const postsWith = (id: string, s: Pick<AppState, 'run' | 'night'>) => {
  const st = s.run?.friendState[id];
  return st ? Math.max(0, (s.run?.counters.postsSeen ?? 0) - st.since) + (s.night?.seenCount ?? 0) : s.night?.seenCount ?? 0;
};
const ramenMult = (v: number, posts: number) => r2(Math.max(1, v - R.ramenDecay * posts));

export function jokerFriends(friend: MakeFriend): FriendDef[] {
  return [
    // ---------- the night as it goes ----------
    friend('gambler', 'The Gambler', '🎱', '#3b3b58', 'common', null, 'gambler', (v) => ({
      description: `Every ${R.gamblerEvery}th post: ${pct(v)} chance of a random item`,
      hooks: { on: { seen: (_e, st) => (st.night.seenCount % R.gamblerEvery === 0 && st.rng() < v ? [{ kind: 'item', key: randomItemKey(st.rng) } as Action] : []) } },
    })),
    friend('icecream', 'The Ice Cream Kid', '🍦', '#ffc4dd', 'common', null, 'icecream', (v) => ({
      description: `[see]: [+${v}] on your first post, 1 less on each post after it (every night)`,
      hooks: { seen: (x, _p, s) => x + Math.max(0, v - s.seenCount) },
    })),
    friend('simp', 'The Simp', '🥺', '#ff8fb1', 'uncommon', null, 'simp', (v) => ({
      description: `Every night your [icon:flag] turn into [icon:heart]: +${v} [icon:heart] per report, no reports`,
      hooks: {
        on: {
          nightStart: (_e, st) => {
            const r = st.night.reportsLeft;
            return r > 0 ? [{ kind: 'charges', charge: 'likes', amount: r * v } as Action, { kind: 'charges', charge: 'reports', amount: -r } as Action] : [];
          },
        },
      },
    })),
    friend('mathnerd', 'The Math Nerd', '🤓', '#7aa2ff', 'uncommon', null, 'mathnerd', (v) => ({
      description: `[like] posts 1, 2, 3, 5, 8, 13, 21… of the night: [+${v}]`,
      hooks: { like: (x, p) => (FIB.has(slot(p)) ? x + v : x) },
    })),
    friend('regular', 'The Regular', '☕', '#b07a4f', 'uncommon', null, 'regular', (v) => ({
      description: `Every ${R.regularEvery}th like: [like] [mult:${v}]`,
      hooks: { like: (x, _p, s) => ((s.likedCount + 1) % R.regularEvery === 0 ? times(x, v) : x) },
    })),
    friend('stargazer', 'The Stargazer', '🔭', '#4a5bd6', 'uncommon', null, 'stargazer', (v) => ({
      description: `[like]: ${pct(v)} chance its category gets +1 [like] level (for the run)`,
      hooks: { on: { like: (e, st) => (st.rng() < v ? [{ kind: 'categoryLevel', type: e.post.type, action: 'like', amount: 1 } as Action] : []) } },
    })),
    friend('glowguru', 'The Glow Guru', '💅', '#ffcc33', 'uncommon', null, 'glowguru', () => ({
      description: '[post:rare] posts go [post:viral] when they show up',
      hooks: { on: { seen: (e) => (e.post.rarity === 'rare' ? [{ kind: 'postRarity', rarity: 'viral' } as Action] : []) } },
    })),
    friend('doomer', 'The Doomer', '🗿', '#8a8f9e', 'rare', null, 'doomer', (v) => ({
      description: `[see]: [+${v}] for each bad post you've seen tonight`,
      hooks: { seen: (x, _p, s) => x + v * badSeen(s.night) },
    })),
    friend('tarot', 'The Tarot Girl', '🃏', '#9b5de5', 'uncommon', null, 'tarot', (v) => ({
      description: v === 1 ? 'A random item every night' : `${v} random items every night`,
      hooks: { on: { nightStart: (_e, st) => Array.from({ length: v }, () => ({ kind: 'item', key: randomItemKey(st.rng) }) as Action) } },
    })),
    friend('psychic', 'The Psychic', '👁️', '#6c4ab6', 'uncommon', null, 'psychic', () => {
      const won = (p: Post, st: { rng: () => number }) => (slot(p) === R.psychicSlot ? [{ kind: 'item', key: pick(st.rng, legendItems()) } as Action] : []);
      return {
        description: `Like and share post ${R.psychicSlot} of the night: a [rarity:legend] item`,
        hooks: { on: { like: (e, st) => (e.post.shared ? won(e.post, st) : []), share: (e, st) => (e.post.liked ? won(e.post, st) : []) } },
      };
    }),
    friend('loner', 'The Loner', '🧍', '#6b7a8f', 'uncommon', null, 'loner', (v, run) => ({
      description: `[see] and [like]: ×(1 + ${v} per empty friend slot)${run ? ` (now [mult:${r2(1 + v * run.emptySlots)}])` : ''}`,
      hooks: { seen: (x, _p, s) => times(x, 1 + v * (s.run?.emptySlots ?? 0)), like: (x, _p, s) => times(x, 1 + v * (s.run?.emptySlots ?? 0)) },
    })),
    friend('stuntkid', 'The Stunt Kid', '🛹', '#ff5c39', 'rare', null, 'stuntkid', (v) => ({
      description: `[see]: [+${v}], −${R.stuntLikes} [icon:heart] every night`,
      hooks: { seen: (x) => x + v, extraLikes: -R.stuntLikes },
    })),
    friend('hater', 'The Hater', '😤', '#d6453d', 'rare', null, 'hater', (v) => ({
      description: `Your first report each night: +${v} [like] level to the category you've liked most tonight`,
      hooks: {
        on: {
          report: (_e, st) => {
            if (st.night.reportedCount !== 1) return [];
            const top = (Object.entries(st.night.typeLiked) as [TypeId, number][]).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1])[0];
            return top ? [{ kind: 'categoryLevel', type: top[0], action: 'like', amount: v } as Action] : [];
          },
        },
      },
    })),
    friend('screenshotter', 'The Screenshotter', '📸', '#34c3eb', 'rare', null, 'screenshotter', () => ({
      description: 'Your first like each night also saves that post, free: it may come back tomorrow',
      hooks: { on: { like: (_e, st) => (st.night.likedCount === 1 ? [{ kind: 'savePost' } as Action] : []) } },
    })),
    friend('grandma', 'Your grandma', '👵🏻', '#c9a0dc', 'legend', null, 'grandma', () => ({
      description: 'Boss nights have no boss',
      hooks: { noBoss: true },
    })),

    // ---------- the night's state ----------
    friend('minimalist', 'The Minimalist', '🤏', '#e0e0e0', 'common', null, 'minimalist', (v) => ({
      description: `[like]: [+${v}] for each [icon:heart] you still have`,
      hooks: { like: (x, _p, s) => x + v * (s.night?.likesLeft ?? 0) },
    })),
    friend('likesaver', 'The Like Saver', '🐷', '#ff9ec4', 'common', null, 'likesaver', (v) => ({
      description: `When the night ends: [+${v}] for each [icon:heart] left`,
      hooks: { endBrains: (n) => v * n.likesLeft },
    })),
    friend('reportsaver', 'The Report Saver', '🐷', '#8fb3ff', 'common', null, 'reportsaver', (v) => ({
      description: `When the night ends: [+${v}] for each [icon:flag] left`,
      hooks: { endBrains: (n) => v * n.reportsLeft },
    })),
    friend('sharesaver', 'The Share Saver', '🐷', '#7ee0c3', 'common', null, 'sharesaver', (v) => ({
      description: `When the night ends: [+${v}] for each [icon:share] left`,
      hooks: { endBrains: (n) => v * (n.shareCharges ?? 0) },
    })),
    friend('sponsor', 'The Sponsor', '💰', '#3ddc84', 'common', null, 'sponsor', (v) => ({
      description: `When the night ends: [+${v}]`,
      hooks: { endBrains: () => v },
    })),
    friend('planner', 'The Planner', '📋', '#f4b942', 'common', null, 'planner', (v, run) => ({
      description: `[like] the category of the night: [+${v}]${tonight(run)}`,
      hooks: { like: (x, p, s) => (s.run && p.type === s.run.nightCategory ? x + v : x) },
    })),
    friend('trendsetter', 'The Trendsetter', '📈', '#ff4dd2', 'rare', null, 'trendsetter', (v, run) => ({
      description: `[see] and [like] the category of the night: [mult:${v}]${tonight(run)}`,
      hooks: {
        seen: (x, p, s) => (s.run && p.type === s.run.nightCategory ? times(x, v) : x),
        like: (x, p, s) => (s.run && p.type === s.run.nightCategory ? times(x, v) : x),
      },
    })),

    // ---------- posts that count again ----------
    friend('earlybird', 'The Early Bird', '🐦', '#ffd23f', 'common', null, 'earlybird', (v) => ({
      description: `Your first post each night counts its [see] ${v === 1 ? 'twice' : `${v + 1} times`}`,
      hooks: { seenRepeat: (_p, s) => (s.seenCount === 0 ? v : 0) },
    })),
    friend('hacker', 'The Hacker', '👨🏻‍💻', '#00c853', 'uncommon', null, 'hacker', (v) => ({
      description: `Posts ${R.hackerSlots[0]}–${R.hackerSlots[1]} of the night count their [see] ${v === 1 ? 'twice' : `${v + 1} times`}`,
      hooks: { seenRepeat: (p) => (slot(p) >= R.hackerSlots[0] && slot(p) <= R.hackerSlots[1] ? v : 0) },
    })),

    // ---------- counters that last the run ----------
    friend('stan', 'The Stan', '🌟', '#ffb000', 'common', null, 'stan', (v) => ({
      description: `[like]: [+${v}] for each post of its category you've liked this run`,
      hooks: { like: (x, p, s) => x + v * ((s.run?.counts.liked[p.type] ?? 0) + (s.night?.typeLiked[p.type] ?? 0)) },
    })),
    friend('witch', 'The Witch', '🧙🏻‍♀️', '#6a4c93', 'rare', null, 'witch', (v, run) => ({
      description: `[like]: [+${v}] for each item you've used this run${run ? ` (now ${run.counters.itemsUsed})` : ''}`,
      hooks: { like: (x, _p, s) => x + v * ((s.run?.counters.itemsUsed ?? 0) + (s.night?.itemsUsed ?? 0)) },
    })),
    friend('picky', 'The Picky One', '🙅🏻', '#ff7a3d', 'common', null, 'picky', (v, run) => ({
      description: `[like]: [+${v}] for each pack you closed without taking a card${run ? ` (now ${run.counters.packsSkipped})` : ''}`,
      hooks: { like: (x, _p, s) => x + v * (s.run?.counters.packsSkipped ?? 0) },
    })),
    friend('shopaholic', 'The Shopaholic', '🛍️', '#ff6fb5', 'uncommon', null, 'shopaholic', (v, run) => ({
      description: `[like]: [+${v}] for each shop refresh this run${run ? ` (now ${run.counters.refreshes})` : ''}`,
      hooks: { like: (x, _p, s) => x + v * (s.run?.counters.refreshes ?? 0) },
    })),
    friend('nostalgic', 'The Nostalgic', '📼', '#c08457', 'uncommon', null, 'nostalgic', (v, run) => ({
      description: `[see] and [like]: ×(1 + ${v} per night you skipped)${run ? ` (now [mult:${r2(1 + v * run.skipped)}])` : ''}`,
      hooks: { seen: (x, _p, s) => times(x, 1 + v * (s.run?.skipped ?? 0)), like: (x, _p, s) => times(x, 1 + v * (s.run?.skipped ?? 0)) },
    })),

    // ---------- mornings and the shop ----------
    friend('dreamer', 'The Dreamer', '💭', '#b8c0ff', 'common', null, 'dreamer', (v) => ({
      description: v >= 1 ? 'Open a pack in the shop: a random item' : `Open a pack in the shop: ${pct(v)} chance of a random item`,
      hooks: { packItemChance: v },
    })),
    friend('coach', 'The Coach', '🏋🏻', '#ff9f1c', 'uncommon', null, 'coach', () => ({
      description: 'Boost packs are free',
      hooks: { freeBoostPacks: true },
    })),
    friend('littlebro', 'Your little brother', '👦🏻', '#5ec8ff', 'legend', null, 'littlebro', () => ({
      description: 'Every morning he copies a random item in your bag',
      hooks: { morningCopyItem: true },
    })),

    // ---------- friends who leave ----------
    friend('situationship', 'The Situationship', '💔', '#e63946', 'common', null, 'situationship', (v) => ({
      description: `[like]: [+${v}]. After each like: ${chance(R.situationshipLeave)} chance they leave you`,
      hooks: {
        like: (x) => x + v,
        on: { like: (_e, st) => (st.rng() < R.situationshipLeave ? [{ kind: 'leave', friend: 'situationship' } as Action] : []) },
      },
    })),
    friend('ramen', 'The Ramen Guy', '🍜', '#f6bd60', 'uncommon', null, 'ramen', (v, run) => {
      const now = run?.friendState.ramen ? ramenMult(v, Math.max(0, run.counters.postsSeen - run.friendState.ramen.since)) : v;
      return {
        description: `[see]: [mult:${now}], ${R.ramenDecay} less for each post you see; leaves at ×1`,
        hooks: {
          seen: (x, _p, s) => times(x, ramenMult(v, postsWith('ramen', s))),
          leavesWhen: (st, r) => ramenMult(v, Math.max(0, r.counters.postsSeen - st.since)) <= 1,
        },
      };
    }),
    friend('partyanimal', 'The Party Animal', '🥂', '#ffd166', 'uncommon', null, 'partyanimal', (v) => {
      const on = (s: AppState) => (postsWith('partyanimal', s) < v ? R.partyMult - 1 : 0);
      return {
        description: `The next ${v} posts you see: [see] and [like] count ×${R.partyMult}, then he leaves`,
        hooks: { seenRepeat: (_p, s) => on(s), likeRepeat: (_p, s) => on(s), leavesWhen: (st, r) => r.counters.postsSeen - st.since >= v },
      };
    }),
    friend('bookworm', 'The Bookworm', '🔖', '#9c6644', 'uncommon', null, 'bookworm', (v, run) => {
      const left = Math.max(0, v - (run?.friendState.bookworm?.nights ?? 0));
      return {
        description: `+${left} [icon:bookmark] every night, 1 fewer each night; leaves at 0`,
        hooks: { extraSaves: left, leavesWhen: (st) => v - st.nights <= 0 },
      };
    }),
    friend('rideordie', 'The Ride-or-Die', '💀', '#d9d9d9', 'uncommon', null, 'rideordie', () => ({
      description: `Miss the target with at least ${pct(R.bonesMinPct)} of it: you survive (the next night starts ${pct(R.bonesSleep)} sleepy), then they leave`,
      hooks: { survive: { minPct: R.bonesMinPct, sleepPct: R.bonesSleep } },
    })),
    friend('wrestler', 'The Wrestler', '🤼', '#2ec4b6', 'uncommon', null, 'wrestler', () => ({
      description: 'Unfriend him on a boss night: no boss tonight',
      hooks: { onUnfriend: { kind: 'bossOff' } },
    })),
    friend('ghost', 'The Ghost', '👻', '#cfd8dc', 'rare', null, 'ghost', (_v, run) => {
      const n = run?.friendState.ghost?.nights;
      return {
        description: `After ${R.ghostNights} nights with you, unfriend him: a random [rarity:rare] friend you don't have takes his place${n !== undefined ? ` (now ${n} ${n === 1 ? 'night' : 'nights'})` : ''}`,
        hooks: { onUnfriend: { kind: 'summon', afterNights: R.ghostNights, rarity: 'rare' } },
      };
    }),
  ];
}
