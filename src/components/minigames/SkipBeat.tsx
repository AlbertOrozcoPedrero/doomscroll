/**
 * Never Skip a Beat (after Rhythm Paradise): little scenes on one beat, and the only control is a tap anywhere.
 * Finn throws plates to Freya, Ren's class copies his moves, Kenji counts for Kaede's smash, and a remix of it all.
 * The song and the judging live in beatLogic.ts; this runs its clock and draws it. No sound for now, so the beat is
 * on the screen: everybody bounces on it, the dots at the bottom count it, and what flies lands on it.
 */
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Line, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { FONT, INK, OutlinedText } from '../AnimeText';
import { CHIBI } from '../characterArt.generated';
import { Pic, preloadPics } from '../Pic';
import { S, sticker, stickerSm } from '../Sticker';
import { BeatConfig, beatScore, BeatScene, Hit, newPlay, newSong, passBeat, Phrase, phraseAt, tapBeat, Verdict, verdict } from './beatLogic';
import type { MinigameProps } from './registry';

/** a sprite's square canvas has room round her: this much of it is her height, and this much is under her feet */
const SPRITE = { tall: 0.83, foot: 0.045 };
type Pose = { src: number; sprite?: boolean };
type Poses = Record<string, Pose>;
const chibi = (id: string, mood: keyof (typeof CHIBI)[string]): Pose => ({ src: CHIBI[id][mood]! });
const sprite = (src: number): Pose => ({ src, sprite: true });

const FREYA: Poses = {
  idle: sprite(require('../../../assets/sprites/freya/front-ready.webp')),
  hit: sprite(require('../../../assets/sprites/freya/front-catch.webp')),
  miss: sprite(require('../../../assets/sprites/freya/front-hit.webp')),
};
const FINN: Poses = { idle: chibi('finn', 'hello'), cue: chibi('finn', 'win') };
const REN: Poses = { idle: chibi('ren', 'hello'), cue: chibi('ren', 'win') };
const student = (id: string): Poses => ({ idle: chibi(id, 'hello'), hit: chibi(id, 'win'), miss: chibi(id, 'bust') });
const RIN = student('rin');
const NIA = student('nia');
const KAEDE_CLASS = student('kaede');
const KAEDE: Poses = { idle: chibi('kaede', 'hello'), hit: chibi('kaede', 'excited'), miss: chibi('kaede', 'bust') };
const KENJI: Poses = { idle: chibi('kenji', 'hello'), cue: chibi('kenji', 'win') };
const END: Record<Verdict, { src: number; label: string; color: string }> = {
  superb: { src: CHIBI.freya.jackpot!, label: 'Superb!', color: S.gold },
  ok: { src: CHIBI.freya.win!, label: 'OK', color: '#7dff9a' },
  again: { src: CHIBI.freya.bust!, label: 'Try again', color: '#cfc6ef' },
};
const PICS = [...[FREYA, FINN, REN, RIN, NIA, KAEDE_CLASS, KAEDE, KENJI].flatMap((p) => Object.values(p).map((x) => x.src)), ...Object.values(END).map((e) => e.src)];

/** seconds the verdict stays before the result */
const END_S = 2.2;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

