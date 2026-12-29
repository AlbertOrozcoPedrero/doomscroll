/**
 * Bath Time (after the "clean it" ads): Sol washes three muddy dogs. Rub the mud off with the sponge; when the dog trembles,
 * let go before it shakes. Rules: bathLogic.ts.
 */
import { ReactNode, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { haptic } from '../../haptics';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { rngFor } from '../../game/rng';
import { INK } from '../AnimeText';
import { CHIBI } from '../characterArt.generated';
import { Pic } from '../Pic';
import { Bath, DOG, DOG_X, DOG_Y, IN_S, newBath, OUT_S, SHAKE_S, SPOTS, squirm, stepBath, touch } from './bathLogic';
import { Actor, AdProps, Board, chibi, Ground, Hand, Hud, picsOf, Poses, Say, sprite, starOf, TheEnd, useBoard, useLoop } from './kit';
import type { MinigameProps } from './registry';
import { tr } from '../../i18n';

const SOL: Poses = {
  idle: sprite(require('../../../assets/sprites/sol/stand.webp')),
  left: sprite(require('../../../assets/sprites/sol/left.webp')),
  right: sprite(require('../../../assets/sprites/sol/right.webp')),
  worried: sprite(require('../../../assets/sprites/sol/worried.webp')),
  soaked: sprite(require('../../../assets/sprites/sol/yank.webp')),
  win: sprite(require('../../../assets/sprites/sol/cheer.webp')),
  lose: sprite(require('../../../assets/sprites/sol/rest.webp')),
};
const SILAS: Poses = {
  idle: sprite(require('../../../assets/sprites/silas/stand.webp')),
  left: sprite(require('../../../assets/sprites/silas/left.webp')),
  right: sprite(require('../../../assets/sprites/silas/right.webp')),
  worried: sprite(require('../../../assets/sprites/silas/worried.webp')),
  soaked: sprite(require('../../../assets/sprites/silas/yank.webp')),
  win: sprite(require('../../../assets/sprites/silas/cheer.webp')),
  lose: sprite(require('../../../assets/sprites/silas/rest.webp')),
};
/** (their sprites, or their chibis if they have none) */
const washer = (id: string): Poses => {
  if (id === 'sol') return SOL;
  if (id === 'silas') return SILAS;
  const hello = chibi(id, 'hello');
  return { idle: hello, left: hello, right: hello, worried: hello, soaked: chibi(id, 'bust'), win: chibi(id, 'win'), lose: chibi(id, 'bust') };
};

const DOGS = [
  { sit: require('../../../assets/sprites/dogsa/pug-sit.webp'), run: require('../../../assets/sprites/dogsa/pug-run.webp') },
  { sit: require('../../../assets/sprites/dogsa/shiba-sit.webp'), run: require('../../../assets/sprites/dogsa/shiba-run.webp') },
  { sit: require('../../../assets/sprites/dogsa/golden-sit.webp'), run: require('../../../assets/sprites/dogsa/golden-run.webp') },
];
const PICS = DOGS.flatMap((d) => [d.sit, d.run]);
const WATER = '#8fdcff';

export function BathTime({ b, onEnd, player }: MinigameProps) {
  const cfg = b.playables.bath;
  const { seed, who } = useMemo(() => ({ seed: Math.random(), who: starOf('sol', player, Math.random()) }), [player]);
  const rng = useMemo(() => rngFor(seed, 'bath'), [seed]);
  const s = useRef<Bath | null>(null);
  s.current ??= newBath(cfg, rng);
  const g = s.current;
  const over = useRef(0);
  const { at } = useBoard();
  useLoop((dt) => {
    if (!g.result) return stepBath(g, dt, cfg, rng);
    over.current += dt;
    if (over.current < 2) return;
    onEnd(g.result === 'won');
    return true;
  }, [...PICS, ...picsOf(washer(who)), CHIBI[who].win!, CHIBI[who].bust!]);
  const left = Math.max(0, cfg.seconds - g.t);
  return (
    <View
      style={StyleSheet.absoluteFill}
      testID="bath-time"
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        haptic('tap');
        touch(g, at(e), cfg);
      }}
      onResponderMove={(e) => touch(g, at(e), cfg)}
      onResponderRelease={() => touch(g, null, cfg)}
      onResponderTerminate={() => touch(g, null, cfg)}
    >
      <Stage s={g} who={who} lives={cfg.maxSoaked} />
      <Hud left={tr`Dog ${g.dog + 1}/${cfg.dogs}`} right={`${Math.ceil(left)} s`} low={left <= 5} testID="bath-dog" />
      {g.result && over.current > 0.7 && <TheEnd src={CHIBI[who][g.result === 'won' ? 'win' : 'bust']!} label={g.result === 'won' ? tr('All clean!') : g.soaked >= cfg.maxSoaked ? tr('Soaked!') : tr('Too muddy!')} color={g.result === 'won' ? '#7dff9a' : '#cfc6ef'} age={over.current - 0.7} />}
    </View>
  );
}

