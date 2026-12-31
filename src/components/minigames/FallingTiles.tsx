/**
 * Falling tiles (the pets girls' music games): four lanes, one per button of a post (like, comment, save, share), and every
 * tile is a note of her song. Tap a lane as its tile gets to the line; a long one is held, and followed with your finger if
 * it slides to the sides, sometimes one with each thumb. Behind, her pictures, a new one in each part, brighter the longer
 * your streak. The songs are tileSongs.ts, the judging tileLogic.ts, and the music is the clock (beatMusic.ts).
 */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, GestureResponderEvent, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Balance } from '../../game/balance';
import { haptic } from '../../haptics';
import { tr } from '../../i18n';
import { useFeel } from '../../state/feel';
import { bigTotal } from '../../theme';
import { FONT, INK, OutlinedText } from '../AnimeText';
import { Chibi } from '../Character';
import { CHIBI } from '../characterArt.generated';
import { Icon, IconName } from '../Icons';
import { Pic, preloadPics } from '../Pic';
import { GIRL_ART } from '../postArt.generated';
import { S, stickerSm } from '../Sticker';
import { clamp } from './beatKit';
import { Verdict, verdict } from './beatLogic';
import { BeatClock, beatClock, tapDelay } from './beatMusic';
import { Center, TheEnd } from './kit';
import { laneAt, LANES, newTilePlay, newTiles, passTiles, press, release, slide, Tile, TileConfig, tileConfig, TilePlay, Tiles, tileScore, tilesKey, times } from './tileLogic';
import { TILE_MUSIC } from './tileMusic.generated';
import type { TileSongId } from './tileSongs';

/** each lane is a button of a post, in its colour */
const LANE: { icon: IconName; color: string }[] = [
  { icon: 'heart', color: S.pink },
  { icon: 'comment', color: '#3d9bff' },
  { icon: 'bookmark', color: '#ffab00' },
  { icon: 'share', color: '#22b866' },
];
/** a beat's way down, on the 360 × 700 board; a tile's height; and how far down the line is */
const FALL = 118;
const TILE = 46;
const LINE = 0.8;
/** seconds the verdict stays before the result */
const END_S = 2.4;
/** the streak that brings the picture out as bright as it gets */
const BRIGHT = 40;

/** One of her pictures for each part of the song, spread over all she has */
const picsFor = (id: string, song: Tiles) => song.parts.map((_, k) => GIRL_ART[id][Math.floor((k * GIRL_ART[id].length) / song.parts.length)]);

/** A tile. The spots on the line are the same, dark until you press them. */
const Face = memo(function Face({ lane, w, h, off, lost }: { lane: number; w: number; h: number; off?: boolean; lost?: boolean }) {
  const { icon, color } = LANE[lane];
  return (
    <View style={[stickerSm, { width: w, height: h, borderRadius: 12, borderWidth: 3, backgroundColor: lost ? '#6b6485' : off ? S.dark : color, alignItems: 'center', justifyContent: 'center' }]}>
      <Icon name={icon} size={h * 0.56} color={off ? color : '#fff'} fill={off ? color : '#fff'} shadow={false} />
    </View>
  );
});

