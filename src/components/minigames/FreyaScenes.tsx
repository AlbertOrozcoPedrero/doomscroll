/** Freya's own exercises: push-ups, the medicine ball, squats, box jumps and the shaker, in the gym's room. Finn does them too, always right on the beat, so you see what to do (the box jumps before you; the ball, he passes it) */
import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { tr } from '../../i18n';
import { INK } from '../AnimeText';
import { bounce, clamp, cueing, SceneProps, stumble, Verdicts, You, you } from './beatKit';
import { Actor, Poses, Say, sprite } from './kit';

const FINN: Poses = {
  idle: sprite(require('../../../assets/sprites/finn/stand.webp')),
  wind: sprite(require('../../../assets/sprites/finn/wind.webp')),
  cue: sprite(require('../../../assets/sprites/finn/throw.webp')),
  oops: sprite(require('../../../assets/sprites/finn/cringe.webp')),
};
/**
 * Finn doing the exercises himself.
 * FALLBACK, TO REPLACE: assets/sprites/finngym/ are copies of his other drawings (standing, winding up, cheering, pointing),
 * not of the exercises. His real sheet: scripts/sprites-prompt.md, "finngym". Same file names, so nothing changes here.
 */
const HE = {
  pushup: { low: sprite(require('../../../assets/sprites/finngym/pushup-low.webp')), high: sprite(require('../../../assets/sprites/finngym/pushup-high.webp')) } as Poses,
  bar: { low: sprite(require('../../../assets/sprites/finngym/bar-squat.webp')), high: sprite(require('../../../assets/sprites/finngym/bar-stand.webp')) } as Poses,
  jump: { idle: FINN.idle, ready: sprite(require('../../../assets/sprites/finngym/crouch.webp')), jump: sprite(require('../../../assets/sprites/finngym/jump.webp')), oops: FINN.oops } as Poses,
  shake: { idle: sprite(require('../../../assets/sprites/finngym/shaker-hold.webp')), shake: sprite(require('../../../assets/sprites/finngym/shaker.webp')), flex: sprite(require('../../../assets/sprites/finngym/flex.webp')) } as Poses,
};
const READY = sprite(require('../../../assets/sprites/freya/front-ready.webp'));
const DIZZY = sprite(require('../../../assets/sprites/freya/front-hit.webp'));
const PUSHUP: Poses = { low: sprite(require('../../../assets/sprites/freyagym/pushup-low.webp')), high: sprite(require('../../../assets/sprites/freyagym/pushup-high.webp')) };
const BAR: Poses = { low: sprite(require('../../../assets/sprites/freyagym/bar-squat.webp')), high: sprite(require('../../../assets/sprites/freyagym/bar-stand.webp')) };
const PASS: Poses = { idle: READY, hold: sprite(require('../../../assets/sprites/freyagym/ball-hold.webp')), hit: sprite(require('../../../assets/sprites/freyagym/ball-throw.webp')), miss: DIZZY };
const JUMP: Poses = { idle: READY, jump: sprite(require('../../../assets/sprites/freyagym/jump.webp')), miss: DIZZY };
const SHAKE: Poses = { idle: sprite(require('../../../assets/sprites/freyagym/shaker.webp')), flex: sprite(require('../../../assets/sprites/freyagym/flex.webp')), miss: DIZZY };
const pics = (...p: Poses[]) => p.flatMap((x) => Object.values(x).map((q) => q.src));
export const FREYA_PICS = { pushups: pics(PUSHUP, HE.pushup), medball: pics(PASS, FINN), squat: pics(BAR, HE.bar), boxes: pics(JUMP, HE.jump), shaker: pics(SHAKE, HE.shake) };

type GymScene = keyof typeof FREYA_PICS | 'plates';
/** the wall, top and bottom; the floor is always the gym's green */
const WALL: Record<GymScene, [string, string]> = {
  plates: ['#ffe07a', '#ffc92e'],
  pushups: ['#c9f7d6', '#7fdca0'],
  medball: ['#bfe6ff', '#74bdf5'],
  squat: ['#ffd9b0', '#ffa869'],
  boxes: ['#e2d2ff', '#b295fb'],
  shaker: ['#ffd0e6', '#ff93c0'],
};