function Stage({ s, who, lives, children }: { s: Bath; who: string; lives: number; children?: ReactNode }) {
  const poses = useMemo(() => washer(who), [who]);
  const wet = s.t - s.soakedAt;
  const rubbing = s.finger && s.mood === 'calm';
  const pose = s.result === 'won' ? 'win' : s.result === 'lost' ? 'lose' : wet < 0.9 ? 'soaked' : s.mood === 'warn' ? 'worried' : rubbing ? (Math.sin(s.t * 12) > 0 ? 'left' : 'right') : 'idle';
  // the dog: hops in from above, squirms, trembles, shakes, hops out clean
  const into = s.mood === 'in' ? 1 - s.age / IN_S : 0;
  const out = s.mood === 'out' ? s.age / OUT_S : 0;
  const x = DOG_X + squirm(s) + out * 330 + (s.mood === 'warn' ? Math.sin(s.t * 70) * 4 : 0);
  const y = DOG_Y - into * into * 520 - Math.sin(out * Math.PI) * 190;
  const rot = s.mood === 'shake' ? Math.sin(s.age * 48) * 13 * (1 - s.age / SHAKE_S) : s.mood === 'warn' ? Math.sin(s.t * 62) * 2 : squirm(s) * 0.12;
  const running = s.mood === 'out';
  return (
    <Board>
      <Bathroom />
      <Actor poses={poses} pose={pose} x={70} y={572} h={190} rot={rubbing ? Math.sin(s.t * 12) * 2 : 0} />
      <View style={{ position: 'absolute', left: x - DOG / 2, top: y - DOG / 2, width: DOG, height: DOG, transformOrigin: '54% 88%', transform: [{ rotate: `${rot}deg` }] }}>
        {DOGS.map((d, i) =>
          (['sit', 'run'] as const).map((k) => (
            <Pic key={`${i}${k}`} source={d[k]} fit="contain" style={{ position: 'absolute', width: DOG, height: DOG, opacity: i === s.dog && (k === 'run') === running ? 1 : 0 }} />
          )),
        )}
        {!running && <Mud mud={s.mud} />}
      </View>
      <Tub soaked={s.soaked} lives={lives} />
      {s.mood === 'shake' && <Drops k={s.age / SHAKE_S} x={x} />}
      {wet < 0.8 && <Splash k={wet / 0.8} />}
      {s.mood === 'warn' && <Say text="!" x={DOG_X + 118} y={250} age={Math.min(0.9, s.age)} loud />}
      {s.finger && !s.result && <Sponge x={s.finger.x} y={s.finger.y} t={s.t} foam={!!rubbing} />}
      {children}
    </Board>
  );
}

const BLOB = 'M-30 4 Q-38 -16 -18 -22 Q-8 -38 8 -27 Q30 -32 31 -10 Q42 6 25 16 Q18 33 0 24 Q-22 32 -30 4 Z';
function Mud({ mud }: { mud: number[] }) {
  return (
    <Svg width={DOG} height={DOG} viewBox={`0 0 ${DOG} ${DOG}`} style={{ position: 'absolute' }}>
      {SPOTS.map(([px, py], i) => {
        const m = mud[i];
        const cx = px * DOG;
        const cy = py * DOG;
        return [
          m > 0 && <Path key={`m${i}`} d={BLOB} fill="#8a5a2e" stroke={INK} strokeWidth={3.5} transform={`translate(${cx} ${cy}) rotate(${i * 67}) scale(${0.45 + 0.55 * m})`} />,
          m > 0 && <Ellipse key={`h${i}`} cx={cx - 6} cy={cy - 8} rx={8 * m} ry={4.5 * m} fill="#b98450" />,
          // foam where it's being rubbed off
          m > 0 && m < 1 && [0, 1, 2].map((k) => <Circle key={`f${i}${k}`} cx={cx + [-20, 18, 4][k]} cy={cy + [9, 12, -21][k]} r={(11 - k * 2) * (0.5 + (1 - m) / 2)} fill="#fff" stroke={INK} strokeWidth={2} />),
        ];
      })}
    </Svg>
  );
}

/** The tub's front, over the dog's paws. The drops on it: how often you got soaked. */
function Tub({ soaked, lives }: { soaked: number; lives: number }) {
  return (
    <Ground>
      {[[84, 12], [112, 17], [146, 13], [178, 19], [214, 15], [250, 19], [284, 14], [312, 17], [336, 11]].map(([x, r]) => (
        <Circle key={x} cx={x} cy={556} r={r} fill="#fff" stroke={INK} strokeWidth={3} />
      ))}
      <Path d="M76 566 H342 L322 660 Q318 676 300 676 H118 Q100 676 96 660 Z" fill="#ff9a4d" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <Rect x={64} y={552} width={290} height={24} rx={12} fill="#ffc08a" stroke={INK} strokeWidth={5} />
      {Array.from({ length: lives }, (_, i) => (
        <Path key={i} d="M0 -17 Q13 0 13 8 A13 13 0 0 1 -13 8 Q-13 0 0 -17 Z" transform={`translate(${209 + (i - (lives - 1) / 2) * 40} 624)`} fill={i < soaked ? '#3fb4f5' : '#d96f26'} stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
      ))}
    </Ground>
  );
}

