/**
 * Apps sit on your phone and change your nights. You install them on your phone (no limit by default), and they apply
 * LEFT → RIGHT, so order matters: put flat bonuses (+) before multipliers (×).
 * Add a new app by appending to APPS. The hooks are documented on AppHooks.
 * Descriptions use tokens rendered as chips: [type:x] [kind:x] [mult:x] [see] [like] [+N].
 * Tags on posts are flavour only for now: no app reads them.
 */
import { BASE } from './balance';
import type { EventHandlers } from './events';
import { randomItemKey } from './items';
import { AppRarity, ActiveCombo, FriendState, NightState, Post, RunInfo, TypeId } from './types';

export interface AppState {
  seenCount: number;
  likedCount: number;
  activeCombos: ActiveCombo[];
  /** First post of this category tonight */
  firstOfType: boolean;
  /** The night as it is when the post shows up (charges left, what you've seen…); missing in some tests */
  night?: NightState;
  /** The run (counters that last, empty friend slots, category of the night…); missing in some tests */
  run?: RunInfo;
}

export interface AppHooks {
  /** Display name used in breakdowns (set by resolveApps / friendHooks) */
  label?: string;
  /** Free shop refreshes every morning */
  freeRefreshes?: number;
  /** Transform the dopamine a post gives when seen (applied in dock order) */
  seen?: (v: number, post: Post, s: AppState) => number;
  /** Transform the dopamine a like gives (applied in dock order) */
  like?: (v: number, post: Post, s: AppState) => number;
  /** Multiplies sleepiness gained per post */
  sleepMult?: number;
  /** Extra sleepiness delta for a post (before multipliers) */
  sleepFlat?: (post: Post) => number;
  /** Multiplies battery used per swipe */
  batteryMult?: number;
  /** Multiplies how often a type appears */
  typeWeight?: (type: TypeId) => number;
  /** Added to every combo's multiplier when it fires */
  comboBonus?: number;
  /** Chance (0–1) that a good post carries a combo that starts as soon as it is SEEN */
  seenComboChance?: number;
  /** Added to the chance that a like on a good post carries an extra (sleep / next post / item / pack) */
  likeBonusChance?: number;
  /** Extra charges per night */
  extraLikes?: number;
  extraReports?: number;
  extraShares?: number;
  /** Event triggers: react to what happens in a night with actions (see events.ts) */
  on?: EventHandlers;
  /** Set by friendHooks: whose hooks these are (a friend who left tonight stops working) */
  friendId?: string;
  /** Extra save charges per night */
  extraSaves?: number;
  /** Reveal: this many more upcoming posts show in the strip */
  foresee?: number;
  /** Extra times a post's Seen / Like counts, after every friend and boss (a retrigger: 1 = it counts twice) */
  seenRepeat?: (post: Post, s: AppState) => number;
  likeRepeat?: (post: Post, s: AppState) => number;
  /** 🧠 added when the night ends (counts for tonight's target), from the night as it ended */
  endBrains?: (n: NightState, run: RunInfo | undefined) => number;
  /** Boss nights have no boss */
  noBoss?: boolean;
  /** Morning / shop: chance of a random item when you open a pack */
  packItemChance?: number;
  /** Morning: copy a random item in your bag */
  morningCopyItem?: boolean;
  /** Shop: Boost packs cost nothing */
  freeBoostPacks?: boolean;
  /** Miss the target with at least `minPct` of it: you survive (start the next night at `sleepPct` sleepiness) and this friend leaves */
  survive?: { minPct: number; sleepPct: number };
  /** Unfriending them does something: turn tonight's boss off / (after `afterNights` nights with you) a random friend of that rarity you don't have joins */
  onUnfriend?: { kind: 'bossOff' } | { kind: 'summon'; afterNights: number; rarity: 'common' | 'uncommon' | 'rare' | 'legend' };
  /** Leaves you when the night is banked, once this is true */
  leavesWhen?: (state: FriendState, run: RunInfo) => boolean;
}