/** The gym: its mirror, the rack of dumbbells along the wall, a punching bag and the green rubber floor */
export function GymRoom({ scene, W, H }: { scene: GymScene; W: number; H: number }) {
  const u = Math.min(W / 360, H / 700);
  const floor = H * 0.7;
  const rack = { x: W / 2 - 168 * u, w: 210 * u, y: floor - 74 * u };
  const [a, b] = WALL[scene];
  return (
    <Svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <LinearGradient id={`gym-${scene}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={a} />
          <Stop offset="1" stopColor={b} />
        </LinearGradient>
      </Defs>
      <Rect width={W} height={H} fill={`url(#gym-${scene})`} />
      {/* the mirror */}
      <G opacity={0.55}>
        <Rect x={W / 2 - 168 * u} y={H * 0.26} width={336 * u} height={H * 0.27} rx={10 * u} fill="#fff" opacity={0.45} stroke="#fff" strokeWidth={6 * u} />
        {[-70, 52].map((x) => <Polygon key={x} points={`${W / 2 + (x + 40) * u},${H * 0.265} ${W / 2 + (x + 78) * u},${H * 0.265} ${W / 2 + (x - 8) * u},${H * 0.525} ${W / 2 + (x - 46) * u},${H * 0.525}`} fill="#fff" opacity={0.6} />)}
      </G>
      {/* the punching bag */}
      <G opacity={0.5}>
        <Line x1={W / 2 + 122 * u} x2={W / 2 + 122 * u} y1={0} y2={H * 0.36} stroke={INK} strokeWidth={4 * u} />
        <Rect x={W / 2 + 98 * u} y={H * 0.36} width={48 * u} height={124 * u} rx={18 * u} fill="#e5394f" stroke={INK} strokeWidth={4 * u} />
        <Rect x={W / 2 + 98 * u} y={H * 0.36 + 26 * u} width={48 * u} height={12 * u} fill="#fff" />
      </G>
      {/* the rack */}
      <G opacity={0.6}>
        {[0, 36].map((y, row) => (
          <G key={y}>
            <Rect x={rack.x} y={rack.y + (y + 20) * u} width={rack.w} height={8 * u} fill="#4b3a7a" stroke={INK} strokeWidth={2.5 * u} />
            {[0, 1, 2, 3].map((i) => {
              const x = rack.x + (12 + i * 50) * u;
              const c = ['#ffd23f', '#5aa9ff', '#ff8a3d', '#ff6fa5'][(i + row) % 4];
              return (
                <G key={i} stroke={INK} strokeWidth={2.5 * u}>
                  <Rect x={x + 10 * u} y={rack.y + (y + 8) * u} width={18 * u} height={5 * u} fill="#cfd6ea" />
                  <Rect x={x} y={rack.y + (y + 1) * u} width={12 * u} height={19 * u} rx={3 * u} fill={c} />
                  <Rect x={x + 26 * u} y={rack.y + (y + 1) * u} width={12 * u} height={19 * u} rx={3 * u} fill={c} />
                </G>
              );
            })}
          </G>
        ))}
        {[8, 194].map((x) => <Rect key={x} x={rack.x + x * u} y={rack.y + 20 * u} width={8 * u} height={56 * u} fill="#4b3a7a" stroke={INK} strokeWidth={2.5 * u} />)}
      </G>
      <Rect x={-5} y={floor} width={W + 10} height={H - floor + 5} fill="#139a5f" stroke={INK} strokeWidth={4} />
      {[-1.5, -0.5, 0.5, 1.5].map((x) => <Line key={x} x1={W / 2 + x * 90 * u} x2={W / 2 + x * 190 * u} y1={floor + 2} y2={H} stroke="#0c5a3b" strokeWidth={2.5} opacity={0.45} />)}
      <Ellipse cx={W / 2} cy={H * 0.84} rx={W * 0.46} ry={H * 0.035} fill="#0c5a3b" opacity={0.45} />
    </Svg>
  );
}

/** Down on his call and up on your tap: the note she's on now (none: before the first call), and whether she's still down */
function rep(p: SceneProps['p'], notes: SceneProps['notes'], at: number) {
  // (a count of three before one note: down since the first)
  const from = (i: number) => (p.calls.length > p.notes.length ? p.calls[0] : p.calls[i]);
  let i = -1;
  while (i + 1 < notes.length && at >= from(i + 1)) i++;
  const n = notes[i];
  return { n, low: !!n && (!n.hit || n.hit === 'miss'), since: n ? at - from(i) : 0 };
}
/** how she moves with it: she sinks into it, springs out of it, and shakes when she can't get up */
function strain({ n, low, since }: ReturnType<typeof rep>, pop: number, slip: number) {
  if (slip < 1) return { rot: stumble(slip), sx: 1.03, sy: 0.96 };
  if (n?.hit === 'miss') return { rot: 4 * Math.sin(n.age * 30) * Math.exp(-n.age * 2), sx: 1.03, sy: 0.96 };
  if (low) return { rot: 0, sx: 1 + 0.1 * Math.exp(-since * 7), sy: 1 - 0.12 * Math.exp(-since * 7) };
  if (n?.hit) { const e = Math.exp(-n.age * 7); return { rot: n.hit === 'ok' ? 5 * Math.sin(n.age * 18) * e : 0, sx: 1 - 0.09 * e, sy: 1 + 0.15 * e }; }
  return bounce(pop);
}
/** The notes as Finn does them: every one, on its beat */
const his = (p: SceneProps['p'], at: number): SceneProps['notes'] => p.notes.map((beat) => (at >= beat ? { beat, hit: 'perfect' as const, age: at - beat } : { beat, age: 0 }));

/** Down on 1, up on 2; or he counts to three and she waits down there */
export function Pushups({ p, at, pop, notes, slip, W, H, u }: SceneProps) {
  const floor = H * 0.84;
  const h = 268 * u;
  const now = rep(p, notes, at);
  const hold = p.calls.length > p.notes.length;
  const finn = rep(p, his(p, at), at);
  const fx = W / 2 - 62 * u;
  const fy = H * 0.728;
  return (
    <>
      <Actor poses={HE.pushup} pose={finn.low ? 'low' : 'high'} x={fx} y={fy + 14 * u} h={196 * u} {...strain(finn, pop, Infinity)} shadow={false} />
      <Svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Rect x={W / 2 - 146 * u} y={floor - 14 * u} width={300 * u} height={30 * u} rx={15 * u} fill="#5b3fb0" stroke={INK} strokeWidth={4 * u} />
        <Rect x={W / 2 - 134 * u} y={floor - 8 * u} width={276 * u} height={6 * u} rx={3 * u} fill="#fff" opacity={0.25} />
      </Svg>
      {/* (her sheet's push-ups stand a bit higher than the rest) */}
      <Actor poses={PUSHUP} pose={now.low ? 'low' : 'high'} x={W / 2 + 6 * u} y={floor + 21 * u} h={h} {...strain(now, pop, slip)} shadow={false} />
      {p.calls.map((c, i) => <Say key={c} text={hold ? [tr('one…'), tr('two…'), tr('three…')][i] : tr('down!')} x={fx} y={fy - 212 * u} age={at - c} u={u} />)}
      <You x={W / 2 + 6 * u} y={floor + 14 * u} u={u} />
      <Verdicts notes={notes} good={tr('UP!')} x={W / 2 + 84 * u} y={floor - 262 * u} u={u} />
    </>
  );
}

/** Down on the beat, up between two beats, with the bar on her shoulders */
export function Squat({ p, at, pop, notes, slip, W, H, u }: SceneProps) {
  const floor = H * 0.86;
  const now = rep(p, notes, at);
  const finn = rep(p, his(p, at), at);
  const fx = W / 2 - 104 * u;
  const fy = H * 0.735;
  const yx = W / 2 + 56 * u;
  return (
    <>
      <Actor poses={HE.bar} pose={finn.low ? 'low' : 'high'} x={fx} y={fy} h={156 * u} {...strain(finn, pop, Infinity)} />
      <Actor poses={BAR} pose={now.low ? 'low' : 'high'} x={yx} y={floor} h={240 * u} {...strain(now, pop, slip)} />
      {p.calls.map((c) => <Say key={c} text={tr('and down…')} x={fx + 8 * u} y={fy - 208 * u} age={at - c} u={u} />)}
      <You x={yx} y={floor} u={u} />
      <Verdicts notes={notes} good={tr('UP!')} x={yx} y={floor - 306 * u} u={u} />
    </>
  );
}

function Medicine({ x, y, r, rot, opacity = 1 }: { x: number; y: number; r: number; rot: number; opacity?: number }) {
  return (
    <View style={{ position: 'absolute', left: x - r * 1.3, top: y - r * 1.3, width: r * 2.6, height: r * 2.6, opacity, transform: [{ rotate: `${rot}deg` }] }}>
      <Svg width={r * 2.6} height={r * 2.6} viewBox="-26 -26 52 52">
        <Circle r={24} fill="#fff" />
        <Circle r={20.5} fill="#1c6b45" stroke={INK} strokeWidth={3} />
        <Path d="M-19 -6 Q0 6 19 -6 M-8 18.5 Q2 0 -8 -18.5" stroke="#0c3f28" strokeWidth={2.6} fill="none" />
        <Ellipse cx={-7} cy={-10} rx={6} ry={3.5} fill="#7fdca0" opacity={0.8} />
      </Svg>
    </View>
  );
}

/** He passes, it's there on your beat, and she sends it straight back: it's in his hands for his next one */
export function Medball({ p, at, pop, notes, last, W, H, u }: SceneProps) {
  const floor = H * 0.84;
  const h = 208 * u;
  const fx = W / 2 - 104 * u;
  const yx = W / 2 + 90 * u;
  const his = { x: fx + 44 * u, y: floor - h * 0.6 };
  const hers = { x: yx - 58 * u, y: floor - h * 0.5 };
  /** he passes this one fast */
  const quick = (k: number) => p.notes[k] - p.calls[k] < 1;
  let i = -1;
  while (i + 1 < p.calls.length && at >= p.calls[i + 1]) i++;
  const n = notes[i];
  const fly = n ? n.beat - p.calls[i] : 1;
  const fast = !!n && quick(i);
  /** in her hands for a moment before it goes back */
  const HELD = 0.16;
  const arc = (from: typeof his, to: typeof his, k: number) => ({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k - 4 * k * (1 - k) * (fast ? 34 : 86) * u });
  let ball: { x: number; y: number } | null = his;
  if (n && !n.hit) ball = arc(his, hers, clamp((at - p.calls[i]) / fly));
  else if (n?.hit === 'miss') ball = { x: hers.x + 40 * u + n.age * 60 * u, y: hers.y - 60 * u - 170 * u * n.age + 300 * u * n.age * n.age };
  else if (n) ball = n.age < HELD ? null : arc(hers, his, clamp((n.age - HELD) / Math.max(0.2, fly - HELD)));
  const me = you(last, pop, 0.62);
  const finn = last?.hit === 'miss' && last.age < 0.7 && !cueing(p, at) ? 'oops' : cueing(p, at) && at - p.calls[i] < 0.45 ? 'cue' : 'wind';
  return (
    <>
      <Actor poses={FINN} pose={finn} x={fx} y={floor} h={h} {...bounce(pop)} />
      {/* (all drawn facing right: turned round, he's on her left) */}
      <Actor poses={PASS} x={yx} y={floor} h={h} {...me} lift={0} pose={me.pose === 'hit' && last!.age < HELD ? 'hold' : me.pose} flip />
      {ball && <Medicine x={ball.x} y={ball.y} r={24 * u} rot={at * 240} opacity={n?.hit === 'miss' ? clamp(1.8 - n.age) : 1} />}
      {p.calls.map((c, k) => (!quick(k) || !quick(k - 1) ? <Say key={c} text={quick(k) ? tr('faster!') : tr('hup!')} loud={quick(k)} x={fx + (quick(k) ? 34 * u : 0)} y={floor - h - 52 * u} age={at - c} u={u} /> : null))}
      <You x={yx} y={floor} u={u} />
      <Verdicts notes={notes} good={tr('HA!')} x={yx} y={floor - h - 62 * u} u={u} />
    </>
  );
}

/** Where somebody who jumps up the boxes is. `jumps`: beats since each jump; `home`: 0 to 1, their leap back to the floor from the last box */
function climb(spots: { x: number; y: number }[], jumps: number[], home: number, u: number) {
  const back = home > 0 && jumps.length === spots.length - 1;
  const i = jumps.length;
  const age = i ? jumps[i - 1] : 1;
  const k = back ? home : clamp(age / 0.42);
  const from = spots[back ? i : Math.max(0, i - 1)];
  const to = spots[back ? 0 : i];
  const land = back || !i || k < 1 ? 0 : Math.exp(-(age - 0.42) * 9);
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, k, air: Math.sin(k * Math.PI) * (back ? 70 : 48) * u, sx: 1 + 0.1 * land, sy: 1 - 0.12 * land };
}

/** Three boxes: Finn jumps up them in a rhythm and comes back down, then she does it in the same one */
export function Boxes({ p, at, pop, notes, last, slip, W, H, u }: SceneProps) {
  const floor = H * 0.86;
  const h = 148 * u;
  const w = 74 * u;
  const tops = [0, 1, 2].map((i) => ({ x: W / 2 + (-16 + i * 78) * u, y: floor - (44 + i * 44) * u }));
  const start = { x: W / 2 - 90 * u, y: floor };
  const his0 = { x: W / 2 - 146 * u, y: floor - 26 * u };
  // Finn: on his calls, and back down before it's your turn
  const calls = p.calls.filter((c) => at >= c);
  const off = p.calls[2] + 0.45;
  const he = climb([his0, ...tops], calls.map((c) => at - c), clamp((at - off) / 0.55), u);
  const next = p.calls.find((c) => c > at);
  const down = at >= off + 0.55;
  const finn = he.k < 1 && calls.length && !down ? 'jump' : next !== undefined && next - at < 0.4 ? 'ready' : down && last?.hit === 'miss' && last.age < 0.8 ? 'oops' : 'idle';
  // she: on her taps, and back down as the phrase ends
  let i = -1;
  while (i + 1 < notes.length && notes[i + 1].hit) i++;
  const n = notes[i];
  const she = climb([start, ...tops], notes.slice(0, i + 1).map((x) => x.age), clamp((at - p.beats + 0.5) / 0.5), u);
  const missed = (n?.hit === 'miss' && n.age < 0.9) || slip < 0.8;
  return (
    <>
      <Svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>
        {tops.map(({ x, y }, b) => (
          <G key={b} stroke={INK} strokeWidth={4 * u} strokeLinejoin="round">
            <Rect x={x - w / 2} y={y} width={w} height={floor - y} rx={5 * u} fill={['#ffd23f', '#ff8a3d', '#ff5f8f'][b]} />
            <Rect x={x - w / 2} y={y} width={w} height={13 * u} rx={5 * u} fill="#fff" />
            <Rect x={x - 13 * u} y={y + 24 * u} width={26 * u} height={8 * u} rx={4 * u} fill={INK} strokeWidth={0} opacity={0.55} />
          </G>
        ))}
      </Svg>
      <Actor poses={HE.jump} pose={finn} x={he.x} y={he.y} h={h} sx={he.sx + 0.04 * pop} sy={he.sy - 0.055 * pop} lift={he.air} shadow={he.k === 1} />
      <Actor poses={JUMP} pose={missed ? 'miss' : she.k < 1 ? 'jump' : 'idle'} x={she.x} y={she.y} h={h} sx={she.sx + 0.045 * pop} sy={she.sy - 0.06 * pop} rot={stumble(slip)} lift={missed ? she.air * 0.3 : she.air} shadow={she.k === 1} />
      {p.calls.map((c, b) => <Say key={c} text={[tr('one…'), tr('two…'), tr('three…')][b]} x={tops[b].x} y={tops[b].y - h - 62 * u} age={at - c} u={u} />)}
      <You x={she.x} y={floor} u={u} />
      <Verdicts notes={notes} good={tr('hop!')} x={Math.min(she.x, W - 74 * u)} y={she.y - h - 92 * u} u={u} />
    </>
  );
}

/** Ready, set: shake, shake, shake… and flex */
export function Shaker({ p, at, pop, notes, last, W, H, u }: SceneProps) {
  const floor = H * 0.86;
  const h = 262 * u;
  const yx = W / 2 + 44 * u;
  const fx = W / 2 - 108 * u;
  const fy = H * 0.735;
  const flex = notes[3];
  const me = you(last, pop, 0.7);
  const flexing = flex?.hit && flex.hit !== 'miss';
  // Finn: his shake on now, and his flex
  const done = his(p, at).filter((n) => n.hit);
  const now = done[done.length - 1];
  const flexes = done.length > 3;
  const wave = now && !flexes ? Math.exp(-now.age * 4) : 0;
  // the bottle goes one way and the other
  const shaking = !flexing && last && last.hit !== 'miss' && last.age < 0.7;
  const i = notes.filter((n) => n.hit).length;
  const rot = shaking ? (i % 2 ? 1 : -1) * 11 * Math.cos(last.age * 16) * Math.exp(-last.age * 4) : me.rot;
  const burst = flexing ? clamp(flex.age * 5) : 0;
  return (
    <>
      <Actor poses={HE.shake} pose={flexes ? 'flex' : now && now.age < 0.7 ? 'shake' : 'idle'} x={fx} y={fy} h={168 * u} sx={flexes ? 1 : 1 + 0.04 * pop} sy={flexes ? 1 + 0.16 * Math.exp(-now.age * 6) : 1 - 0.055 * pop} rot={(done.length % 2 ? 1 : -1) * 11 * (now ? Math.cos(now.age * 16) : 0) * wave} />
      {burst > 0 && (
        <Svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>
          <G opacity={clamp(2 - flex.age)}>
            {Array.from({ length: 14 }, (_, r) => {
              const a = (r / 14) * Math.PI * 2 + 0.2;
              const c = { x: yx, y: floor - h * 0.55 };
              const [r1, r2] = [120 * u, (150 + 55 * burst + (r % 2) * 26) * u];
              const side = 0.12;
              return <Polygon key={r} points={`${c.x + Math.cos(a - side) * r1},${c.y + Math.sin(a - side) * r1} ${c.x + Math.cos(a) * r2},${c.y + Math.sin(a) * r2} ${c.x + Math.cos(a + side) * r1},${c.y + Math.sin(a + side) * r1}`} fill="#ffd23f" stroke={INK} strokeWidth={3 * u} strokeLinejoin="round" />;
            })}
          </G>
        </Svg>
      )}
      <Actor poses={SHAKE} x={yx} y={floor} h={h} {...me} lift={flexing ? me.lift : 0} rot={rot} pose={flexing ? 'flex' : me.pose === 'miss' ? 'miss' : 'idle'} />
      {p.calls.map((c, k) => <Say key={c} text={[tr('ready…'), tr('shake it!')][k]} x={fx + 8 * u} y={fy - 218 * u} age={at - c} u={u} />)}
      {flex && <Say text={tr('aaand…')} x={fx + 8 * u} y={fy - 218 * u} age={at - 5} u={u} />}
      <You x={yx} y={floor} u={u} />
      <Verdicts notes={notes} good={[tr('shake!'), tr('shake!'), tr('shake!'), tr('FLEX!')]} x={yx + 10 * u} y={floor - h - 66 * u} u={u} />
    </>
  );
}
