/** The falling tiles: a song (tileSongs.ts) as tiles in time, and how taps, long ones and streaks are judged. Pure, like beatLogic.ts, whose numbers and verdicts it shares. */
import type { Balance } from '../../game/balance';
import { hash } from '../../game/rng';
import type { Hit } from './beatLogic';
import { TilePart, TileSong, TILE_SONGS, TileSongId } from './tileSongs';

export type TileConfig = Balance['playables']['skipBeat'] & Balance['playables']['tiles'];
export const tileConfig = (b: Balance): TileConfig => ({ ...b.playables.skipBeat, ...b.playables.tiles });
export const LANES = 4;

export interface Tile {
  id: number;
  /** seconds: when it lands, and how long you hold it (0: a tap) */
  t: number;
  hold: number;
  lane: number;
  /** a long one: where it is as it goes, in lanes, `at` seconds after it starts (it glides from one to the next) */
  path: { at: number; lane: number }[];
  /** the note it plays */
  midi: number;
}
/** Where a long one is at `t`, in lanes (2.5: between the third and the fourth) */
export function laneAt(n: Tile, t: number): number {
  const at = t - n.t;
  let from = { at: 0, lane: n.lane };
  for (const to of n.path) {
    if (at <= to.at) {
      const k = Math.max(0, (at - from.at) / (to.at - from.at));
      return from.lane + (to.lane - from.lane) * k * k * (3 - 2 * k);
    }
    from = to;
  }
  return from.lane;
}
export interface Tiles {
  /** seconds a beat lasts, and of count-in */
  beat: number;
  intro: number;
  parts: { t: number; bars: number; kind: TilePart['kind'] }[];
  tiles: Tile[];
  end: number;
}

/** `speed`: times as fast (the tests') */
export function newTiles(id: TileSongId, speed = 1): Tiles {
  const def: TileSong = TILE_SONGS[id];
  const beat = 60 / (def.bpm * speed);
  const intro = 4 * beat;
  let t = intro;
  const parts: Tiles['parts'] = [];
  const tiles: Tile[] = [];
  for (const { kind, bars } of def.parts) {
    parts.push({ t, bars: bars.length, kind });
    for (const bar of bars) {
      for (const one of bar.split(' ')) {
        const [, on, lane, midi, also, hold, slide] = /^([\d.]+):(\d):(\d+)(?:&(\d))?(?:\+([\d.]+)((?:>[\d.]+:\d)*))?$/.exec(one)!;
        const path = (slide ?? '').split('>').slice(1).map((x) => x.split(':').map(Number)).map(([b, l]) => ({ at: b * beat, lane: l }));
        for (const l of also === undefined ? [lane] : [lane, also]) tiles.push({ id: tiles.length, t: t + (def.swing && Number(on) % 1 === 0.5 ? Number(on) + 1 / 6 : Number(on)) * beat, hold: Number(hold ?? 0) * beat, lane: Number(l), path, midi: Number(midi) });
      }
      t += 4 * beat;
    }
  }
  return { beat, intro, parts, tiles, end: t };
}

/** What the music has to match */
export const tilesKey = (song: Tiles) => String(hash('tiles', ...song.tiles.flatMap((n) => [Math.round(n.t * 1000), Math.round(n.hold * 1000), n.midi]), Math.round(song.end * 1000)));

export interface TilePlay {
  hits: Record<number, { hit: Hit; at: number; off: number }>;
  /** the long ones you got: still held (by which finger, and since when it's off its path), held to the end, or lost (and when) */
  holds: Record<number, { how: 'on' | 'done' | 'lost'; at: number; finger: number; off?: number }>;
  /** where each finger on the screen is, in lanes from the left edge (0 to 4) */
  fingers: Record<number, number>;
  /** in a row now, and the points so far */
  streak: number;
  points: number;
  /** taps on nothing, and the last one */
  strays: number;
  stray?: { lane: number; at: number };
  /** missed tiles whose late tap has come already */
  late: Record<number, true>;
  /** seconds: how late your taps get here; taps are judged without it. It's found out as you play. */
  delay: number;
  offs: number[];
}
export const newTilePlay = (delay = 0): TilePlay => ({ hits: {}, holds: {}, fingers: {}, streak: 0, points: 0, strays: 0, late: {}, delay, offs: [] });

/** What your points count now */
export const times = (streak: number, cfg: TileConfig) => Math.min(cfg.times, 1 + Math.floor(streak / cfg.every));
const POINTS: Record<Hit, number> = { perfect: 100, ok: 70, miss: 0 };
function score(play: TilePlay, how: Hit, cfg: TileConfig) {
  play.streak += 1;
  play.points += POINTS[how] * times(play.streak, cfg);
}
/** This many taps before they say how late you are */
const ENOUGH = 8;
function learn(play: TilePlay, off: number, cfg: TileConfig) {
  play.offs.push(off);
  if (play.offs.length < ENOUGH) return;
  const mid = [...play.offs].sort((a, b) => a - b)[play.offs.length >> 1];
  play.delay = Math.max(-cfg.maxDelay, Math.min(cfg.maxDelay, mid));
}