export interface AppDef {
  id: string;
  name: string;
  icon: string;
  color: string;
  rarity: AppRarity;
  /** Effect at level 1 (see `at` for other levels) */
  description: string;
  hooks: AppHooks;
  /** Effect at a level */
  at: (level?: number) => { description: string; hooks: AppHooks };
  /** Special: copies the app below it */
  mirror?: boolean;
}

const pos = (v: number, f: (x: number) => number) => (v > 0 ? f(v) : v);
// Effect sizes live in balance.ts → appFx: { base, perLevel } (descriptions are built from them).
const pct = (v: number) => `${Math.round(v * 100)}%`;
const r2 = (v: number) => Math.round(v * 100) / 100;
const minCombo = Math.min(...BASE.combo.mults);
type FxId = keyof typeof BASE.appFx;
/** The app's value at a level */
export const appValue = (id: FxId, level = 1) => {
  const fx = BASE.appFx[id];
  return r2(fx.base + fx.perLevel * (Math.max(1, level) - 1));
};
/** Highest level this app can reach (1 if it doesn't scale) */
export const appMaxLevel = (id: string) => (BASE.appFx[id as FxId]?.perLevel ? BASE.apps.maxLevel : 1);

type Effect = (v: number) => { description: string; hooks: AppHooks };
const EFFECTS: Record<FxId, Effect> = {
  snappy: (v) => ({ description: `[see] [type:travel] [+${v}]`, hooks: { seen: (x, p) => (p.type === 'travel' ? x + v : x) } }),
  threadly: (v) => ({ description: `[see] [type:drama] [+${v}]`, hooks: { seen: (x, p) => (p.type === 'drama' ? x + v : x) } }),
  memedex: (v) => ({ description: `[see] [type:memes] [mult:${v}]`, hooks: { seen: (x, p) => (p.type === 'memes' ? pos(x, (y) => Math.round(y * v)) : x) } }),
  pawprint: (v) => ({ description: `[see] [type:pets] [+${v}]`, hooks: { seen: (x, p) => (p.type === 'pets' ? x + v : x) } }),
  doomshield: (v) => ({ description: `[see] bad posts [+${v}] (never above 0)`, hooks: { seen: (x) => (x < 0 ? Math.min(0, x + v) : x) } }),
  foodiecam: (v) => ({ description: `[like] [type:food] [mult:${v}]`, hooks: { like: (x, p) => (p.type === 'food' ? pos(x, (y) => y * v) : x) } }),
  nightmode: (v) => ({ description: `Sleepiness per post −${pct(v)}`, hooks: { sleepMult: 1 - v } }),
  batterysaver: (v) => ({ description: `Swipes use ${pct(v)} less battery`, hooks: { batteryMult: 1 - v } }),
  raredar: (v) => ({ description: `[see] [post:rare] & [post:viral] posts: [mult:${v}]`, hooks: { seen: (x, p) => (p.rarity !== 'common' ? pos(x, (y) => Math.round(y * v)) : x) } }),
  streaks: (v) => ({ description: `[see] [+${v}], +1 more every ${BASE.streaksEvery} posts tonight`, hooks: { seen: (x, _p, s) => x + v + Math.floor(s.seenCount / BASE.streaksEvery) } }),
  likefarm: (v) => ({ description: `+${v} [icon:heart] every night`, hooks: { extraLikes: v } }),
  hypehouse: (v) => ({ description: `[like] [+${v}]`, hooks: { like: (x) => x + v } }),
  hodl: (v) => ({ description: `[like] [type:crypto] never negative, then [mult:${v}]`, hooks: { like: (x, p) => (p.type === 'crypto' ? Math.round(Math.abs(x) * v) : x) } }),
  snitch: (v) => ({ description: `+${v} [icon:flag] every night`, hooks: { extraReports: v } }),
  combocoach: (v) => ({ description: `Mult combos get [mult:+${v}] (×${minCombo} → ×${minCombo + v})`, hooks: { comboBonus: v } }),
  doubletap: (v) => ({ description: `[see] good posts [mult:${v}]. Put it last!`, hooks: { seen: (x) => pos(x, (y) => Math.round(y * v)) } }),
  repost: (v) => ({ description: `[see] posts you make with items [mult:${v}]`, hooks: { seen: (x, p) => (p.id.endsWith('-made') ? pos(x, (y) => Math.round(y * v)) : x) } }),
  wishlist: (v) => ({
    description: `Shares have a ${pct(v)} chance to also give a random item`,
    hooks: { on: { share: (_e, s) => (s.rng() < v ? [{ kind: 'item', key: randomItemKey(s.rng) }] : []) } },
  }),
};

