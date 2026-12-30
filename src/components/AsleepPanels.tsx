/**
 * Falling asleep, when a run is lost: the same manga page as picking the phone up (PickupPanels), slow and heavy. The phone
 * sinks out of your eyes into the first panel, where you nod off; the grip goes (top right); the hand is empty (bottom), and
 * the phone hangs over the page, and falls on your face in slow motion. A panel goes black as the next one starts. One clock (`t`, in ms).
 */
import { ReactNode } from 'react';
import { Animated, Easing, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { OutlinedText } from './AnimeText';
import { Cut, Ease, Glow, Hand, HANDS, HoldingHand, Num, Panel, Pt, SpeedLines, track, units } from './PickupPanels';
import { Pic } from './Pic';
import type { SoundName } from '../sound';
import { tr } from '../i18n';

const SOFT = Easing.bezier(0.45, 0, 0.3, 1);
const FALL = Easing.bezier(0.7, 0, 1, 0.5);
const OUT = Easing.bezier(0.15, 0.9, 0.25, 1);

/** the phone starts to sink */
const BACK = 300;
/** the grip goes */
const SLIP = 2100;
/** the hand is empty, the phone hangs in the air */
const GONE = 4600;
/** …and falls: a burst, slow motion with speed lines, and it speeds up until it hits (as it came at you when you picked it up) */
const DROP = 5950;
const SLOW = DROP + 170;
const FAST = SLOW + 980;
const HIT = FAST + 300;
export const ASLEEP_MS = HIT + 1300;
/** how long one of these ms really takes: the whole thing plays a bit faster */
export const ASLEEP_PACE = 0.7;
/** What's heard, and when */
export const ASLEEP_SOUNDS: [number, SoundName][] = [[GONE - 200, 'slip'], [DROP, 'fall'], [HIT, 'bonk']];
/** The eyelids along the way: [ms, how open]. Three slow blinks, one for each panel, once the phone is in the first: each closes more than the one before, and opens only a bit, less
 * every time. After the last one they open up (not completely) as the phone falls */
export const ASLEEP_EYES: [number, number][] = [[1100, 1], [1800, 0.3], [2550, 0.68], [3050, 0.68], [3800, 0.19], [4550, 0.6], [5150, 0.6], [5850, 0.12], [6600, 0.8], [7400, 0.84]];

/** The slipping hand's screen, see-through: its corners (parts of the picture) */
const SLIP_SCREEN: Record<Hand, Pt[]> = {
  girl: [[0.1809, 0.1508], [0.5320, 0.1133], [0.6973, 0.6102], [0.3779, 0.6524]],
  boy: [[0.1826, 0.2822], [0.5010, 0.2467], [0.6776, 0.7013], [0.3643, 0.7463]],
};

/** Where the phone is: [ms, x, y, scale, degrees, how it gets there], on a 270 × 480 page */
type Spot = [number, number, number, number, number, Ease?];
const NOD: Spot[] = [[BACK + 700, 68, 104, 0.31, -4, SOFT], [BACK + 1500, 65, 121, 0.31, -10, SOFT], [SLIP + 700, 64, 128, 0.31, -13, SOFT]];
function along(t: Num, W: number, H: number, spots: Spot[]) {
  const u = units(W, H);
  const one = (f: (s: Spot) => number) => track(t, spots.map((s): [number, number, Ease?] => [s[0], f(s), s[5]]));
  return [
    { translateX: one((s) => s[1] * u.x - W / 2) },
    { translateY: one((s) => s[2] * u.y - H / 2) },
    { rotate: one((s) => s[4]).interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) },
    { scale: one((s) => s[3]) },
  ];
}

