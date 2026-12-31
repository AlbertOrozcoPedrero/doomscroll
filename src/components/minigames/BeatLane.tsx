/**
 * The tempo, seen: a tall line on each beat, a taller one where a bar starts and a short one halfway go along the track, past
 * a fixed gold line. While you're learning a scene (beatLogic.ts `learning`) the notes go with them, and you tap when each
 * gets to the line; after that you play without them. A try that went wrong comes again: what you see coming is itself. The track's colour says what's going on (dark: watch, a hand taps;
 * pink: you tap, practising or in the song), and you see it coming. One you spoiled turns grey. It also says how your last tap went.
 */
import { useMemo } from 'react';
import { View } from 'react-native';
import { tr } from '../../i18n';
import { S, stickerSm } from '../Sticker';
import { clamp } from './beatKit';
import { endOf, learning, phraseAt, Play, Song, Turn, type turns } from './beatLogic';
import { Hand, Say } from './kit';

/** how fast they come, on the 360 wide board, and where the fixed line is */
const SPEED = 165;
const RING = 92;

/** the colour of what's going on: its sign's, and the track's while it goes by */
export const TURN: Record<Turn, string> = { title: S.dark, watch: S.dark, practice: S.pink, song: S.dark, yours: S.pink };

/** what a part looks like on the track. In the song it's yours all along, also while Finn shows you the rhythm to copy */
const colour = (song: Song, part: Parts[number]) => {
  const p = song.phrases[phraseAt(song, part.t)];
  return TURN[part.turn === 'watch' && !p.demo && !p.practice ? 'yours' : part.turn];
};

/** the lines of the tempo between two moments: every half beat, which are on the beat and which start a bar of four (each phrase has its speed; the count-in has the first one's) */
function tempo(song: Song, from: number, to: number) {
  const out: { t: number; on: boolean; bar: boolean }[] = [];
  song.phrases.forEach((p, i) => {
    const half = p.beat / 2;
    const last = i === song.phrases.length - 1 ? Infinity : p.beats * 2 - 1;
    for (let k = Math.max(i ? 0 : -Infinity, Math.ceil((from - p.start) / half)); k <= last && p.start + k * half < to; k++) out.push({ t: p.start + k * half, on: k % 2 === 0, bar: k % 8 === 0 });
  });
  return out;
}

type Parts = ReturnType<typeof turns>;
/** The parts as they go by when phrase `i` is repeated: itself again before it (`again`), or after it (`wrong`) */
export function looped(song: Song, parts: Parts, i: number, again: boolean, wrong: boolean): Parts {
  if (!again && !wrong) return parts;
  const p = song.phrases[i];
  const end = endOf(p);
  const own = [{ t: p.start, turn: parts.filter((x) => x.t <= p.start).pop()!.turn }, ...parts.filter((x) => x.t > p.start && x.t < end)];
  const moved = (by: number) => own.map((x) => ({ ...x, t: x.t + by }));
  const next = parts.filter((x) => x.t <= end).pop()!;
  const before = again ? moved(p.start - end) : parts.filter((x) => x.t < p.start);
  const after = wrong ? moved(end - p.start) : [{ ...next, t: end }, ...parts.filter((x) => x.t > end)];
  return [...before, ...own, ...after];
}

