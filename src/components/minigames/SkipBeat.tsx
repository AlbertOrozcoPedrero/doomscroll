/**
 * Never Skip a Beat (after Rhythm Paradise): little scenes on one beat, and the only control is a tap anywhere.
 * Finn throws plates to Freya, Ren's class copies his moves, Kenji counts for Kaede's smash, Finn jumps rope, Nia poses
 * for the timer, Kenji hops over what rolls down his treadmill, and a remix of it all.
 * The song and the judging live in beatLogic.ts, the music is made from them (scripts/skip-beat-music.ts) and is the
 * clock (beatMusic.ts); this draws it. The beat is on the screen too, for a phone on silent.
 */
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, useWindowDimensions, View } from 'react-native';
import { haptic } from '../../haptics';
import { useFeel } from '../../state/feel';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Line, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { INK, OutlinedText } from '../AnimeText';
import { CHIBI } from '../characterArt.generated';
import { Pic, preloadPics } from '../Pic';
import { S, stickerSm } from '../Sticker';
import { BeatConfig, beatScore, BeatScene, Hit, newPlay, newSong, passBeat, Phrase, phraseAt, songKey, tapBeat, Verdict, verdict } from './beatLogic';
import { MUSIC_KEY, SKIP_BEAT_MUSIC } from './beatMusic.generated';
import { BeatClock, beatClock } from './beatMusic';
import { Actor, AdProps, Center, Hand, Poses, Say, Sign, sprite, TheEnd, useBoard } from './kit';
import type { MinigameProps } from './registry';
import { tr } from '../../i18n';

const FREYA: Poses = {
  idle: sprite(require('../../../assets/sprites/freya/front-ready.webp')),
  hit: sprite(require('../../../assets/sprites/freya/front-catch.webp')),
  miss: sprite(require('../../../assets/sprites/freya/front-hit.webp')),
};
const FINN: Poses = {
  idle: sprite(require('../../../assets/sprites/finn/stand.webp')),
  wind: sprite(require('../../../assets/sprites/finn/wind.webp')),
  cue: sprite(require('../../../assets/sprites/finn/throw.webp')),
  oops: sprite(require('../../../assets/sprites/finn/cringe.webp')),
};
const REN: Poses = {
  idle: sprite(require('../../../assets/sprites/ren/stand.webp')),
  up: sprite(require('../../../assets/sprites/ren/up.webp')),
  left: sprite(require('../../../assets/sprites/ren/left.webp')),
  right: sprite(require('../../../assets/sprites/ren/right.webp')),
};
/** Ren's moves, in the order he shows them */
const MOVES = ['up', 'left', 'right'];
const RIN: Poses = {
  idle: sprite(require('../../../assets/sprites/rin/stand.webp')),
  up: sprite(require('../../../assets/sprites/rin/up.webp')),
  left: sprite(require('../../../assets/sprites/rin/left.webp')),
  right: sprite(require('../../../assets/sprites/rin/right.webp')),
  hit: sprite(require('../../../assets/sprites/rin/cheer.webp')),
  miss: sprite(require('../../../assets/sprites/rin/wobble.webp')),
};
const NIA: Poses = {
  idle: sprite(require('../../../assets/sprites/nia/stand.webp')),
  up: sprite(require('../../../assets/sprites/nia/up.webp')),
  left: sprite(require('../../../assets/sprites/nia/left.webp')),
  right: sprite(require('../../../assets/sprites/nia/right.webp')),
  hit: sprite(require('../../../assets/sprites/nia/cheer.webp')),
  miss: sprite(require('../../../assets/sprites/nia/wobble.webp')),
};
const KAEDE_CLASS: Poses = {
  idle: sprite(require('../../../assets/sprites/kaede/stand.webp')),
  up: sprite(require('../../../assets/sprites/kaede/up.webp')),
  left: sprite(require('../../../assets/sprites/kaede/left.webp')),
  right: sprite(require('../../../assets/sprites/kaede/right.webp')),
  hit: sprite(require('../../../assets/sprites/kaede/cheer.webp')),
  miss: sprite(require('../../../assets/sprites/kaede/wobble.webp')),
};
const KAEDE: Poses = {
  idle: sprite(require('../../../assets/sprites/kaedeball/ready.webp')),
  jump: sprite(require('../../../assets/sprites/kaedeball/jump.webp')),
  land: sprite(require('../../../assets/sprites/kaedeball/land.webp')),
  hit: sprite(require('../../../assets/sprites/kaedeball/smash.webp')),
  miss: sprite(require('../../../assets/sprites/kaedeball/hit.webp')),
};
const KENJI: Poses = {
  idle: sprite(require('../../../assets/sprites/kenji/stand.webp')),
  cue: sprite(require('../../../assets/sprites/kenji/one.webp')),
  cue2: sprite(require('../../../assets/sprites/kenji/two.webp')),
  wait: sprite(require('../../../assets/sprites/kenji/wait.webp')),
  dodge: sprite(require('../../../assets/sprites/kenji/dodge.webp')),
  laugh: sprite(require('../../../assets/sprites/kenji/laugh.webp')),
};
const JUMPER: Poses = { idle: FINN.idle, hit: sprite(require('../../../assets/sprites/finn/cheer.webp')), miss: FINN.oops };
const RUNNER: Poses = {
  idle: KENJI.idle,
  hit: sprite(require('../../../assets/sprites/kenji/cheer.webp')),
  miss: sprite(require('../../../assets/sprites/kenji/out.webp')),
};
const MODEL: Poses = { idle: NIA.idle, hit: NIA.hit, miss: sprite(require('../../../assets/sprites/nia/shy.webp')) };
const PLATE = [require('../../../assets/sprites/gym/plate-yellow.webp'), require('../../../assets/sprites/gym/plate-blue.webp')];
const BALL = require('../../../assets/sprites/gym/ball.webp');
const END: Record<Verdict, { src: number; label: string; color: string }> = {
  superb: { src: CHIBI.freya.jackpot!, label: tr('Superb!'), color: S.gold },
  ok: { src: CHIBI.freya.win!, label: tr('OK'), color: '#7dff9a' },
  again: { src: CHIBI.freya.bust!, label: tr('Try again'), color: '#cfc6ef' },
};
const PICS = [...[FREYA, FINN, REN, RIN, NIA, KAEDE_CLASS, KAEDE, KENJI, JUMPER, RUNNER, MODEL].flatMap((p) => Object.values(p).map((x) => x.src)), ...Object.values(END).map((e) => e.src), ...PLATE, BALL];