/** The phone itself (BedroomStage draws it): your whole view, into the first panel; then over the page, and on your face */
export function asleepPhone(clock: Animated.Value, W: number, H: number) {
  const t = clock as unknown as Num;
  const hang: Spot = [GONE - 1, 146, 318, 0.36, -14];
  return {
    transform: along(t, W, H, [
      [0, 135, 240, 1, 0], [BACK, 135, 240, 1, 0], ...NOD.slice(0, 2),
      [GONE - 2, ...(NOD[1].slice(1, 5) as [number, number, number, number])], hang, [GONE + 200, 146, 318, 0.36, -14],
      [GONE + 620, 140, 236, 0.5, 4, OUT], [DROP, 137, 224, 0.52, 13, SOFT], [SLOW, 136, 230, 0.62, 10, OUT], [FAST, 135, 238, 0.82, 3], [HIT, 135, 250, 1.9, -5, FALL],
    ]),
    // (in the first panel a copy of it takes over: it stays in there, behind the frame)
    shown: track(t, [[BACK + 700, 1], [BACK + 900, 0], [GONE, 0], [GONE + 200, 1]]),
  };
}

interface Props {
  t: Animated.Value;
  W: number;
  H: number;
  who: Hand;
  /** The picture on the phone (none: a post without one) */
  feed?: ImageSourcePropType;
  /** Draws the place, still */
  scene: () => ReactNode;
}

export function AsleepPanels({ t: clock, W, H, who, feed, scene }: Props) {
  const t = clock as unknown as Num;
  const u = units(W, H);
  const pt = (x: number, y: number): Pt => [x * u.x, y * u.y];
  const A = [pt(7, 7), pt(139, 7), pt(120, 228), pt(7, 240)];
  const B = [pt(149, 7), pt(263, 7), pt(263, 214), pt(130, 227)];
  const C = [pt(7, 250), pt(263, 224), pt(263, 473), pt(7, 473)];
  const shade = (opacity: number) => <View style={[StyleSheet.absoluteFill, { backgroundColor: '#05030d', opacity }]} />;
  /** a tired light */
  const light = (id: string, x: number, y: number, r: number, opacity: number) => (
    <Glow id={id} x={x * u.x} y={y * u.y} w={2 * r * u.m} stops={[[0, '#8b7bff', opacity], [0.45, '#5b3fc4', opacity * 0.67], [1, '#5b3fc4', 0]]} />
  );
  const screen = (style: object) => (feed ? <Pic source={feed} style={style} /> : <View style={[style, { backgroundColor: '#5b3fc4' }]} />);
  const bezel = W * 0.045;
  const deg = (keys: [number, number, Ease?][]) => track(t, keys).interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] });

  // 2: the slipping hand turns around its wrist: a box with the wrist in its middle
  const sh = 215 * u.m;
  const sw = (sh * 2) / 3;
  const [sx, sy] = [200 * u.x - sw * 0.46, 112 * u.y - sh * 0.42];
  const corners = SLIP_SCREEN[who].map(([x, y]): Pt => [x * sw, y * sh]);
  const mid = [0, 1].map((k) => corners.reduce((a, c) => a + c[k], 0) / 4);
  const [tl, tr, br, bl] = corners;
  const tilt = Math.atan2(bl[0] - tl[0] + br[0] - tr[0], bl[1] - tl[1] + br[1] - tr[1]);
  const [fw, fh] = [Math.hypot(tr[0] - tl[0], tr[1] - tl[1]) * 1.12, Math.hypot(bl[0] - tl[0], bl[1] - tl[1]) * 1.08];
  // 3: the empty hand, the same way
  const eh = 330 * u.m;
  const ew = (eh * 2) / 3;
  const [ex, ey] = [142 * u.x - ew / 2, 372 * u.y - eh / 2];

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none" testID="asleep">
      {scene()}
      {shade(0.65)}

      <Panel t={t} at={-420} poly={A} rest={SLIP} black W={W} H={H}>
        {scene()}
        {shade(0.55)}
        {light('asleep-a', 68, 110, 150, 0.7)}
        <Animated.View style={[StyleSheet.absoluteFill, { transform: along(t, W, H, NOD) }]}>
          <View style={{ position: 'absolute', left: -bezel, top: -bezel, width: W + bezel * 2, height: H + bezel * 2, borderRadius: W * 0.11 + bezel, backgroundColor: '#0d0d12' }} />
          {screen({ position: 'absolute', left: 0, top: 0, width: W, height: H, borderRadius: W * 0.0825 })}
          <HoldingHand who={who} W={W} H={H} />
        </Animated.View>
      </Panel>

      <Panel t={t} at={SLIP} poly={B} rest={GONE} black W={W} H={H}>
        {scene()}
        {shade(0.6)}
        {light('asleep-b', 200, 105, 150, 0.65)}
        <Animated.View
          style={{
            position: 'absolute', left: sx - sw * 0.48, top: sy - sh * 0.25, width: sw * 2, height: sh * 2,
            transform: [
              { translateX: track(t, [[SLIP + 800, 0], [GONE, -5 * u.m, FALL]]) },
              { translateY: track(t, [[SLIP, -10 * u.m], [SLIP + 800, -2 * u.m, SOFT], [GONE, 10 * u.m, FALL]]) },
              { rotate: deg([[SLIP, 9], [SLIP + 800, 3, SOFT], [GONE, -12, FALL]]) },
            ],
          }}
        >
          <View style={{ position: 'absolute', left: sw * 0.48, top: sh * 0.25, width: sw, height: sh }}>
            <Cut poly={corners} W={sw} H={sh}>
              {screen({ position: 'absolute', left: mid[0] - fw / 2, top: mid[1] - fh / 2, width: fw, height: fh, transform: [{ rotate: `${-tilt}rad` }] })}
            </Cut>
            <Pic source={HANDS[who].slip} style={StyleSheet.absoluteFill} />
          </View>
        </Animated.View>
      </Panel>

      <Panel t={t} at={GONE} poly={C} rest={DROP - 180} black W={W} H={H}>
        {scene()}
        {shade(0.6)}
        {light('asleep-c', 140, 345, 210, 0.8)}
        <Animated.View
          style={{
            position: 'absolute', left: ex - ew * 0.45, top: ey - eh * 0.05, width: ew * 2, height: eh * 2,
            transform: [
              { rotate: deg([[GONE, -2], [GONE + 500, 4, OUT], [DROP, 9, SOFT]]) },
              { translateY: track(t, [[GONE, 0], [GONE + 500, 4 * u.m, OUT], [DROP, 16 * u.m, SOFT]]) },
            ],
          }}
        >
          <Pic source={HANDS[who].empty} style={{ position: 'absolute', left: ew * 0.45, top: eh * 0.05, width: ew, height: eh }} />
        </Animated.View>
      </Panel>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#05030d', opacity: track(t, [[GONE + 300, 0], [DROP, 0.5], [HIT, 0.95, FALL]]) }]} />
      <SpeedLines t={t} at={SLOW - 40} ms={HIT - SLOW + 40} x={W / 2} y={232 * u.y} w={W} h={H * 1.1} gap={128 * u.m} n={54} />
    </View>
  );
}