export function SkipBeat({ b, onEnd, config }: MinigameProps & { config?: BeatConfig }) {
  const cfg = config ?? b.playables.skipBeat;
  const song = useMemo(() => newSong(cfg), [cfg]);
  const play = useRef(newPlay());
  const t0 = useRef(0);
  const [t, setT] = useState(0);
  const done = useRef(false);
  const end = useRef(onEnd);
  end.current = onEnd;

  useEffect(() => {
    let raf = 0;
    let alive = true;
    const loop = () => {
      const now = (Date.now() - t0.current) / 1000;
      passBeat(play.current, song, now, cfg);
      setT(now);
      if (now > song.end + END_S) {
        if (!done.current) end.current(verdict(beatScore(play.current, song, cfg), cfg) !== 'again');
        done.current = true;
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    // the clock starts once the pictures are there
    preloadPics(PICS).then(() => {
      if (!alive) return;
      t0.current = Date.now();
      raf = requestAnimationFrame(loop);
    });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [song, cfg]);

  const tap = () => {
    if (t0.current && !done.current) tapBeat(play.current, song, (Date.now() - t0.current) / 1000, cfg);
  };
  const over = t >= song.end;
  return (
    <View style={StyleSheet.absoluteFill} testID="skip-beat" onStartShouldSetResponder={() => true} onResponderGrant={tap}>
      <Stage song={song} hits={play.current.hits} t={t} />
      {over && <TheEnd v={verdict(beatScore(play.current, song, cfg), cfg)} age={t - song.end} />}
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
            <Sign text="REMIX!" color={S.pink} size={26 * u * (1 + 0.12 * pop)} />
          ) : p.demo || !answering ? (
            <Sign text="Watch" color={S.dark} size={19 * u} />
          ) : (
            <Sign text="Your turn!" color={S.pink} size={19 * u * (1 + 0.1 * pop)} />
          )}
        </Center>
      )}
    </View>
  );
}

const Center = ({ y, children }: { y: number; children: ReactNode }) => <View style={{ position: 'absolute', left: 0, right: 0, top: y, alignItems: 'center' }}>{children}</View>;

function Sign({ text, color, size }: { text: string; color: string; size: number }) {
  return (
    <View style={[sticker, { backgroundColor: color, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 3 }]}>
      <OutlinedText style={{ color: '#fff', fontSize: size, lineHeight: size * 1.35 }} stroke={1.5}>
        {text}
      </OutlinedText>
    </View>
  );
}

/** What somebody says, popping in on its beat (`age`: beats since) */
function Say({ text, x, y, age, u, loud }: { text: string; x: number; y: number; age: number; u: number; loud?: boolean }) {
  if (age < 0 || age > 0.95) return null;
  const s = 1 + 0.35 * Math.exp(-age * 7);
  const w = 170 * u;
  return (
    <View style={{ position: 'absolute', left: x - w / 2, top: y, width: w, alignItems: 'center', transform: [{ scale: s }] }}>
      <View style={[stickerSm, { backgroundColor: loud ? S.pink : '#fff', borderRadius: 13, paddingHorizontal: 12, paddingVertical: 2 }]}>
        <Text style={{ fontFamily: FONT.black, color: loud ? '#fff' : INK, fontSize: (loud ? 24 : 20) * u, lineHeight: (loud ? 32 : 27) * u }}>{text}</Text>
      </View>
    </View>
  );
}