/** Water flying off a shaking dog */
function Drops({ k, x }: { k: number; x: number }) {
  return (
    <Ground>
      {Array.from({ length: 22 }, (_, i) => {
        const p = (k * 1.6 + (i % 5) * 0.13) % 1;
        const a = (i / 22) * Math.PI * 2;
        const d = 70 + 190 * p;
        return <Circle key={i} cx={x + 16 + Math.cos(a) * d} cy={DOG_Y + 20 + Math.sin(a) * d * 0.9 + 60 * p * p} r={9 * (1 - p) + 2} fill={WATER} stroke={INK} strokeWidth={2.5} />;
      })}
    </Ground>
  );
}

/** You're soaked: water over the whole screen */
function Splash({ k }: { k: number }) {
  return (
    <View style={{ position: 'absolute', left: -200, top: -200, opacity: 1 - k * k }}>
      <Svg width={760} height={1100} viewBox="-200 -200 760 1100">
        {Array.from({ length: 16 }, (_, i) => {
          const x = ((i * 0.618) % 1) * 380 - 10;
          const y = 80 + i * 37 + k * 60;
          const r = 14 + ((i * 7) % 22);
          return <Path key={i} d={`M${x} ${y - r * 1.5}Q${x + r} ${y} ${x + r} ${y + r * 0.4}A${r} ${r} 0 0 1 ${x - r} ${y + r * 0.4}Q${x - r} ${y} ${x} ${y - r * 1.5}Z`} fill={WATER} stroke="#fff" strokeWidth={4} />;
        })}
      </Svg>
    </View>
  );
}

function Sponge({ x, y, t, foam }: { x: number; y: number; t: number; foam: boolean }) {
  return (
    <View style={{ position: 'absolute', left: x - 45, top: y - 40 }}>
      <Svg width={90} height={80} viewBox="0 0 90 80">
        {foam && [0, 1, 2, 3].map((i) => <Circle key={i} cx={[12, 78, 28, 64][i]} cy={[52, 50, 68, 68][i]} r={8 + 3 * Math.sin(t * 15 + i * 2)} fill="#fff" stroke={INK} strokeWidth={2.5} />)}
        <Rect x={14} y={18} width={62} height={42} rx={12} fill="#ffd94a" stroke={INK} strokeWidth={4} />
        {[[28, 31, 4], [46, 45, 5], [61, 31, 3.5], [31, 48, 3]].map(([cx, cy, r]) => (
          <Circle key={cx} cx={cx} cy={cy} r={r} fill="#e0ac1c" />
        ))}
      </Svg>
    </View>
  );
}

function Bathroom() {
  return useMemo(
    () => (
      <Ground>
        <Rect x={-200} y={-200} width={760} height={1100} fill="#a9e2ea" />
        {Array.from({ length: 13 }, (_, i) => (
          <Path key={`v${i}`} d={`M${-180 + i * 60} -200V560`} stroke="#c9f0f4" strokeWidth={4} />
        ))}
        {Array.from({ length: 13 }, (_, i) => (
          <Path key={`h${i}`} d={`M-200 ${-180 + i * 60}H560`} stroke="#c9f0f4" strokeWidth={4} />
        ))}
        <Rect x={-210} y={556} width={780} height={400} fill="#e9d3b4" stroke={INK} strokeWidth={4} />
        <Ellipse cx={209} cy={678} rx={150} ry={14} fill="rgba(26,14,46,0.25)" />
      </Ground>
    ),
    [],
  );
}

/** The ad: the hand keeps scrubbing while the dog trembles, and gets it all in the face */
export function BathAd({ b, t, still }: AdProps) {
  const cfg = b.playables.bath;
  const base = useMemo(() => newBath(cfg, rngFor(3, 'bath-ad')), [cfg]);
  const x = DOG_X + 16 + Math.sin(t * 13) * 46;
  const y = 372 + t * 45;
  const mood = t < 1.5 ? 'calm' : t < 2.1 ? 'warn' : 'shake';
  const frame: Bath = {
    ...base,
    t,
    mood,
    age: mood === 'warn' ? t - 1.5 : mood === 'shake' ? Math.min(SHAKE_S, t - 2.1) : t,
    mud: SPOTS.map((_, i) => Math.max(0, 1 - Math.max(0, t - i * 0.32) * 1.6)),
    finger: { x, y },
    soaked: t < 2.1 ? 0 : 1,
    soakedAt: t < 2.1 ? -9 : 2.1,
  };
  return (
    <Stage s={frame} who="sol" lives={cfg.maxSoaked}>
      {!still && <Hand x={x} y={y + 8} down />}
    </Stage>
  );
}