/** The way of a long one, from its start (bottom) to its end */
const Trail = memo(function Trail({ n, beat, lw, u, lost }: { n: Tile; beat: number; lw: number; u: number; lost: boolean }) {
  const tall = (n.hold / beat) * FALL * u;
  const pad = 30 * u;
  const steps = Math.max(1, Math.ceil((n.hold / beat) * 8));
  const d = Array.from({ length: n.path.length ? steps + 1 : 2 }, (_, i) => {
    const k = i / (n.path.length ? steps : 1);
    return `${i ? 'L' : 'M'}${((laneAt(n, n.t + n.hold * k) + 0.5) * lw).toFixed(1)} ${(pad + tall * (1 - k)).toFixed(1)}`;
  }).join('');
  const w = lw * 0.4;
  return (
    <Svg width={lw * LANES} height={tall + pad * 2} style={{ position: 'absolute', left: 0, top: -tall - pad }}>
      {[[w + 11 * u, INK], [w + 6 * u, '#fff'], [w, lost ? '#6b6485' : LANE[n.lane].color]].map(([width, color]) => (
        <Path key={color} d={d} stroke={color as string} strokeWidth={width as number} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
    </Svg>
  );
});

export function FallingTiles({ id, b, onEnd, speed = 1 }: { id: TileSongId; b: Balance; onEnd: (won: boolean, verdict: Verdict) => void; speed?: number }) {
  const cfg = useMemo(() => tileConfig(b), [b]);
  const song = useMemo(() => newTiles(id, speed), [id, speed]);
  const pics = useMemo(() => picsFor(id, song), [id, song]);
  const play = useRef<TilePlay>(null!);
  play.current ??= newTilePlay(tapDelay.known);
  const { width: W } = useWindowDimensions();
  // (the music is made for the game's own song: another one plays without it)
  const music = tilesKey(song) === TILE_MUSIC[id].key && useFeel.getState().music ? TILE_MUSIC[id].file : null;
  const clock = useRef<BeatClock | null>(null);
  const [t, setT] = useState(0);
  /** 0 to 1: how bright the picture is; it follows your streak little by little */
  const light = useRef(0);
  const done = useRef(false);
  const end = useRef(onEnd);
  end.current = onEnd;

  useEffect(() => {
    let raf = 0;
    let alive = true;
    let last = 0;
    let frame = 1 / 60;
    const loop = (at: number) => {
      const now = clock.current!.tick();
      // what's drawn now is seen a frame later: draw it where it will be then (or the tiles run behind the music)
      if (last) frame += (Math.min(0.05, Math.max(0, (at - last) / 1000)) - frame) * 0.1;
      last = at;
      if (passTiles(play.current, song, now, cfg)) wrong();
      tapDelay.known = play.current.delay;
      light.current += (clamp(play.current.streak / BRIGHT) - light.current) * 0.05;
      setT(now + frame);
      if (now > song.end + END_S) {
        const how = verdict(tileScore(play.current, song, cfg), cfg);
        if (!done.current) end.current(how !== 'again', how);
        done.current = true;
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    const away = AppState.addEventListener('change', (s) => s === 'active' && clock.current?.resume());
    preloadPics([...new Set([...pics, CHIBI[id].win!, CHIBI[id].jackpot!, CHIBI[id].bust!])]).then(() => {
      if (!alive) return;
      clock.current = beatClock(music);
      raf = requestAnimationFrame(loop);
    });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      away.remove();
      clock.current?.stop();
      clock.current = null;
    };
  }, [song, cfg, music, id, pics]);

  // every finger on its own (a responder only ever has one)
  const down = (finger: number, x: number, ago: number) => {
    if (!clock.current || done.current) return;
    const before = play.current.stray;
    press(play.current, song, finger, (x / W) * LANES, clock.current.now() - ago, cfg);
    if (play.current.stray !== before) wrong();
    else haptic('tap', null);
  };
  const move = (finger: number, x: number) => slide(play.current, finger, (x / W) * LANES);
  const up = (finger: number, _x: number, ago: number) => {
    if (clock.current && release(play.current, song, finger, clock.current.now() - ago, cfg)) wrong();
  };
  const each = (f: (finger: number, x: number, ago: number) => void) => (e: GestureResponderEvent) => e.nativeEvent.changedTouches.forEach((c) => f(Number(c.identifier), c.pageX, since(c.timestamp)));
  const pointer = (f: (finger: number, x: number, ago: number) => void) => (e: { nativeEvent: { pointerId: number; pageX: number; timeStamp?: number } }) => f(e.nativeEvent.pointerId, e.nativeEvent.pageX, since(e.nativeEvent.timeStamp));
  // (on the web, pointers: a mouse plays too)
  const touch = Platform.OS === 'web' ? { onPointerDown: pointer(down), onPointerMove: pointer(move), onPointerUp: pointer(up), onPointerCancel: pointer(up) } : { onTouchStart: each(down), onTouchMove: each(move), onTouchEnd: each(up), onTouchCancel: each(up) };

  const over = t >= song.end;
  const v = verdict(tileScore(play.current, song, cfg), cfg);
  return (
    <View style={[StyleSheet.absoluteFill, Platform.OS === 'web' && ({ touchAction: 'none', userSelect: 'none' } as object)]} testID="falling-tiles" {...touch}>
      <Board id={id} song={song} play={play.current} t={t} pics={pics} light={light.current} cfg={cfg} />
      {over && <TheEnd {...END[v](id)} age={t - song.end} testID={`beat-${v}`} />}
      {over && <Points points={play.current.points} />}
    </View>
  );
}

/** Seconds since a touch happened: it gets here late when a frame is being drawn. (A phone whose touches count time from somewhere else: 0) */
const since = (stamp?: number) => {
  const ago = (performance.now() - (stamp ?? NaN)) / 1000;
  return ago > 0 && ago < 0.1 ? ago : 0;
};
/** A mistake: heard and felt */
const wrong = () => haptic('error', 'buzz');
const END: Record<Verdict, (id: string) => { src: number; label: string; color: string }> = {
  superb: (id) => ({ src: CHIBI[id].jackpot!, label: tr('Superb!'), color: S.gold }),
  ok: (id) => ({ src: CHIBI[id].win!, label: tr('OK'), color: '#7dff9a' }),
  again: (id) => ({ src: CHIBI[id].bust!, label: tr('Try again'), color: '#cfc6ef' }),
};

function Points({ points }: { points: number }) {
  const { height: H } = useWindowDimensions();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Center y={H / 2 + 165}>
        <OutlinedText style={{ color: '#fff', fontSize: 24, lineHeight: 34 }} stroke={3}>{tr`${bigTotal(points)} points`}</OutlinedText>
      </Center>
    </View>
  );
}

/** the beats between two moments, and which of them start a bar of four */
function beatsSeen(song: Tiles, from: number, to: number) {
  const out: { k: number; t: number; bar: boolean }[] = [];
  for (let k = Math.ceil(from / song.beat); k * song.beat <= Math.min(to, song.end + 0.001); k++) out.push({ k, t: k * song.beat, bar: k % 4 === 0 });
  return out;
}

/** The song at time `t` */
function Board({ id, song, play, t, pics, light, cfg }: { id: string; song: Tiles; play: TilePlay; t: number; pics: number[]; light: number; cfg: TileConfig }) {
  const { width: W, height: H } = useWindowDimensions();
  const u = Math.min(W / 360, H / 700);
  const lw = W / LANES;
  const w = lw - 12 * u;
  const h = TILE * u;
  const line = H * LINE;
  const y = (at: number) => line - ((at - t) / song.beat) * FALL * u;
  const pop = Math.exp(-((((t / song.beat) % 1) + 1) % 1) * 5);
  let part = 0;
  while (part < song.parts.length - 1 && t >= song.parts[part + 1].t) part++;
  const since = part ? t - song.parts[part].t : 9;
  const shown = song.tiles.filter((n) => y(n.t) > -h && y(n.t + n.hold) < H + h);
  // what each lane is doing: a finger on it, and the last tile it got
  const pressed = Object.values(play.fingers).map((x) => Math.floor(x));
  // the last thing you did, or didn't
  let said: { text: string; at: number; color: string } | null = play.stray ? { text: tr('Not now!'), at: play.stray.at, color: S.soft } : null;
  let bad = play.stray?.at ?? -9;
  const got = [-9, -9, -9, -9];
  for (const n of song.tiles) {
    const hit = play.hits[n.id];
    if (!hit) continue;
    if (hit.hit === 'miss') bad = Math.max(bad, hit.at);
    else got[n.lane] = Math.max(got[n.lane], hit.at);
    if (!said || hit.at > said.at) said = { at: hit.at, text: hit.hit === 'perfect' ? tr('Perfect!') : hit.off > 0 ? tr('Late') : tr('Early'), color: hit.hit === 'perfect' ? S.gold : hit.hit === 'ok' ? '#fff' : S.soft };
    const hold = play.holds[n.id];
    if (hold?.how === 'lost') {
      bad = Math.max(bad, hold.at);
      if (hold.at > said.at) said = { at: hold.at, text: tr('Hold it!'), color: S.soft };
    }
  }
  const x2 = times(play.streak, cfg);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* her pictures: the new one comes over the last one */}
      {part > 0 && since < 0.6 && <Pic source={pics[part - 1]} style={StyleSheet.absoluteFill} />}
      <Pic key={part} source={pics[part]} style={[StyleSheet.absoluteFill, { opacity: clamp(since / 0.5) }]} testID={`tiles-pic-${part}`} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#14082a', opacity: 0.66 - 0.4 * light }]} />
      {/* the lanes, lit by what you hit */}
      {LANE.map(({ color }, l) => (
        <View key={l} style={{ position: 'absolute', left: l * lw, top: 0, width: lw, height: H, backgroundColor: l % 2 ? 'rgba(20,10,45,0.16)' : 'rgba(20,10,45,0.34)', borderLeftWidth: l ? 1.5 : 0, borderColor: 'rgba(255,255,255,0.28)' }}>
          <View style={{ position: 'absolute', left: 0, right: 0, top: line - 220 * u, height: 220 * u, backgroundColor: color, opacity: 0.4 * clamp(1 - (t - got[l]) * 3.5) }} />
        </View>
      ))}
      {/* the tempo, as in BeatLane.tsx: a line on each beat, a thicker one where a bar starts */}
      {beatsSeen(song, t - ((H - line) / (FALL * u)) * song.beat, t + (line / (FALL * u)) * song.beat).map((l) => {
        const thick = (l.bar ? 6 : 2.5) * u;
        return <View key={l.k} testID={l.bar ? 'tiles-bar' : 'tiles-beat'} style={{ position: 'absolute', left: 0, right: 0, top: -thick / 2, height: thick, backgroundColor: '#fff', opacity: l.bar ? 0.85 : 0.4, transform: [{ translateY: y(l.t) }] }} />;
      })}
      <View style={{ position: 'absolute', left: 0, right: 0, top: line - 3, height: 6, backgroundColor: '#fff' }} />
      {/* the spots you tap, the same shape as the tiles */}
      {LANE.map((_, l) => {
        const on = pressed.includes(l);
        return (
          <View key={l} style={{ position: 'absolute', left: l * lw + (lw - w) / 2, top: line - h / 2, transform: [{ scale: on ? 1.08 : 1 }] }}>
            <Face lane={l} w={w} h={h} off={!on} />
          </View>
        );
      })}
      {/* the long ones: while you hold one, what's left of it goes into the line */}
      {shown.filter((n) => n.hold).map((n) => {
        const how = play.holds[n.id]?.how;
        if (how === 'done') return null;
        const lost = how === 'lost' || play.hits[n.id]?.hit === 'miss';
        return (
          <View key={n.id} style={{ position: 'absolute', left: 0, top: 0, width: W, height: how === 'on' ? line : H, overflow: 'hidden', opacity: lost ? 0.55 : 1 }}>
            <View style={{ position: 'absolute', left: 0, top: 0, transform: [{ translateY: y(n.t) }] }}>
              <Trail n={n} beat={song.beat} lw={lw} u={u} lost={lost} />
            </View>
          </View>
        );
      })}
      {shown.map((n) => {
        const hit = play.hits[n.id];
        const how = play.holds[n.id]?.how;
        const lost = hit?.hit === 'miss' || how === 'lost';
        const held = how === 'on';
        const age = hit ? t - hit.at : 0;
        const from = held ? 0 : how === 'done' ? t - play.holds[n.id].at : age;
        if (hit && !lost && !held && from > 0.22) return null;
        // one you got stays on the line and bursts; one you hold goes along it
        const burst = hit && !lost && !held ? from / 0.22 : 0;
        const at = lost ? y(n.t) : hit ? line : y(n.t);
        const lane = held || how === 'done' ? laneAt(n, Math.min(t, n.t + n.hold)) : n.lane;
        return (
          <View key={n.id} style={{ position: 'absolute', left: (lw - w) / 2, top: -h / 2, opacity: lost ? 0.6 : 1 - burst, transform: [{ translateX: lane * lw }, { translateY: at }, { scale: held ? 1.1 + 0.06 * pop : 1 + 0.45 * burst }] }}>
            <Face lane={n.lane} w={w} h={h} lost={lost} />
          </View>
        );
      })}
      {/* your streak, your points and what it multiplies them by; she's happy with you, or not */}
      <Center y={H * 0.07}>
        <OutlinedText style={{ color: S.gold, fontSize: 46 * u * (1 + 0.08 * pop * clamp(play.streak)), lineHeight: 60 * u }} stroke={4}>{String(play.streak)}</OutlinedText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 * u }}>
          <OutlinedText style={{ color: '#fff', fontSize: 20 * u, lineHeight: 28 * u }} stroke={3} testID="tiles-points">{bigTotal(play.points)}</OutlinedText>
          {x2 > 1 && (
            <View style={[stickerSm, { backgroundColor: S.pink, borderRadius: 11, paddingHorizontal: 9 }]} testID="tiles-times">
              <Text style={{ fontFamily: FONT.black, color: '#fff', fontSize: 16 * u, lineHeight: 22 * u }}>×{x2}</Text>
            </View>
          )}
        </View>
      </Center>
      <View style={{ position: 'absolute', right: 12 * u, top: H * 0.07, transformOrigin: '50% 100%', transform: [{ scaleX: 1 + 0.05 * pop }, { scaleY: 1 - 0.06 * pop }] }}>
        <Chibi id={id} mood={t - bad < 0.9 ? 'bust' : x2 > 2 ? 'jackpot' : 'win'} height={92 * u} shadow={false} />
      </View>
      {t < song.intro + 8 * song.beat && (
        <Center y={H * 0.245}>
          <View style={[stickerSm, { backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 3, maxWidth: 340 * u }]} testID="tiles-how">
            <Text style={{ fontFamily: FONT.black, color: INK, fontSize: 16.5 * u, lineHeight: 23 * u, textAlign: 'center' }}>{tr('Tap each tile when it gets to its spot')}</Text>
          </View>
        </Center>
      )}
      {song.parts[part].kind === 'holds' && since < 8 * song.beat && (
        <Center y={H * 0.245}>
          <View style={[stickerSm, { backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 3, maxWidth: 340 * u }]} testID="tiles-how-long">
            <Text style={{ fontFamily: FONT.black, color: INK, fontSize: 16.5 * u, lineHeight: 23 * u, textAlign: 'center' }}>{tr('Hold the long ones and follow them')}</Text>
          </View>
        </Center>
      )}
      {said && t - said.at < 0.6 && (
        <Center y={line - 118 * u}>
          <OutlinedText style={{ color: said.color, fontSize: 27 * u * (1 + 0.25 * Math.exp(-(t - said.at) * 14)), lineHeight: 46 * u }} stroke={3}>{said.text}</OutlinedText>
        </Center>
      )}
      {t < song.intro && (
        <Center y={H * 0.36}>
          <OutlinedText style={{ color: '#fff', fontSize: 96 * u * (1 + 0.25 * pop), lineHeight: 130 * u }} stroke={5}>{String(Math.min(4, Math.max(1, Math.ceil((song.intro - t) / song.beat))))}</OutlinedText>
        </Center>
      )}
    </View>
  );
}