/** An app whose effect scales with its level (from balance.ts → appFx) */
const lv = (id: FxId, name: string, icon: string, color: string, rarity: AppRarity): AppDef => {
  const at = (level = 1) => EFFECTS[id](appValue(id, level));
  return { id, name, icon, color, rarity, at, description: at(1).description, hooks: at(1).hooks };
};
/** An app that doesn't level */
const fixed = (id: string, name: string, icon: string, color: string, rarity: AppRarity, description: string, hooks: AppHooks, mirror?: boolean): AppDef => ({
  id, name, icon, color, rarity, description, hooks, at: () => ({ description, hooks }), ...(mirror ? { mirror } : {}),
});

/**
 * Apps are switched off for now (until their design is better): no app promos in the feed, no Apps tabs,
 * and installed apps (old runs, the demo) do nothing. Everything else stays, ready to switch back on.
 */
export const APPS_ENABLED = false;

export const APPS: AppDef[] = [
  lv('snappy', 'Snappy', '📸', '#ffcc00', 'common'),
  lv('threadly', 'Threadly', '🧵', '#cccccc', 'common'),
  lv('memedex', 'MemeDex', '🤣', '#a18cd1', 'common'),
  lv('pawprint', 'PawPrint', '🐾', '#ff9a5a', 'common'),
  lv('doomshield', 'Doom Shield', '🛡️', '#5ec8ff', 'common'),
  fixed('exblocker', 'Ex-Blocker', '🚫', '#ff5252', 'common', '[type:ex] never shows up again', { typeWeight: (t) => (t === 'ex' ? 0 : 1) }),
  fixed('lofi', 'Lofi Radio', '🎧', '#8ab4ff', 'common', '[type:asmr] no longer makes you sleepier', { sleepFlat: (p) => (p.type === 'asmr' ? -BASE.categories.asmr.sleep : 0) }),
  lv('foodiecam', 'FoodieCam', '🍜', '#f9d423', 'uncommon'),
  lv('nightmode', 'Night Mode', '🌙', '#3a3f8f', 'uncommon'),
  lv('batterysaver', 'Battery Saver', '🔋', '#3ddc84', 'uncommon'),
  lv('raredar', 'Rarity Radar', '📡', '#ffcc33', 'uncommon'),
  lv('streaks', 'Streaks', '🔥', '#ff7a3d', 'uncommon'),
  lv('likefarm', 'Like Farm', '👍', '#ffd23f', 'uncommon'),
  lv('hypehouse', 'Hype House', '📣', '#ff4dd2', 'uncommon'),
  lv('hodl', 'HODL Wallet', '🪙', '#f7971e', 'uncommon'),
  lv('snitch', 'Snitch', '👮', '#5f72bd', 'uncommon'),
  lv('combocoach', 'Combo Coach', '🔗', '#ffd23f', 'rare'),
  lv('doubletap', 'Double Tap', '💯', '#ff3d7f', 'rare'),
  fixed('mirror', 'Mirror', '🪞', '#c6a7ff', 'rare', 'Copies the app below it', {}, true),
  lv('repost', 'Repost', '🔁', '#00c2a8', 'uncommon'),
  lv('wishlist', 'Wishlist', '🎁', '#ff9ec4', 'rare'),
];

export const APP_MAP = Object.fromEntries(APPS.map((a) => [a.id, a])) as Record<string, AppDef>;

/**
 * Each app's line icon (drawn white on the app's colour): a UI icon name (iconPaths.ts) or a category
 * icon (`type:x`). The emoji in `icon` is kept only for old data; the UI draws these.
 */