/** A finger goes down at `x` (in lanes from the left edge). null: nothing there, which costs and breaks your streak */
export function press(play: TilePlay, song: Tiles, finger: number, x: number, at: number, cfg: TileConfig): Hit | null {
  play.fingers[finger] = x;
  const lane = Math.max(0, Math.min(LANES - 1, Math.floor(x)));
  const t = at - play.delay;
  const mine = song.tiles.filter((n) => n.lane === lane);
  let best: Tile | null = null;
  for (const n of mine) if (!play.hits[n.id] && Math.abs(n.t - t) <= cfg.ok && (!best || Math.abs(n.t - t) < Math.abs(best.t - t))) best = n;
  if (best) {
    const hit: Hit = Math.abs(best.t - t) <= cfg.perfect ? 'perfect' : 'ok';
    play.hits[best.id] = { hit, at, off: t - best.t };
    if (best.hold) play.holds[best.id] = { how: 'on', at, finger };
    score(play, hit, cfg);
    learn(play, at - best.t, cfg);
    return hit;
  }
  // (before it starts and after it ends it's free; so is your finger bouncing, and one that was only too late)
  if (t < song.intro - cfg.ok || t >= song.end) return null;
  if (mine.some((n) => play.hits[n.id] && play.hits[n.id].hit !== 'miss' && at - play.hits[n.id].at < cfg.bounce)) return null;
  const gone = mine.find((n) => play.hits[n.id]?.hit === 'miss' && !play.late[n.id] && t - n.t <= cfg.late);
  if (gone) {
    play.late[gone.id] = true;
    return null;
  }
  play.strays += 1;
  play.stray = { lane, at };
  play.streak = 0;
  return null;
}

/** A finger moves along (the long one it holds is checked in passTiles) */
export function slide(play: TilePlay, finger: number, x: number) {
  if (finger in play.fingers) play.fingers[finger] = x;
}

/** A finger goes up: true if it let go of a long one too soon */
export function release(play: TilePlay, song: Tiles, finger: number, at: number, cfg: TileConfig): boolean {
  delete play.fingers[finger];
  const n = song.tiles.find((x) => play.holds[x.id]?.how === 'on' && play.holds[x.id].finger === finger);
  if (!n) return false;
  const kept = at - play.delay >= n.t + n.hold - cfg.letGo;
  play.holds[n.id] = { how: kept ? 'done' : 'lost', at, finger };
  if (kept) score(play, 'perfect', cfg);
  else play.streak = 0;
  return !kept;
}

/** Time goes on: tiles that went by are missed, long ones held to their end are done, and those whose finger left the path for too long are lost. Returns how many went wrong now. */
export function passTiles(play: TilePlay, song: Tiles, at: number, cfg: TileConfig): number {
  const t = at - play.delay;
  let wrong = 0;
  for (const n of song.tiles) {
    // (a long one can be got a moment before it lands)
    if (n.t > t + cfg.ok) break;
    if (!play.hits[n.id]) {
      if (t - n.t <= cfg.ok) continue;
      play.hits[n.id] = { hit: 'miss', at, off: t - n.t };
      play.streak = 0;
      wrong += 1;
      continue;
    }
    const hold = play.holds[n.id];
    if (hold?.how !== 'on') continue;
    if (t >= n.t + n.hold) {
      play.holds[n.id] = { ...hold, how: 'done', at };
      score(play, 'perfect', cfg);
    } else if (Math.abs((play.fingers[hold.finger] ?? -9) - laneAt(n, t) - 0.5) <= cfg.wander) hold.off = undefined;
    else {
      hold.off ??= at;
      if (at - hold.off <= cfg.letGo) continue;
      play.holds[n.id] = { ...hold, how: 'lost', at };
      play.streak = 0;
      wrong += 1;
    }
  }
  return wrong;
}

/** 0–1, as beatLogic.ts beatScore: a long one counts twice, for getting it and for holding it */
export function tileScore(play: TilePlay, song: Tiles, cfg: TileConfig): number {
  let got = 0;
  let of = 0;
  for (const n of song.tiles) {
    const hit = play.hits[n.id]?.hit;
    got += hit === 'perfect' ? 1 : hit === 'ok' ? cfg.okWorth : 0;
    of += 1;
    if (!n.hold) continue;
    of += 1;
    if (play.holds[n.id]?.how === 'done') got += 1;
  }
  return Math.max(0, (got - play.strays * cfg.strayCost) / of);
}