export function BeatLane({ song, parts: all, i, again, wrong, play, t, demo, pop, W, H, u }: { song: Song; parts: Parts; i: number; again: boolean; wrong: boolean; play: Play; t: number; demo: boolean; pop: number; W: number; H: number; u: number }) {
  const h = 46 * u;
  const top = H * 0.895;
  const ring = W / 2 - 180 * u + RING * u;
  const d = 30 * u;
  const parts = useMemo(() => looped(song, all, i, again, wrong), [song, all, i, again, wrong]);
  // (repeated: its own notes come next, not the next phrase's)
  const len = endOf(song.phrases[i]) - song.phrases[i].start;
  const notes = wrong ? song.notes.filter((n) => n.phrase <= i).concat(song.notes.filter((n) => n.phrase === i).map((n) => ({ ...n, id: -1 - n.id, t: n.t + len }))) : song.notes;
  const near = notes.filter((n) => learning(song, n.phrase) && n.t > t - 0.7 && ring + (n.t - t) * SPEED * u < W + d);
  const x = (at: number) => ring + (at - t) * SPEED * u;
  // the last thing you did, or didn't
  let said: { text: string; at: number } | null = play.strayAt === undefined ? null : { text: tr('Not now!'), at: play.strayAt };
  for (const n of song.notes) {
    const how = play.hits[n.id];
    if (n.demo || !how || play.spoiled[n.id] || (said && how.at <= said.at)) continue;
    said = { at: how.at, text: how.hit === 'perfect' ? tr('Perfect!') : how.off > 0 ? tr('Late') : tr('Early') };
  }
  const tapping = demo ? near.find((n) => n.demo && Math.abs(n.t - t) < 0.11) : undefined;
  return (
    <>
      <View style={[stickerSm, { position: 'absolute', left: -20, width: W + 40, top, height: h, borderRadius: 0, backgroundColor: S.dark }]} />
      {/* each part in its colour, coming with the lines: it gets to the line as it starts */}
      <View style={{ position: 'absolute', left: 0, width: W, top: top + 2, height: h - 4, overflow: 'hidden' }}>
        {parts.map((p, k) => {
          const from = Math.max(-5, x(p.t));
          const to = Math.min(W + 5, parts[k + 1] ? x(parts[k + 1].t) : W + 5);
          return colour(song, p) === S.dark || to <= 0 || from >= W ? null : <View key={p.t} style={{ position: 'absolute', left: from, width: to - from, top: 0, bottom: 0, backgroundColor: colour(song, p) }} />;
        })}
      </View>
      {tempo(song, t - (ring + 10) / (SPEED * u), t + (W - ring + 10) / (SPEED * u)).map((l) => {
        const w = (l.bar ? 7 : l.on ? 4 : 3) * u;
        const tall = l.bar ? h + 14 * u : l.on ? h - 6 * u : h * 0.3;
        return <View key={l.t} style={{ position: 'absolute', left: ring + (l.t - t) * SPEED * u - w / 2, top: top + (h - tall) / 2, width: w, height: tall, borderRadius: w, backgroundColor: '#fff', opacity: l.bar ? 1 : l.on ? 0.6 : 0.45 }} />;
      })}
      <View style={[stickerSm, { position: 'absolute', left: ring - 5 * u, top: top - h * 0.14, width: 10 * u, height: h * 1.28, borderRadius: 6 * u, backgroundColor: S.gold, transform: [{ scale: 1 + 0.12 * pop }] }]} testID="beat-line" />
      {near.map((n) => {
        const hit = play.hits[n.id];
        const lost = play.spoiled[n.id] || hit?.hit === 'miss';
        const got = hit && !lost;
        const age = hit ? t - hit.at : 0;
        if (got && age > 0.25) return null;
        // one you got stays on the line and bursts
        const at = got ? ring : x(n.t);
        return <View key={n.id} style={[stickerSm, { position: 'absolute', left: at - d / 2, top: top + (h - d) / 2, width: d, height: d, borderRadius: d, backgroundColor: lost ? '#6b6485' : got ? S.gold : '#fff', opacity: got ? 1 - age * 4 : lost ? clamp(1 + (n.t - t) * 1.6) : 1, transform: [{ scale: got ? 1 + age * 4 : 1 }] }]} />;
      })}
      {demo && <Hand x={ring} y={top + h * 0.55 + (tapping ? 0 : 16 * u)} down={!!tapping} />}
      {said && <Say text={said.text} x={ring} y={top - 40 * u} age={(t - said.at) * 1.5} u={u * 0.85} loud={said.text === tr('Perfect!')} />}
    </>
  );
}