/** On your face: a flash, BONK, and it stays black */
export function Bonk({ t: clock, W, H }: { t: Animated.Value; W: number; H: number }) {
  const t = clock as unknown as Num;
  const m = units(W, H).m;
  const size = Math.min(70 * m, W * 0.27);
  const shake = track(t, [[HIT, 0], [HIT + 64, -9], [HIT + 128, 8], [HIT + 192, -5], [HIT + 256, 3], [HIT + 320, 0]]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: track(t, [[HIT + 59, 0], [HIT + 60, 1]]) }]} />
      <Animated.View
        style={[StyleSheet.absoluteFill, {
          alignItems: 'center', justifyContent: 'center',
          opacity: track(t, [[HIT + 30, 0], [HIT + 31, 1], [HIT + 800, 1], [HIT + 1050, 0]]),
          transform: [{ translateX: shake }, { rotate: '-8deg' }, { scale: track(t, [[HIT + 31, 2.2], [HIT + 190, 1, OUT], [HIT + 800, 1.03]]) }],
        }]}
      >
        <OutlinedText style={{ fontSize: size, lineHeight: size * 1.15, color: '#ffd23f', letterSpacing: -1 }} ink="#fff" stroke={5} numberOfLines={1}>{tr('BONK')}</OutlinedText>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#fff', opacity: track(t, [[HIT - 1, 0], [HIT, 1], [HIT + 110, 0]]) }]} />
    </View>
  );
}