/** Somebody standing at (x, y = the floor), `h` tall. Every pose stays mounted, so changing it never blinks. */
function Actor({ poses, pose, x, y, h, sx = 1, sy = 1, rot = 0, lift = 0, flip }: { poses: Poses; pose: string; x: number; y: number; h: number; sx?: number; sy?: number; rot?: number; lift?: number; flip?: boolean }) {
  const box = h * 1.25;
  return (
    <>
      <View style={{ position: 'absolute', left: x - h * 0.27, top: y - h * 0.055, width: h * 0.54, height: h * 0.11, borderRadius: h, backgroundColor: 'rgba(26,14,46,0.32)' }} />
      <View style={{ position: 'absolute', left: x - box / 2, top: y - box - lift, width: box, height: box, transformOrigin: '50% 100%', transform: [{ rotate: `${rot}deg` }, { scaleX: sx * (flip ? -1 : 1) }, { scaleY: sy }] }}>
        {Object.entries(poses).map(([k, q]) => {
          const size = q.sprite ? h / SPRITE.tall : h;
          return <Pic key={k} source={q.src} fit="contain" style={{ position: 'absolute', left: (box - size) / 2, bottom: q.sprite ? -size * SPRITE.foot : 0, width: size, height: size, opacity: k === pose ? 1 : 0 }} />;
        })}
      </View>
    </>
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

function Plate({ x, y, r, color, opacity = 1 }: { x: number; y: number; r: number; color: string; opacity?: number }) {
  return (
    <View style={{ position: 'absolute', left: x - r - 3, top: y - r - 3, opacity }}>
      <Svg width={r * 2 + 6} height={r * 2 + 6}>
        <Circle cx={r + 3} cy={r + 3} r={r} fill={color} stroke={INK} strokeWidth={4} />
        <Circle cx={r + 3} cy={r + 3} r={r * 0.6} fill="none" stroke={INK} strokeWidth={2.5} />
        <Circle cx={r + 3} cy={r + 3} r={r * 0.2} fill={INK} />
      </Svg>
    </View>
  );
}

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
      <Actor poses={FINN} pose={cueing(p, at) ? 'cue' : 'idle'} x={fx} y={floor} h={h} {...bounce(pop)} />
      <Actor poses={FREYA} x={yx} y={floor} h={h} {...me} />
      {notes.map((n, i) => {
        const from = n.beat - 2;
        if (at < from) return null;
        const color = i ? '#5aa9ff' : S.pink;
        const r = 30 * u;
        if (!n.hit) {
          const k = clamp((at - from) / 2);
          return <Plate key={i} r={r} color={color} x={fx + 20 * u + (yx - fx - 20 * u) * k} y={floor - h * 0.75 + (top - floor + h * 0.75) * k - 4 * k * (1 - k) * 170 * u} />;
        }
        if (n.hit === 'miss') return <Plate key={i} r={r} color={color} x={yx + n.age * 90 * u} y={top + 30 * u - 130 * u * n.age + 230 * u * n.age * n.age} opacity={clamp(2.4 - n.age)} />;
        return <Plate key={i} r={r} color={color} x={yx} y={top - me.lift} opacity={clamp((0.95 - n.age) * 6)} />;
      })}
      {p.calls.map((c) => <Say key={c} text="hup!" x={fx} y={floor - h - 52 * u} age={at - c} u={u} />)}
      <Verdicts notes={notes} good="HA!" x={yx} y={top - 92 * u} u={u} />
    </>
  );
}

/** What you say when it goes well (a bit off: smaller) or wrong */
function Verdicts({ notes, good, x, y, u }: { notes: SceneProps['notes']; good: string; x: number; y: number; u: number }) {
  return (
    <>
      {notes.map((n, i) => (n.hit ? <Say key={i} text={n.hit === 'perfect' ? good : n.hit === 'ok' ? 'phew' : 'OW!'} loud={n.hit === 'perfect'} x={x} y={y} age={n.age} u={u} /> : null))}
    </>
  );
}

/** Ren moves on some of four beats; the class does the same on the next four. You're the one in the middle. */
function Copy({ p, at, pop, notes, last, W, H, u }: SceneProps) {
  const floor = H * 0.86;
  const h = 165 * u;
  const me = you(last, pop, 0.7);
  const others = p.notes.some((n) => at >= n && at < n + 0.7) ? 'hit' : 'idle';
  const b = bounce(pop);
  return (
    <>
      <Actor poses={REN} pose={cueing(p, at) ? 'cue' : 'idle'} x={W / 2} y={H * 0.53} h={205 * u} {...b} lift={cueing(p, at) ? 8 * u * pop : 0} />
      {p.calls.map((c, i) => <Say key={c} text={['and one', 'and two', 'and three'][i]} x={W / 2 + (i % 2 ? 78 : -78) * u} y={H * 0.53 - 236 * u} age={at - c} u={u} />)}
      <Actor poses={KAEDE_CLASS} pose={others} x={W / 2 - 116 * u} y={floor - 14 * u} h={h * 0.86} {...b} />
      <Actor poses={NIA} pose={others} x={W / 2 + 116 * u} y={floor - 14 * u} h={h * 0.86} {...b} />
      <Actor poses={RIN} x={W / 2} y={floor} h={h} {...me} />
      <Verdicts notes={notes} good="ha!" x={W / 2} y={floor - h - 50 * u} u={u} />
    </>
  );
}