export const APP_GLYPH: Record<string, string> = {
  snappy: 'camera', threadly: 'at', memedex: 'type:memes', pawprint: 'type:pets', doomshield: 'shield',
  exblocker: 'ban', lofi: 'type:asmr', foodiecam: 'type:food', nightmode: 'moon', batterysaver: 'battery', raredar: 'radar',
  streaks: 'flame', likefarm: 'thumbsUp', hypehouse: 'type:ads', hodl: 'coin', snitch: 'siren', combocoach: 'link',
  doubletap: 'tap', mirror: 'mirror', repost: 'repeat', wishlist: 'gift',
};

/** An app's level (missing = 1) */
export const appLevel = (levels: Record<string, number> | undefined, id: string) => levels?.[id] ?? 1;

/** Resolves the dock into the effective, ordered list of hook sets at each app's level (Mirror copies the app below it, at its level). */
export function resolveApps(ids: string[], levels: Record<string, number> = {}): AppHooks[] {
  const defs = ids.map((id) => APP_MAP[id]).filter(Boolean);
  const lvTag = (id: string) => (appLevel(levels, id) > 1 ? ` Lvl ${appLevel(levels, id)}` : '');
  return defs.map((d, i) => {
    // labels start with the app's icon as a token ([app:id]), drawn as the app's line icon
    if (!d.mirror) return { ...d.at(appLevel(levels, d.id)).hooks, label: `[app:${d.id}] ${d.name}${lvTag(d.id)}` };
    const right = defs.slice(i + 1).find((x) => !x.mirror);
    return right ? { ...right.at(appLevel(levels, right.id)).hooks, label: `[app:${d.id}] Mirror (${right.name}${lvTag(right.id)})` } : { label: `[app:${d.id}] Mirror` };
  });
}

export const applySeen = (hooks: AppHooks[], v: number, post: Post, s: AppState) => hooks.reduce((acc, h) => (h.seen ? h.seen(acc, post, s) : acc), v);
export const applyLike = (hooks: AppHooks[], v: number, post: Post, s: AppState) => hooks.reduce((acc, h) => (h.like ? h.like(acc, post, s) : acc), v);
export const product = (hooks: AppHooks[], key: 'sleepMult' | 'batteryMult') => hooks.reduce((acc, h) => acc * (h[key] ?? 1), 1);
export const sum = (hooks: AppHooks[], key: 'comboBonus' | 'extraLikes' | 'extraReports' | 'extraShares' | 'extraSaves' | 'foresee' | 'freeRefreshes' | 'seenComboChance' | 'likeBonusChance' | 'packItemChance') => hooks.reduce((acc, h) => acc + (h[key] ?? 0), 0);
export const typeWeightMult = (hooks: AppHooks[], t: TypeId) => hooks.reduce((acc, h) => acc * (h.typeWeight ? h.typeWeight(t) : 1), 1);
export const sleepFlat = (hooks: AppHooks[], p: Post) => hooks.reduce((acc, h) => acc + (h.sleepFlat ? h.sleepFlat(p) : 0), 0);

/** Same as applySeen/applyLike but records every app/friend that changed the value. */
export function applyTraced(
  hooks: AppHooks[],
  which: 'seen' | 'like',
  v: number,
  post: Post,
  s: AppState,
): { value: number; steps: { source: string; delta: number; mult?: number }[] } {
  const steps: { source: string; delta: number; mult?: number }[] = [];
  let acc = v;
  for (const h of hooks) {
    const fn = which === 'seen' ? h.seen : h.like;
    if (!fn) continue;
    const next = Math.round(fn(acc, post, s));
    if (next !== acc) {
      // Is this hook a multiplier here? Probe it with two sizes: same ratio both times → "Mult ×r".
      let mult: number | undefined;
      if (acc > 0) {
        const r1 = fn(100, post, s) / 100;
        const r2 = fn(200, post, s) / 200;
        if (Math.abs(r1 - r2) < 1e-9 && Math.abs(r1 - 1) > 1e-9) mult = Math.round(r1 * 100) / 100;
      }
      steps.push({ source: h.label ?? 'App', delta: next - acc, ...(mult !== undefined ? { mult } : {}) });
    }
    acc = next;
  }
  return { value: acc, steps };
}