/** seconds the verdict stays before the result */
const END_S = 2.2;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

export function SkipBeat({ b, onEnd, config }: MinigameProps & { config?: BeatConfig }) {
  const cfg = config ?? b.playables.skipBeat;
  const song = useMemo(() => newSong(cfg), [cfg]);
  const play = useRef(newPlay());
  // the music is made for the game's own song: another one plays without it
  const music = songKey(song) === MUSIC_KEY && useFeel.getState().music ? SKIP_BEAT_MUSIC : null;
  const clock = useRef<BeatClock | null>(null);
  const [t, setT] = useState(0);
  const done = useRef(false);
  const end = useRef(onEnd);
  end.current = onEnd;

  useEffect(() => {
    let raf = 0;
    let alive = true;
    const loop = () => {
      const now = clock.current!.tick();
      passBeat(play.current, song, now, cfg);
      setT(now);
      if (now > song.end + END_S) {
        if (!done.current) end.current(verdict(beatScore(play.current, song, cfg), cfg) !== 'again');
        done.current = true;
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    const away = AppState.addEventListener('change', (s) => s === 'active' && clock.current?.resume());
    // the clock starts once the pictures are there
    preloadPics(PICS).then(() => {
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
  }, [song, cfg, music]);

  const tap = () => {
    if (!clock.current || done.current) return;
    tapBeat(play.current, song, clock.current.now(), cfg);
    haptic('tap', null); // (only its music)
  };
  const over = t >= song.end;
  const v = verdict(beatScore(play.current, song, cfg), cfg);
  return (
    <View style={StyleSheet.absoluteFill} testID="skip-beat" onStartShouldSetResponder={() => true} onResponderGrant={tap}>
      <Stage song={song} hits={play.current.hits} t={t} />
      {over && <TheEnd {...END[v]} age={t - song.end} testID={`beat-${v}`} />}
    </View>
  );
}

type Hits = ReturnType<typeof newPlay>['hits'];
interface SceneProps {
  /** the phrase on now, and where we are in it, in beats */
  p: Phrase;
  at: number;
  /** 1 on the beat, gone before the next one */
  pop: number;
  /** its notes: when (in beats) and what happened to them so far (`age`: beats since) */
  notes: { beat: number; hit?: Hit; age: number }[];
  /** the last thing that happened to you in this scene (beats ago) */
  last?: { hit: Hit; age: number };
  W: number;
  H: number;
  u: number;
}

/** The song at time `t` (also a still frame for the minigames screen) */
export function Stage({ song, hits, t }: { song: ReturnType<typeof newSong>; hits: Hits; t: number }) {
  const { width: W, height: H } = useWindowDimensions();
  const u = Math.min(W / 360, H / 700);
  const i = phraseAt(song, t);
  const p = song.phrases[i];
  const at = (t - p.start) / p.beat;
  const pop = Math.exp(-(((at % 1) + 1) % 1) * 5);
  const mine = song.notes.filter((n) => n.phrase === i);
  const notes = mine.map((n) => ({ beat: (n.t - p.start) / p.beat, hit: hits[n.id]?.hit, age: hits[n.id] ? (t - hits[n.id].at) / p.beat : 0 }));
  let last: SceneProps['last'];
  for (const n of song.notes) if (hits[n.id] && song.phrases[n.phrase].scene === p.scene) last = { hit: hits[n.id].hit, age: (t - hits[n.id].at) / p.beat };
  const Scene = SCENE[p.scene];
  const firstOfRemix = p.remix && !song.phrases[i - 1]?.remix;
  const answering = p.scene === 'copy' ? at >= 3.6 : true;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Scenery scene={p.scene} W={W} H={H} />
      <Scene p={p} at={at} pop={pop} notes={notes} last={last} W={W} H={H} u={u} />
      <Dots p={p} at={at} pop={pop} W={W} H={H} u={u} />
      {at < 0 ? (
        <Center y={H * 0.2}>
          <OutlinedText style={{ color: '#fff', fontSize: 96 * u * (1 + 0.25 * pop), lineHeight: 130 * u }} stroke={5}>
            {String(Math.min(4, Math.ceil(-at)))}
          </OutlinedText>
        </Center>
      ) : (
        <Center y={H * 0.09}>
          {firstOfRemix || (p.remix && at < 1.5) ? (
            <Sign text={tr('REMIX!')} color={S.pink} size={26 * u * (1 + 0.12 * pop)} />
          ) : p.demo || !answering ? (
            <Sign text={tr('Watch')} color={S.dark} size={19 * u} />
          ) : (
            <Sign text={tr('Your turn!')} color={S.pink} size={19 * u * (1 + 0.1 * pop)} />
          )}
        </Center>
      )}
    </View>
  );
}

/** How the one you play looks right now */
function you(last: SceneProps['last'], pop: number, hold = 0.9) {
  if (last && last.hit === 'miss' && last.age < 1.3) return { pose: 'miss', rot: 9 * Math.sin(last.age * 14) * Math.exp(-last.age * 3), sx: 1, sy: 1, lift: 0 };
  if (last && last.hit !== 'miss' && last.age < hold) {
    const e = Math.exp(-last.age * 6);
    return { pose: 'hit', rot: last.hit === 'ok' ? 7 * Math.sin(last.age * 18) * e : 0, sx: 1 - 0.12 * e, sy: 1 + 0.16 * e, lift: 22 * Math.sin(clamp(last.age * 1.6) * Math.PI) };
  }
  return { pose: 'idle', rot: 0, sx: 1 + 0.045 * pop, sy: 1 - 0.06 * pop, lift: 0 };
}
const bounce = (pop: number) => ({ sx: 1 + 0.04 * pop, sy: 1 - 0.055 * pop });
/** is this one giving a cue now? (it holds the pose for most of the beat) */
const cueing = (p: Phrase, at: number) => p.calls.some((c) => at >= c && at < c + 0.7);

/** A round thing of the gym, its middle at (x, y) (its sticker has room round it: `mid` is how far down its middle is) */
function Round({ src, mid = 0.632, x, y, r, opacity = 1, rot = 0 }: { src: number; mid?: number; x: number; y: number; r: number; opacity?: number; rot?: number }) {
  const size = r * 3.1;
  return <Pic source={src} fit="contain" style={{ position: 'absolute', left: x - size / 2, top: y - size * mid, width: size, height: size, opacity, transformOrigin: `50% ${mid * 100}%`, transform: [{ rotate: `${rot}deg` }] }} />;
}
const Plate = ({ color, ...p }: { x: number; y: number; r: number; color: number; opacity?: number }) => <Round src={PLATE[color]} {...p} />;

/** Finn throws, Freya catches over her head two beats later */
function Plates({ p, at, pop, notes, last, W, H, u }: SceneProps) {
  const floor = H * 0.83;
  const fx = W / 2 - 98 * u;
  const yx = W / 2 + 82 * u;
  const h = 210 * u;
  const me = you(last, pop);
  const top = floor - h * 1.17;
  return (
    <>
      <Actor poses={FINN} pose={last?.hit === 'miss' && last.age < 0.9 && !cueing(p, at) ? 'oops' : cueing(p, at) ? 'cue' : p.calls.some((c) => at < c && at > c - 0.6) ? 'wind' : 'idle'} x={fx} y={floor} h={h} {...bounce(pop)} />
      <Actor poses={FREYA} x={yx} y={floor} h={h} {...me} />
      {notes.map((n, i) => {
        const from = n.beat - 2;
        if (at < from) return null;
        const color = i ? 1 : 0;
        const r = 30 * u;
        if (!n.hit) {
          const k = clamp((at - from) / 2);
          return <Plate key={i} r={r} color={color} x={fx + 20 * u + (yx - fx - 20 * u) * k} y={floor - h * 0.75 + (top - floor + h * 0.75) * k - 4 * k * (1 - k) * 170 * u} />;
        }
        if (n.hit === 'miss') return <Plate key={i} r={r} color={color} x={yx + n.age * 90 * u} y={top + 30 * u - 130 * u * n.age + 230 * u * n.age * n.age} opacity={clamp(2.4 - n.age)} />;
        return <Plate key={i} r={r} color={color} x={yx} y={top - me.lift} opacity={clamp((0.95 - n.age) * 6)} />;
      })}
      {p.calls.map((c) => <Say key={c} text={tr('hup!')} x={fx} y={floor - h - 52 * u} age={at - c} u={u} />)}
      <Verdicts notes={notes} good={tr('HA!')} x={yx} y={top - 92 * u} u={u} />
    </>
  );
}

/** What you say when it goes well (a bit off: smaller) or wrong */
function Verdicts({ notes, good, x, y, u }: { notes: SceneProps['notes']; good: string; x: number; y: number; u: number }) {
  return (
    <>
      {notes.map((n, i) => (n.hit ? <Say key={i} text={n.hit === 'perfect' ? good : n.hit === 'ok' ? tr('phew') : tr('OW!')} loud={n.hit === 'perfect'} x={x} y={y} age={n.age} u={u} /> : null))}
    </>
  );
}

/** Ren moves on some of four beats; the class does the same on the next four. You're the one in the middle. */
function Copy({ p, at, pop, notes, last, W, H, u }: SceneProps) {
  const floor = H * 0.86;
  const h = 165 * u;
  const me = you(last, pop, 0.7);
  // everybody does Ren's move of that beat
  const move = (l: number[]) => MOVES[l.findIndex((n) => at >= n && at < n + 0.7)] ?? 'idle';
  const others = move(p.notes);
  const mine = notes.reduce((a, n, i) => (n.hit && (a < 0 || n.age < notes[a].age) ? i : a), -1);
  const b = bounce(pop);
  return (
    <>
      <Actor poses={REN} pose={move(p.calls)} x={W / 2} y={H * 0.53} h={205 * u} {...b} lift={cueing(p, at) ? 8 * u * pop : 0} />
      {p.calls.map((c, i) => <Say key={c} text={[tr('and one'), tr('and two'), tr('and three')][i]} x={W / 2 + (i % 2 ? 78 : -78) * u} y={H * 0.53 - 236 * u} age={at - c} u={u} />)}
      <Actor poses={KAEDE_CLASS} pose={others} x={W / 2 - 116 * u} y={floor - 14 * u} h={h * 0.86} {...b} />
      <Actor poses={NIA} pose={others} x={W / 2 + 116 * u} y={floor - 14 * u} h={h * 0.86} {...b} />
      <Actor poses={RIN} x={W / 2} y={floor} h={h} {...me} pose={me.pose === 'hit' ? MOVES[mine] ?? 'hit' : me.pose} />
      <Verdicts notes={notes} good={tr('ha!')} x={W / 2} y={floor - h - 50 * u} u={u} />
    </>
  );
}

/** Kenji counts and tosses the ball, Kaede smashes it back on three */
function Rematch({ p, at, pop, notes, last, W, H, u }: SceneProps) {
  const floor = H * 0.85;
  const h = 205 * u;
  const yx = W / 2 - 84 * u;
  const kx = W / 2 + 104 * u;
  const n = notes[0];
  // she's up in the air just before the ball gets there, hangs until you tap, smashes and lands
  const JUMP = 84 * u;
  const rise = (x: number) => 1 - (1 - clamp((x - n.beat + 0.7) / 0.6)) ** 2;
  const up = !n.hit ? rise(at) : rise(at - n.age) * clamp(1 - (n.age / 0.75) ** 2);
  const base = you(last, pop);
  const me = {
    ...base,
    lift: JUMP * up,
    pose: !n.hit ? (up > 0 ? 'jump' : 'idle') : n.hit === 'miss' ? base.pose : n.age < 0.7 ? 'hit' : n.age < 1.15 ? 'land' : 'idle',
  };
  const r = 27 * u;
  const hand = { x: kx - 40 * u, y: floor - h * 0.8 };
  const head = { x: yx + 34 * u, y: floor - h * 0.98 - JUMP };
  let ball = hand;
  if (n.hit === 'miss') ball = { x: head.x - 20 * u - n.age * 70 * u, y: head.y + 40 * u - 190 * u * n.age + 260 * u * n.age * n.age };
  else if (n.hit) ball = { x: head.x + n.age * 560 * u, y: head.y + n.age * 260 * u };
  else {
    const k = clamp(at / n.beat);
    ball = { x: hand.x + (head.x - hand.x) * k, y: hand.y + (head.y - hand.y) * k - 4 * k * (1 - k) * (n.beat > 2 ? 250 : 170) * u };
  }
  const smashed = n.hit && n.hit !== 'miss' && n.age > 0.1 && n.age < 0.9;
  // one finger, then two; when he counts slowly he stands there grinning in between
  const kenji = smashed ? 'dodge' : n.hit === 'miss' && n.age < 1.2 ? 'laugh' : cueing(p, at) ? (at >= p.calls[1] ? 'cue2' : 'cue') : n.beat > 2 && !n.hit ? 'wait' : 'idle';
  return (
    <>
      <Net x={W / 2 + 8 * u} floor={floor} h={h * 0.98} W={W} H={H} u={u} />
      <Actor poses={KENJI} pose={kenji} x={kx - (smashed ? 12 * u : 0)} y={floor} h={h} {...bounce(pop)} rot={smashed ? 3 : 0} />
      <Actor poses={KAEDE} x={yx} y={floor} h={h} {...me} />
      {(!n.hit || n.age < 1.6) && (
        <Round src={BALL} mid={0.596} x={ball.x} y={ball.y} r={r} rot={at * 200} />
      )}
      {p.calls.map((c, i) => <Say key={c} text={[tr('one…'), tr('two…')][i]} x={kx - 14 * u} y={floor - h - 52 * u} age={(at - c) / (n.beat / 2)} u={u} />)}
      <Verdicts notes={notes} good={tr('SMASH!')} x={yx + 10 * u} y={floor - h * 1.95} u={u} />
    </>
  );
}

/** The net between them, seen a little from the side: two posts, the mesh and its white tape */
function Net({ x, floor, h, W, H, u }: { x: number; floor: number; h: number; W: number; H: number; u: number }) {
  return useMemo(() => {
    // the far post, then the near one
    const a = { x: x - 20 * u, y: floor - 62 * u };
    const b = { x: x + 20 * u, y: floor + 26 * u };
    const low = h * 0.42;
    const at = (k: number, up: number) => `${a.x + (b.x - a.x) * k} ${a.y + (b.y - a.y) * k - up}`;
    let mesh = '';
    for (let i = 1; i < 5; i++) mesh += `M${at(i / 5, low)} L${at(i / 5, h)} `;
    for (let i = 0; i < 7; i++) mesh += `M${at(0, low + ((h - low) * i) / 7)} L${at(1, low + ((h - low) * i) / 7)} `;
    const post = (p: { x: number; y: number }) => (
      <>
        <Line x1={p.x} x2={p.x} y1={p.y} y2={p.y - h - 6 * u} stroke={INK} strokeWidth={13 * u} strokeLinecap="round" />
        <Line x1={p.x} x2={p.x} y1={p.y} y2={p.y - h - 6 * u} stroke="#ffd447" strokeWidth={6 * u} strokeLinecap="round" />
      </>
    );
    return (
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        {post(a)}
        <Path d={`M${at(0, low)} L${at(1, low)} L${at(1, h)} L${at(0, h)} Z`} fill="#fff" opacity={0.35} />
        <Path d={mesh} stroke={INK} strokeWidth={2 * u} fill="none" />
        <Path d={`M${at(0, h)} L${at(1, h)}`} stroke={INK} strokeWidth={14 * u} />
        <Path d={`M${at(0, h)} L${at(1, h)}`} stroke="#fff" strokeWidth={8 * u} />
        {post(b)}
      </Svg>
    );
  }, [x, floor, h, W, H, u]);
}

/** A jump that's already off the floor when you tap */
const hop = (last: SceneProps['last'], high: number) => (last && last.hit !== 'miss' && last.age < 0.62 ? high * Math.sin((0.22 + (last.age / 0.62) * 0.78) * Math.PI) : 0);

/** Rin and Nia turn the rope; it's under Finn's feet on every note */
function Rope({ p, at, pop, notes, last, W, H, u }: SceneProps) {
  const floor = H * 0.84;
  const h = 190 * u;
  const hx = 128 * u;
  const me = you(last, pop, 0.55);
  // one turn from each note to the next (over the bar line it's a slow one)
  const under = [p.notes[p.notes.length - 1] - p.beats, ...p.notes, p.beats + p.notes[0]];
  const i = Math.max(0, under.findIndex((x) => x > at) - 1);
  const turn = clamp((at - under[i]) / (under[i + 1] - under[i])) * Math.PI * 2;
  const hand = { l: W / 2 - hx + 26 * u, r: W / 2 + hx - 26 * u, y: floor - 104 * u - 14 * u * Math.cos(turn) };
  const mid = floor - 104 * u + Math.cos(turn) * 118 * u;
  const d = `M${hand.l} ${hand.y} Q${W / 2} ${2 * mid - hand.y} ${hand.r} ${hand.y}`;
  const rope = (
    <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
      <Path d={d} stroke={INK} strokeWidth={11 * u} fill="none" strokeLinecap="round" />
      <Path d={d} stroke={S.pink} strokeWidth={5.5 * u} fill="none" strokeLinecap="round" />
    </Svg>
  );
  // it goes up behind him and comes down in front
  const front = Math.sin(turn) < 0 || Math.cos(turn) > 0.96;
  return (
    <>
      <Actor poses={RIN} pose="idle" x={W / 2 - hx} y={floor} h={140 * u} {...bounce(pop)} />
      <Actor poses={NIA} pose="idle" x={W / 2 + hx} y={floor} h={140 * u} {...bounce(pop)} />
      {!front && rope}
      <Actor poses={JUMPER} x={W / 2} y={floor} h={h} {...me} lift={hop(last, 46 * u)} />
      {front && rope}
      {p.calls.map((c) => <Say key={c} text={tr('faster!')} loud x={W / 2 + 84 * u} y={floor - 216 * u} age={at - c} u={u} />)}
      <Verdicts notes={notes} good="hop!" x={W / 2} y={floor - h - 100 * u} u={u} />
    </>
  );
}

/** The phone counts, Nia poses on the flash. When it stops counting, you go on in your head. */
function Selfie({ p, at, notes, pop, last, W, H, u }: SceneProps) {
  const floor = H * 0.8;
  const h = 250 * u;
  const n = notes[0];
  const me = you(last, pop, 1);
  const flash = n.hit && n.hit !== 'miss' ? clamp(1 - n.age * 3) : 0;
  const count = p.calls.findIndex((c) => at >= c && at < c + 0.85);
  const pw = 268 * u;
  const top = H * 0.2;
  const ph = H * 0.68;
  return (
    <>
      <View style={[{ position: 'absolute', left: W / 2 - pw / 2, top, width: pw, height: ph, borderRadius: 34 * u, borderWidth: 12 * u, borderColor: S.dark, backgroundColor: '#ffd0ea', overflow: 'hidden' }]}>
        <Svg width={pw} height={ph} style={{ position: 'absolute', left: -12 * u, top: -12 * u }}>
          <Circle cx={pw / 2} cy={ph * 0.48} r={pw * 0.4} fill="#fff" opacity={0.6} />
          <Rect x={0} y={ph * 0.8} width={pw} height={ph * 0.2} fill="#ff9acb" />
          <Path d={`M${pw / 3} 0 V${ph} M${(pw * 2) / 3} 0 V${ph} M0 ${ph / 3} H${pw} M0 ${(ph * 2) / 3} H${pw}`} stroke="#fff" strokeWidth={1.5} opacity={0.7} />
        </Svg>
      </View>
      <Actor poses={MODEL} x={W / 2} y={floor} h={h} {...me} />
      {count >= 0 && (
        <Center y={top + 14 * u}>
          <OutlinedText style={{ color: '#fff', fontSize: 74 * u * (1 + 0.25 * pop), lineHeight: 104 * u }} stroke={4}>
            {String(3 - count)}
          </OutlinedText>
        </Center>
      )}
      <View style={{ position: 'absolute', left: W / 2 - pw / 2, top, width: pw, height: ph, borderRadius: 34 * u, backgroundColor: '#fff', opacity: flash }} />
      <Verdicts notes={notes} good={tr('SLAY!')} x={W / 2} y={top + 30 * u} u={u} />
    </>
  );
}

/** Weights drop on the treadmill and are at Kenji's feet two beats later */
function Tread({ p, at, pop, notes, last, W, H, u }: SceneProps) {
  const belt = H * 0.76;
  const h = 200 * u;
  const kx = W / 2 + 62 * u;
  const from = W / 2 - 138 * u;
  const r = 23 * u;
  const me = you(last, pop, 0.55);
  const step = 26 * u;
  return (
    <>
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Path d={`M${W / 2 + 152 * u} ${belt + 20 * u} L${W / 2 + 166 * u} ${belt - 150 * u} H${W / 2 + 126 * u}`} stroke={INK} strokeWidth={17 * u} strokeLinejoin="round" strokeLinecap="round" fill="none" />
        <Path d={`M${W / 2 + 152 * u} ${belt + 20 * u} L${W / 2 + 166 * u} ${belt - 150 * u} H${W / 2 + 126 * u}`} stroke="#cfd6ea" strokeWidth={9 * u} strokeLinejoin="round" strokeLinecap="round" fill="none" />
        <Rect x={W / 2 - 172 * u} y={belt - 8 * u} width={344 * u} height={42 * u} rx={21 * u} fill="#3b2d63" stroke={INK} strokeWidth={5 * u} />
        {Array.from({ length: 12 }, (_, i) => {
          const x = W / 2 - 156 * u + ((i * step + at * step * 2 + step * 100) % (step * 12));
          return <Line key={i} x1={x} x2={x - 7 * u} y1={belt} y2={belt + 25 * u} stroke="#7a68b8" strokeWidth={4 * u} />;
        })}
      </Svg>
      <Actor poses={RUNNER} x={kx} y={belt + 6 * u} h={h} {...me} lift={hop(last, 62 * u)} />
      {notes.map((n, i) => {
        const x0 = n.beat - 2;
        const go = at - x0;
        if (go < -0.45 || go > 3.2) return null;
        // it falls onto the belt on its beat, then rolls; one he trips on bounces off
        const roll = from + ((kx - from) / 2) * Math.max(0, go);
        const hit = n.hit === 'miss';
        const x = hit ? kx - n.age * 60 * u : roll;
        const y = belt - r - (go < 0 ? 900 * u * go * go : 0) - (hit ? 120 * u * Math.sin(clamp(n.age) * Math.PI) : 0);
        return <Round key={i} src={PLATE[i % 2]} x={x} y={y} r={r} rot={go * 190} opacity={hit ? clamp(1.6 - n.age) : clamp((3.1 - go) * 4)} />;
      })}
      <Verdicts notes={notes} good="hup!" x={kx - 20 * u} y={belt - h - 112 * u} u={u} />
    </>
  );
}

const SCENE: Record<BeatScene, (p: SceneProps) => ReactNode> = { plates: Plates, copy: Copy, rematch: Rematch, rope: Rope, selfie: Selfie, tread: Tread };

/** The beat: four dots a bar. In the class they also show Ren's beats (pink; the beat we're on is gold), so you can read them back on your turn. */
function Dots({ p, at, pop, W, H, u }: Pick<SceneProps, 'p' | 'at' | 'pop' | 'W' | 'H' | 'u'>) {
  const now = ((Math.floor(at) % 4) + 4) % 4;
  return (
    <View style={{ position: 'absolute', left: 0, width: W, top: H * 0.92, flexDirection: 'row', justifyContent: 'center', gap: 15 * u }}>
      {[0, 1, 2, 3].map((i) => {
        const his = p.scene === 'copy' && p.calls.includes(i) && at >= i;
        const d = 24 * u;
        return <View key={i} style={[stickerSm, { width: d, height: d, borderRadius: d, backgroundColor: i === now ? S.gold : his ? S.pink : S.dark }, his && { borderColor: i === now ? S.pink : '#fff' }, { transform: [{ scale: i === now ? 1 + 0.35 * pop : 1 }] }]} />;
      })}
    </View>
  );
}

/** The scenery: flat and simple, one colour a scene */
function Scenery({ scene, W, H }: { scene: BeatScene; W: number; H: number }) {
  return useMemo(() => {
    const floor = scene === 'plates' ? H * 0.76 : scene === 'selfie' ? H * 0.8 : scene === 'tread' ? H * 0.7 : H * 0.6;
    const [a, b2, ground] = { plates: ['#ffe07a', '#ffc92e', '#139a5f'], copy: ['#b6f5c4', '#6fd18d', '#e8c48a'], rematch: ['#a6d4ff', '#5aa9ff', '#ff8a3d'], rope: ['#ffd3a6', '#ff9f6b', '#4fb3a5'], selfie: ['#d9c2ff', '#a98bff', '#7a5fd0'], tread: ['#bff3f0', '#66cfd6', '#8d80bd'] }[scene];
    return (
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`sky-${scene}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={a} />
            <Stop offset="1" stopColor={b2} />
          </LinearGradient>
        </Defs>
        <Rect width={W} height={H} fill={`url(#sky-${scene})`} />
        {scene === 'plates' && <Polygon points={`0,0 ${W},0 0,${H * 0.7}`} fill="#fff" opacity={0.18} />}
        {scene === 'copy' && <Circle cx={W / 2} cy={H * 0.36} r={W * 0.42} fill="#fff" opacity={0.28} />}
        <Rect x={-5} y={floor} width={W + 10} height={H - floor + 5} fill={ground} stroke={INK} strokeWidth={4} />
        {scene === 'copy' && [0.68, 0.77, 0.89].map((y) => <Line key={y} x1={0} x2={W} y1={H * y} y2={H * y} stroke="#c79a5b" strokeWidth={3} />)}
        {scene === 'rematch' && <Line x1={0} x2={W} y1={H * 0.78} y2={H * 0.78} stroke="#fff" strokeWidth={6} />}
        {scene === 'rope' && <Circle cx={W * 0.78} cy={H * 0.24} r={W * 0.16} fill="#fff3c4" opacity={0.8} />}
        {scene === 'tread' && <Polygon points={`${W},0 ${W * 0.35},0 ${W},${H * 0.62}`} fill="#fff" opacity={0.2} />}
        {scene === 'plates' && <Ellipse cx={W / 2} cy={H * 0.84} rx={W * 0.46} ry={H * 0.035} fill="#0c5a3b" opacity={0.45} />}
      </Svg>
    );
  }, [scene, W, H]);
}

/** The ad: the hand taps far too early, and the plate comes down */
export function SkipBeatAd({ b, t, still }: AdProps) {
  const cfg = b.playables.skipBeat;
  const { W, H } = useBoard();
  const song = useMemo(() => newSong(cfg), [cfg]);
  const i = song.phrases.findIndex((p, k) => p.scene === 'plates' && !p.demo && song.notes.some((n) => n.phrase === k));
  const note = song.notes.find((n) => n.phrase === i)!;
  // a frame of it: Freya with the plate she caught
  const at = still ? note.t + 0.12 : Math.max(song.phrases[i].start, note.t - 1.5) + t * 0.95;
  const play = newPlay();
  if (still) {
    passBeat(play, song, note.t - 0.01, cfg);
    tapBeat(play, song, note.t, cfg);
  } else passBeat(play, song, at, cfg);
  return (
    <>
      <Stage song={song} hits={play.hits} t={at} />
      {!still && <Hand x={W / 2} y={H * 0.72} down={t % 0.5 < 0.16} />}
    </>
  );
}