/** Kenji counts and tosses the ball, Kaede smashes it back on three */
function Rematch({ p, at, pop, notes, last, W, H, u }: SceneProps) {
  const floor = H * 0.85;
  const h = 205 * u;
  const yx = W / 2 - 84 * u;
  const kx = W / 2 + 104 * u;
  const me = you(last, pop);
  const n = notes[0];
  const r = 27 * u;
  const hand = { x: kx - 40 * u, y: floor - h * 0.8 };
  const head = { x: yx + 34 * u, y: floor - h * 1.12 };
  let ball = hand;
  if (n.hit === 'miss') ball = { x: head.x - 20 * u - n.age * 70 * u, y: head.y + 40 * u - 190 * u * n.age + 260 * u * n.age * n.age };
  else if (n.hit) ball = { x: head.x + n.age * 560 * u, y: head.y + n.age * 260 * u };
  else {
    const k = clamp(at / n.beat);
    ball = { x: hand.x + (head.x - hand.x) * k, y: hand.y + (head.y - hand.y) * k - 4 * k * (1 - k) * (n.beat > 2 ? 250 : 170) * u };
  }
  const smashed = n.hit && n.hit !== 'miss' && n.age > 0.1 && n.age < 0.9;
  return (
    <>
      <Actor poses={KENJI} pose={cueing(p, at) ? 'cue' : 'idle'} x={kx} y={floor} h={h} {...bounce(pop)} rot={smashed ? 10 : 0} />
      <Actor poses={KAEDE} x={yx} y={floor} h={h} {...me} />
      {(!n.hit || n.age < 1.6) && (
        <View style={{ position: 'absolute', left: ball.x - r - 3, top: ball.y - r - 3, transform: [{ rotate: `${at * 200}deg` }] }}>
          <Svg width={r * 2 + 6} height={r * 2 + 6} viewBox="-33 -33 66 66">
            <Circle r={30} fill="#fff" stroke={INK} strokeWidth={4} />
            <Path d="M-29 -4 Q0 -16 27 -12 M-20 22 Q-6 0 -10 -28 M8 28 Q4 6 -9 -8 M29 6 Q12 2 2 4" stroke={INK} strokeWidth={3} fill="none" />
          </Svg>
        </View>
      )}
      {p.calls.map((c, i) => <Say key={c} text={['one…', 'two…'][i]} x={kx - 14 * u} y={floor - h - 52 * u} age={(at - c) / (n.beat / 2)} u={u} />)}
      <Verdicts notes={notes} good="SMASH!" x={yx + 10 * u} y={floor - h * 1.5} u={u} />
    </>
  );
}

const SCENE: Record<BeatScene, (p: SceneProps) => ReactNode> = { plates: Plates, copy: Copy, rematch: Rematch };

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
    const floor = scene === 'plates' ? H * 0.76 : scene === 'copy' ? H * 0.6 : H * 0.6;
    const [a, b2, ground] = { plates: ['#ffe07a', '#ffc92e', '#139a5f'], copy: ['#b6f5c4', '#6fd18d', '#e8c48a'], rematch: ['#a6d4ff', '#5aa9ff', '#ff8a3d'] }[scene];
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
        {scene === 'plates' && <Ellipse cx={W / 2} cy={H * 0.84} rx={W * 0.46} ry={H * 0.035} fill="#0c5a3b" opacity={0.45} />}
      </Svg>
    );
  }, [scene, W, H]);
}

/** How it went, like Rhythm Paradise says it */
function TheEnd({ v, age }: { v: Verdict; age: number }) {
  const { width: W, height: H } = useWindowDimensions();
  const u = Math.min(W / 360, H / 700);
  const e = END[v];
  const s = age < 0.12 ? 0.6 + age * 5 : 1 + 0.2 * Math.exp(-(age - 0.12) * 8);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(19,11,42,0.86)', alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none" testID={`beat-${v}`}>
      <Pic source={e.src} fit="contain" style={{ width: 240 * u, height: 240 * u }} />
      <View style={{ transform: [{ scale: s }] }}>
        <OutlinedText style={{ color: e.color, fontSize: 56 * u, lineHeight: 76 * u }} stroke={4}>
          {e.label}
        </OutlinedText>
      </View>
    </View>
  );
}
