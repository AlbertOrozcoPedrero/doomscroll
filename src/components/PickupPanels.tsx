/**
 * Picking up the phone, as a manga page: the hand drags it off the table (top left), turns it over (top right), and the
 * phone facing you comes out of the bottom panel, over the whole page (BedroomStage draws that one: it's the game).
 * Each panel starts fast, goes slow with speed lines, and ends fast. Everything follows one clock (`t`, in ms).
 */
import { ReactNode, useMemo } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';
import { INK } from './AnimeText';
import { Pic } from './Pic';
import type { SoundName } from '../sound';

export type Hand = 'girl' | 'boy';
/** The hands, painted: picking the phone up, and losing it (AsleepPanels) */
export const HANDS = {
  girl: { grab: require('../../assets/hands/girl-grab.webp'), turn: require('../../assets/hands/girl-turn.webp'), hold: require('../../assets/hands/girl-hold.webp'), slip: require('../../assets/hands/girl-slip.webp'), empty: require('../../assets/hands/girl-empty.webp') },
  boy: { grab: require('../../assets/hands/boy-grab.webp'), turn: require('../../assets/hands/boy-turn.webp'), hold: require('../../assets/hands/boy-hold.webp'), slip: require('../../assets/hands/boy-slip.webp'), empty: require('../../assets/hands/boy-empty.webp') },
};
/** Where the drawing of the hand holding the phone goes, around its screen (parts of the screen's width and height) */
const HOLD: Record<Hand, { l: number; t: number; w: number; h: number }> = {
  girl: { l: -0.6356, t: -0.2113, w: 2.2756, h: 1.6641 },
  boy: { l: -0.6341, t: -0.2115, w: 2.2705, h: 1.6659 },
};
/** The slice of screen you see while it turns: see-through in the drawing, lit from behind (on a 480 × 320 drawing) */
const SLICE: Record<Hand, string> = { girl: '97,3 144,22 275,252 240,272', boy: '104,7 154,26 258,212 226,231' };

export type Num = Animated.AnimatedInterpolation<number>;
export type Ease = (x: number) => number;
export type Pt = readonly [number, number];
const OUT = Easing.bezier(0.15, 0.9, 0.25, 1);
const IN = Easing.bezier(0.6, 0, 0.9, 0.4);

// a panel's moment: a burst, slow motion, a burst
const BURST = 170;
const SLOW = 820;
const LAST = 190;
const INTO = 330; // the last burst: you fall into the phone
const NEXT = BURST + SLOW + 60;
const T1 = 380; // (before it: the phone buzzes on the table)
const T2 = T1 + NEXT;
/** the phone comes out of its panel */
export const PHONE_AT = T2 + NEXT;
/** …and fills the screen */
export const PICKUP_MS = PHONE_AT + BURST + SLOW + INTO;
/** What's heard, and when */
export const PICKUP_SOUNDS: [number, SoundName][] = [[0, 'buzz'], [T1, 'grab'], [T2, 'flip'], [PHONE_AT, 'comes']];

/** The clock's value along points in time: [ms, value, how it gets there] */
export function track(t: Num, keys: [number, number, Ease?][]) {
  const inputRange = [keys[0][0]];
  const outputRange = [keys[0][1]];
  for (let i = 1; i < keys.length; i++) {
    const [t0, v0] = keys[i - 1];
    const [t1, v1, ease] = keys[i];
    const n = ease ? 8 : 1;
    for (let k = 1; k <= n; k++) {
      inputRange.push(t0 + ((t1 - t0) * k) / n);
      outputRange.push(v0 + (v1 - v0) * (ease ? ease(k / n) : 1));
    }
  }
  return t.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
}
export const lerp = (p: Num, a: number, b: number) => p.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
const turn = (p: Num, a: number, b: number) => p.interpolate({ inputRange: [0, 1], outputRange: [`${a}deg`, `${b}deg`] });
/** 0 → 1 over a panel's moment */
const moment = (t: Num, at: number) => track(t, [[at, 0], [at + BURST, 0.24, OUT], [at + BURST + SLOW, 0.84], [at + BURST + SLOW + LAST, 1, IN]]);

/** The page's units: it's drawn on a 270 × 480 screen */
export const units = (W: number, H: number) => ({ x: W / 270, y: H / 480, m: Math.sqrt((W * H) / (270 * 480)) });

/** The phone facing you: out of the bottom panel, slowly closer, and it fills the screen */
export function pickupPhone(clock: Animated.Value, W: number, H: number) {
  const t = clock as unknown as Num;
  const u = units(W, H);
  const step = track(t, [[PHONE_AT, 0], [PHONE_AT + BURST, 1, OUT], [PHONE_AT + BURST + SLOW, 2], [PICKUP_MS, 3, IN]]);
  const to = (outputRange: number[]) => step.interpolate({ inputRange: [0, 1, 2, 3], outputRange });
  return {
    transform: [
      { translateX: to([10 * u.x, 0, 0, 0]) },
      { translateY: to([400 * u.y, 126 * u.y, 22 * u.y, 0]) },
      { rotate: step.interpolate({ inputRange: [0, 1, 2, 3], outputRange: ['-22deg', '-8deg', '1deg', '0deg'] }) },
      { scale: to([0.34, 0.42, 0.7, 1]) },
    ],
    shown: track(t, [[PHONE_AT - 1, 0], [PHONE_AT, 1]]),
    hand: track(t, [[PICKUP_MS - INTO * 0.45, 1], [PICKUP_MS - INTO * 0.05, 0]]),
  };
}

/** The hand around the phone's screen (W × H) */
export function HoldingHand({ who, W, H }: { who: Hand; W: number; H: number }) {
  const m = HOLD[who];
  return <Pic source={HANDS[who].hold} fit="fill" style={{ position: 'absolute', left: m.l * W, top: m.t * H, width: m.w * W, height: m.h * H }} />;
}

/** What's inside a shape drawn clockwise: every edge cuts off what's outside of it (a W × H layer in there) */
export function Cut({ poly, W, H, children }: { poly: Pt[]; W: number; H: number; children: ReactNode }) {
  const L = H * 2.6;
  return poly.reduceRight<ReactNode>((inside, [px, py], i) => {
    const [qx, qy] = poly[(i + 1) % poly.length];
    const a = Math.atan2(qy - py, qx - px);
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    // the middle of a big square lying along the edge, on its inner side
    const cx = (px + qx) / 2 - (sin * L) / 2;
    const cy = (py + qy) / 2 + (cos * L) / 2;
    const [dx, dy] = [W / 2 - cx, H / 2 - cy];
    return (
      <View style={{ position: 'absolute', left: cx - L / 2, top: cy - L / 2, width: L, height: L, overflow: 'hidden', transform: [{ rotate: `${a}rad` }] }}>
        <View style={{ position: 'absolute', left: L / 2 + dx * cos + dy * sin - W / 2, top: L / 2 - dx * sin + dy * cos - H / 2, width: W, height: H, transform: [{ rotate: `${-a}rad` }] }}>{inside}</View>
      </View>
    );
  }, children) as React.ReactElement;
}

/** A panel: it slams in from (dx, dy) (none: it fades in), and once its moment is over (`rest`) it steps back (`black`: it goes all black) */
export function Panel({ t, at, poly, from, rest, black, W, H, children }: { t: Num; at: number; poly: Pt[]; from?: Pt; rest?: number; black?: boolean; W: number; H: number; children: ReactNode }) {
  const p = track(t, [[at, 0], [at + (from ? 150 : 420), 1, OUT]]);
  const pad = 8;
  const [x0, y0] = [Math.min(...poly.map((q) => q[0])) - pad, Math.min(...poly.map((q) => q[1])) - pad];
  const [w, h] = [Math.max(...poly.map((q) => q[0])) + pad - x0, Math.max(...poly.map((q) => q[1])) + pad - y0];
  const points = poly.map(([x, y]) => `${x - x0},${y - y0}`).join(' ');
  return (
    <Animated.View style={[StyleSheet.absoluteFill, from ? { transform: [{ translateX: lerp(p, from[0], 0) }, { translateY: lerp(p, from[1], 0) }] } : { opacity: p }]}>
      <Cut poly={poly} W={W} H={H}>
        {children}
        {rest !== undefined && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: black ? '#000' : '#0b0620', opacity: track(t, [[rest, 0], [rest + (black ? 420 : 260), black ? 1 : 0.5]]) }]} />}
      </Cut>
      <Svg width={w} height={h} style={{ position: 'absolute', left: x0, top: y0 }}>
        <Polygon points={points} fill="none" stroke={INK} strokeWidth={12} strokeLinejoin="round" />
        <Polygon points={points} fill="none" stroke="#fff" strokeWidth={5.5} strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
}

const FRAME = 60;
/** always the same "random" numbers: the lines are drawn once */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/**
 * Speed lines around (x, y), only while it's slow. One drawing, flipped every 60 ms so it flickers.
 * `gap`: they all run to the middle and stop this far from it. None: they run along `angle`.
 */
export function SpeedLines({ t, at, ms = SLOW + 60, x, y, w, h, gap, angle = 0, n, opacity = 0.9 }: { t: Num; at: number; ms?: number; x: number; y: number; w: number; h: number; gap?: number; angle?: number; n: number; opacity?: number }) {
  const d = useMemo(() => {
    const r = dice(77);
    let s = '';
    for (let i = 0; i < n; i++) {
      if (gap !== undefined) {
        const a = ((i + r() * 0.8) / n) * Math.PI * 2;
        const half = 0.01 + r() * 0.03;
        const p = (b: number, k: number) => `${(w / 2 + Math.cos(b) * k).toFixed(1)} ${(h / 2 + Math.sin(b) * k * 1.25).toFixed(1)}`;
        s += `M${p(a - half, w + h)}L${p(a + half, w + h)}L${p(a, gap * (1 + r() * 0.55))}Z`;
      } else {
        const len = w * (0.25 + r() * 0.5);
        const [u, v, thick] = [r() * w * 1.2 - w * 0.1 - len / 2, r() * h, 1 + r() * 3];
        s += `M${u.toFixed(1)} ${v.toFixed(1)}L${(u + len).toFixed(1)} ${(v - thick).toFixed(1)}L${(u + len).toFixed(1)} ${(v + thick).toFixed(1)}Z`;
      }
    }
    return s;
  }, [w, h, gap, n]);
  const flip = (sign: (frame: number) => number) => {
    const keys: [number, number][] = [[at, sign(0)]];
    for (let f = 1; f * FRAME < ms; f++) keys.push([at + f * FRAME - 1, sign(f - 1)], [at + f * FRAME, sign(f)]);
    return track(t, keys);
  };
  return (
    <Animated.View
      style={{
        position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h,
        opacity: track(t, [[at, 0], [at + ms * 0.08, opacity], [at + ms * 0.86, opacity], [at + ms, 0]]),
        transform: [{ rotate: `${angle}deg` }, { scaleX: gap === undefined ? 1 : flip((f) => (f % 2 ? -1 : 1)) }, { scaleY: flip((f) => ((gap === undefined ? f : f >> 1) % 2 ? -1 : 1)) }],
      }}
    >
      <Svg width={w} height={h}>
        <Path d={d} fill="#fff" />
      </Svg>
    </Animated.View>
  );
}

/** A soft round light (or shadow) around (x, y) */
export function Glow({ id, x, y, w, h = w, stops }: { id: string; x: number; y: number; w: number; h?: number; stops: [number, string, number][] }) {
  return (
    <Svg width={w} height={h} style={{ position: 'absolute', left: x - w / 2, top: y - h / 2 }}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
          {stops.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />)}
        </RadialGradient>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id})`} />
    </Svg>
  );
}
const SCREEN_LIGHT: [number, string, number][] = [[0, '#ffd08a', 1], [0.38, '#ff5fa2', 0.67], [0.65, '#a855f7', 0.33], [1, '#a855f7', 0]];

/** The phone face down on the table: it buzzes, its light leaking out from under it */
function RestingPhone({ t, x, y, w }: { t: Num; x: number; y: number; w: number }) {
  const h = w * 1.9;
  const buzz: [number, number][] = Array.from({ length: 12 }, (_, i) => [(i * T1) / 12, i % 2 ? 1.5 : -1.5]);
  return (
    <Animated.View style={{ position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, opacity: track(t, [[T1 + 60, 1], [T1 + 140, 0]]), transform: [{ translateX: track(t, [...buzz, [T1, 0]]) }, { scaleY: 0.5 }, { rotate: '-24deg' }] }}>
      <Animated.View style={{ opacity: track(t, [[0, 0], [T1 * 0.3, 1], [T1 * 0.6, 0.4], [T1, 1]]) }}>
        <Glow id="pickup-leak" x={w / 2} y={h / 2} w={w * 3.4} h={h * 2.4} stops={[[0, '#ff5fa2', 1], [0.45, '#ff5fa2', 0.75], [0.7, '#a855f7', 0.35], [1, '#a855f7', 0]]} />
      </Animated.View>
      <View style={[StyleSheet.absoluteFill, { borderRadius: w * 0.17, backgroundColor: '#17171e', borderWidth: 1, borderColor: '#4a4a60' }]}>
        <View style={{ position: 'absolute', left: w * 0.08, top: w * 0.08, width: w * 0.3, height: w * 0.44, borderRadius: w * 0.1, backgroundColor: '#08080c', borderWidth: 1, borderColor: '#4a4a60' }} />
      </View>
    </Animated.View>
  );
}

/** The place, `z` times closer, with one spot of it (`of`) at (x, y) */
export function CloseUp({ z, x, y, of, W, H, children }: { z: number; x: number; y: number; of: { x: number; y: number }; W: number; H: number; children: ReactNode }) {
  return <View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transform: [{ translateX: x - W / 2 - z * (of.x - W / 2) }, { translateY: y - H / 2 - z * (of.y - H / 2) }, { scale: z }] }}>{children}</View>;
}

interface Props {
  t: Animated.Value;
  W: number;
  H: number;
  who: Hand;
  /** Where the phone lies, on the screen (flat on a table seen from the side), and how wide */
  rest: { x: number; y: number; w: number };
  /** Draws the place, still: it's the panels' background too */
  scene: () => ReactNode;
}

/** The page, with its place behind it. It stays while the phone comes out over it, and falls away as you go in. */
export function PickupPanels({ t: clock, W, H, who, rest, scene }: Props) {
  const t = clock as unknown as Num;
  const u = units(W, H);
  const pt = (x: number, y: number): Pt => [x * u.x, y * u.y];
  const A = [pt(7, 7), pt(139, 7), pt(120, 228), pt(7, 240)];
  const B = [pt(149, 7), pt(263, 7), pt(263, 214), pt(130, 227)];
  const C = [pt(7, 250), pt(263, 224), pt(263, 473), pt(7, 473)];
  const grab = moment(t, T1);
  const wrist = moment(t, T2);
  const late = (lag: number) => grab.interpolate({ inputRange: [0, lag, 1], outputRange: [0, 0, 1 - lag] });
  const closeUp = (z: number, x: number, y: number) => <CloseUp z={z} x={x} y={y} of={rest} W={W} H={H}>{scene()}</CloseUp>;
  const shade = (opacity: number) => <View style={[StyleSheet.absoluteFill, { backgroundColor: '#05030d', opacity }]} />;

  // 1: the hand drags it off the table, down towards you
  const [gx, gy] = pt(70, 122);
  const gw = 232 * u.m;
  const drag = (p: Num) => [
    { translateX: lerp(p, -46 * u.m, 32 * u.m) },
    { translateY: lerp(p, -32 * u.m, 24 * u.m) },
    { rotate: turn(p, -9, 5) },
    { scale: lerp(p, 0.88, 1.08) },
  ];
  const grabPic = { position: 'absolute' as const, left: gx - gw * 0.42, top: gy - gw * 0.27, width: gw, height: (gw * 2) / 3 };
  // 2: the wrist turns, and the screen's light opens up on you
  const [wx, wy] = pt(194, 128);
  const ww = 285 * u.m;
  const light = 420 * u.m;
  // 3: the phone facing you (BedroomStage): here, only its light
  const [cx, cy] = pt(135, 362);

  const shakes: [number, number][] = [T1, T2, PHONE_AT].flatMap((at, i): [number, number][] => {
    const a = i === 2 ? 6 : 4;
    return [[at + 130, 0], [at + 175, -a], [at + 225, a * 0.8], [at + 270, -a * 0.4], [at + 320, 0]];
  });
  const shake = track(t, shakes);
  const away = PHONE_AT + BURST + SLOW;
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none" testID="pickup">
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: shake }, { translateY: lerp(shake, 0, -0.6) }, { scale: track(t, [[PHONE_AT, 1], [away, 0.95], [PICKUP_MS, 0.8, IN]]) }] }]}>
        {scene()}
        <RestingPhone t={t} {...rest} />
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#05030d', opacity: track(t, [[T1 - 50, 0], [T1 + 150, 0.6]]) }]} />

        <Panel t={t} at={T1} poly={A} from={[-170 * u.x, -60 * u.y]} rest={T2} W={W} H={H}>
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: lerp(grab, 0, -18 * u.m) }, { translateY: lerp(grab, 0, -11 * u.m) }, { scale: lerp(grab, 1, 1.05) }] }]}>{closeUp(8, gx, gy)}</Animated.View>
          {shade(0.27)}
          <SpeedLines t={t} at={T1 + BURST - 40} x={gx} y={gy} w={340 * u.m} h={340 * u.m} angle={34} n={40} opacity={0.75} />
          {/* where it was a moment ago */}
          {[[0.2, 0.16], [0.1, 0.3]].map(([lag, o]) => (
            <Animated.View key={lag} style={[StyleSheet.absoluteFill, { opacity: track(t, [[T1, 0], [T1 + 200, o], [T1 + 800, o], [T1 + BURST + SLOW, 0]]), transform: drag(late(lag)) }]}>
              <Pic source={HANDS[who].grab} style={grabPic} />
            </Animated.View>
          ))}
          <Animated.View style={[StyleSheet.absoluteFill, { transform: drag(grab) }]}>
            <Glow id="pickup-shadow" x={gx} y={gy + gw * 0.11} w={gw * 0.8} h={gw * 0.34} stops={[[0, '#000', 0.75], [0.5, '#000', 0.6], [1, '#000', 0]]} />
            <Pic source={HANDS[who].grab} style={grabPic} />
          </Animated.View>
        </Panel>

        <Panel t={t} at={T2} poly={B} from={[170 * u.x, -60 * u.y]} rest={PHONE_AT} W={W} H={H}>
          {closeUp(2.2, wx, wy)}
          {shade(0.6)}
          <Animated.View style={{ position: 'absolute', left: wx - light / 2, top: wy - light / 2, transform: [{ scale: lerp(wrist, 0.35, 1.15) }] }}>
            <Glow id="pickup-light" x={light / 2} y={light / 2} w={light} stops={SCREEN_LIGHT} />
          </Animated.View>
          <SpeedLines t={t} at={T2 + BURST - 40} x={wx} y={wy} w={190 * u.x} h={270 * u.y} gap={ww * 0.2} n={64} />
          {/* (its own layer: a phone would cut a view turned in 3D with the ones behind it) */}
          <View style={StyleSheet.absoluteFill} collapsable={false}>
            <Animated.View style={{ position: 'absolute', left: wx - ww, top: wy - ww, width: ww * 2, height: ww * 2, transform: [{ perspective: 700 * u.m }, { rotate: turn(wrist, -42, 10) }, { rotateY: turn(wrist, 66, 0) }, { scale: lerp(wrist, 0.84, 1.08) }] }}>
              <Svg viewBox="0 0 480 320" width={ww} height={(ww * 2) / 3} style={{ position: 'absolute', left: ww * 0.64, top: ww * 0.6 }}>
                <Defs>
                  <LinearGradient id="pickup-slice" x1="0" y1="0" x2="0.6" y2="1">
                    <Stop offset={0} stopColor="#fff" />
                    <Stop offset={0.45} stopColor="#ffd9a8" />
                    <Stop offset={1} stopColor="#ff7fb0" />
                  </LinearGradient>
                </Defs>
                <Polygon points={SLICE[who]} fill="url(#pickup-slice)" />
              </Svg>
              <Pic source={HANDS[who].turn} style={{ position: 'absolute', left: ww * 0.64, top: ww * 0.6, width: ww, height: (ww * 2) / 3 }} />
            </Animated.View>
          </View>
        </Panel>

        <Panel t={t} at={PHONE_AT} poly={C} from={[0, 300 * u.y]} W={W} H={H}>
          {scene()}
          {shade(0.5)}
          <Glow id="pickup-face" x={cx} y={cy} w={520 * u.m} stops={[[0, '#ffb36b', 0.8], [0.4, '#ff5fa2', 0.53], [1, '#ff5fa2', 0]]} />
          <SpeedLines t={t} at={PHONE_AT + BURST - 40} x={cx} y={cy} w={W} h={270 * u.y} gap={96 * u.m} n={60} />
        </Panel>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: track(t, [[PHONE_AT, 0], [away, 0.3], [PICKUP_MS, 0.75, IN]]) }]} />
      {/* it's out of its panel: the lines run over the whole page */}
      <SpeedLines t={t} at={PHONE_AT + BURST + 120} ms={SLOW + INTO - 160} x={W / 2} y={262 * u.y} w={W} h={H * 1.1} gap={170 * u.m} n={40} opacity={0.6} />
    </View>
  );
}
