/**
 * Three anime looks for a scoring hand, to pick from in the animation lab (HandScoreLayer plays the timeline;
 * every look shows all of the hand's posts):
 *   A · Band    a tilted band in the hand's colour, white edges and speed lines, sweeps in across the middle;
 *               the cards slide in onto it (they tilt with it), the name slams above it, the maths under it.
 *   B · Panels  the band is cut into manga panels, one slanted panel per post with the face close up (a wider
 *               gap between runs); the name slams across the panels; each panel flashes as it pays.
 *   C · Burst   a gacha pull: light rays spin behind, the cards drop in from above as an even fan (the middle
 *               card in the middle), the name is a sticker stamped on top. The maths line is there from the
 *               start ("X 🧠 × N = R 🧠"): each card's 🧠 flies into X, each like's +1 from its heart into N,
 *               and R follows; the total lands with a ring.
 */
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Polygon } from 'react-native-svg';
import { HAND_NAMES, handRuns, HandScore } from '../game/hands';
import { TYPE_MAP } from '../game/content';
import type { TypeId } from '../game/types';
import { short } from '../theme';
import { Brain, Icon, ICON_COLOR, TypeIcon } from './Icons';
import { FONT, OutlinedText } from './AnimeText';
import { suitColor } from './HandChips';
import { LikeBadge, Thumb } from './HandTracker';
import { HAND_COLOR, layout, LookProps, Moment, Point, useFastHold } from './HandScoreLayer';

const ANIMATE = process.env.NODE_ENV !== 'test';

/** the hand's colours: its first run's category, dark → light */
function handColors(t: TypeId): [string, string] {
  const c = TYPE_MAP[t].colors[0];
  return [c[1] ?? c[0], c[0]];
}
const label = (h: HandScore) => `${HAND_NAMES[h.id].toUpperCase()}!`;

/** a looping 0 → 1 (still in tests) */
function useSpin(ms: number) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!ANIMATE) return;
    // (only ever a transform: it runs on the UI thread on the phone, off the JS thread the scoring uses)
    const a = Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' }));
    a.start();
    return () => a.stop();
  }, [v, ms]);
  return v;
}

// speed lines across a band: [top %, width %, left %, thickness]
const LINES: [number, number, number, number][] = [
  [8, 60, 30, 2], [17, 40, 52, 1], [27, 70, 18, 3], [38, 35, 60, 1], [49, 55, 40, 2], [58, 80, 10, 1], [68, 45, 48, 3], [79, 65, 25, 1], [90, 38, 55, 2],
];
function SpeedLines({ width }: { width: number }) {
  const v = useSpin(520);
  const x = v.interpolate({ inputRange: [0, 1], outputRange: [0, -width * 0.5] });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ translateX: x }] }]}>
      {[0, 1].map((rep) =>
        LINES.map(([top, w, left, th], i) => (
          <View key={`${rep}-${i}`} style={[s.line, { top: `${top}%`, width: `${w * 0.5}%`, left: `${left * 0.5 + rep * 50}%`, height: th }]} />
        )),
      )}
    </Animated.View>
  );
}

/** "82 🧠 ×3 = 246 🧠", on one line */
function MathLine({ m, hand, style }: { m: Moment; hand: HandScore; style?: object }) {
  const { points, multNow, multiplied, stage, mult, total } = m;
  const multScale = mult.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] });
  const totalScale = total.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });
  return (
    <View pointerEvents="none" style={[s.math, { opacity: stage === 'fly' ? 0 : 1 }, style]}>
      {points !== null && (
        <View style={s.row}>
          <OutlinedText style={s.num} stroke={3} testID="hand-score-points">{short(points)}</OutlinedText>
          <Brain size={22} />
        </View>
      )}
      {multiplied && multNow > 1 && (stage === 'mult' || stage === 'total') && (
        <Animated.View style={{ transformOrigin: 'left center', transform: [{ scale: multScale }] }}>
          <OutlinedText style={s.mult} stroke={3} testID="hand-score-mult">{`×${multNow}`}</OutlinedText>
        </Animated.View>
      )}
      {multiplied && stage === 'total' && (
        <Animated.View style={[s.row, { opacity: total, transform: [{ scale: totalScale }] }]}>
          <OutlinedText style={s.eq} stroke={3}>=</OutlinedText>
          <OutlinedText style={s.totalNum} stroke={3} testID="hand-score-total">{short(hand.total)}</OutlinedText>
          <Brain size={24} />
        </Animated.View>
      )}
    </View>
  );
}

/**
 * The live maths, all of it from the start, on two lines:
 *    ( base + Seen + Like ) × N     every sign fixed in place: each number has its own slot, centred in it,
 *              R 🧠                  and shrinks (then goes short: 1.2k) instead of pushing the signs
 * Seen and Like add up the cards' badges as they go, N the likes' +1s; R is the result (under it, with or
 * without the "=", `eq`). Tells the look where Seen, Like, N and R sit (window coords), for the "+X"
 * rising off them.
 */
export type MathTargets = { seen: Point; like: Point; n: Point; r: Point };
const LINE_H = 44;
const SLOT = 60; // a number's slot (base, Seen, Like)
const MULT_SLOT = 44;
const PAREN = 14;
const PLUS = 22;
const TIMES = 36;
/** the line's pieces, left to right, and their widths */
const MATH_PIECES = [PAREN, SLOT, PLUS, SLOT, PLUS, SLOT, PAREN, TIMES, MULT_SLOT];
const MATH_W = MATH_PIECES.reduce((a, x) => a + x, 0);
/** where piece `i` of the line starts (from the line's left) */
const pieceX = (i: number) => MATH_PIECES.slice(0, i).reduce((a, x) => a + x, 0);
/** a number's font size so it fits its slot: the longer it gets, the smaller (it's short()ened first) */
const fitSize = (text: string, base: number) => (text.length <= 3 ? base : text.length === 4 ? Math.round(base * 0.84) : Math.round(base * 0.7));
export const mathTargets = (screenW: number, top: number): Omit<MathTargets, 'r'> => {
  const x0 = (screenW - MATH_W) / 2;
  const y = top + LINE_H / 2;
  return { seen: { x: x0 + pieceX(3) + SLOT / 2, y }, like: { x: x0 + pieceX(5) + SLOT / 2, y }, n: { x: x0 + pieceX(8) + MULT_SLOT / 2, y } };
};
function LiveMath({ m, hand, top, screenW, eq, onResult }: { m: Moment; hand: HandScore; top: number; screenW: number; eq: boolean; onResult: (r: Point) => void }) {
  const { points, multNow, stage, bumpS, bumpL, bumpN, bumpR, total, seenNow, likeNow } = m;
  // the result's blink as it's done: it swells and settles
  const blink = stage === 'total' ? total.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.5, 1] }) : 1;
  const row = useRef(0);
  type L = { nativeEvent: { layout: { x: number; y: number; width: number; height: number } } };
  const placeRow = (e: L) => {
    row.current = e.nativeEvent.layout.x;
  };
  const placeR = (e: L) => {
    const l = e.nativeEvent.layout;
    onResult({ x: row.current + l.x + l.width / 2, y: top + LINE_H + 4 + l.height / 2 });
  };
  if (points === null) return null;
  const result = stage === 'total' || stage === 'fly' ? hand.total : Math.round(points * multNow);
  const sign = (text: string, w: number, style = s.groupSign) => (
    <View style={[s.slot, { width: w }]}>
      <OutlinedText style={style} stroke={2}>{text}</OutlinedText>
    </View>
  );
  const slot = (value: string, w: number, bump: Animated.Value | null, style: object, testID?: string) => (
    <View style={[s.slot, { width: w }]}>
      <Animated.View style={bump ? { transform: [{ scale: bump }] } : undefined}>
        <OutlinedText style={[style, { fontSize: fitSize(value, (style as { fontSize?: number }).fontSize ?? 24) }]} stroke={3} testID={testID}>{value}</OutlinedText>
      </Animated.View>
    </View>
  );
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, width: screenW, top, opacity: stage === 'fly' ? 0 : 1 }}>
      {/* ( base + Seen + Like ) × N: every piece in a fixed slot, so nothing moves as the numbers grow */}
      <View style={[s.mathLine, { width: MATH_W, marginLeft: (screenW - MATH_W) / 2 }]} testID="hand-score-points">
        {sign('(', PAREN)}
        {slot(short(hand.base), SLOT, null, s.groupNum)}
        {sign('+', PLUS)}
        {slot(short(seenNow), SLOT, bumpS, [s.groupNum, s.seenNum].reduce((a, x) => ({ ...a, ...x }), {}), 'hand-score-seen')}
        {sign('+', PLUS)}
        {slot(short(likeNow), SLOT, bumpL, [s.groupNum, s.likeNum].reduce((a, x) => ({ ...a, ...x }), {}), 'hand-score-like')}
        {sign(')', PAREN)}
        {sign('×', TIMES, s.sign)}
        {slot(`${multNow}`, MULT_SLOT, bumpN, s.mult, 'hand-score-mult')}
      </View>
      {/* the result, on its own line */}
      {/* the number centred on its own; the 🧠 (and the "=") hang off its sides, like a CSS ::after */}
      <View style={s.resultLine}>
        <View onLayout={placeRow}>
          <Animated.View style={{ transform: [{ scale: Animated.multiply(bumpR, blink) }] }} onLayout={placeR}>
            <OutlinedText style={s.totalNum} stroke={3} testID="hand-score-total">{short(result)}</OutlinedText>
            <View style={s.after}>
              <Brain size={26} />
            </View>
            {eq && (
              <View style={s.before}>
                <OutlinedText style={s.sign} stroke={2}>=</OutlinedText>
              </View>
            )}
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

/** the total flying into the dopamine counter */
function Flyer({ m, hand, from, to }: { m: Moment; hand: HandScore; from: Point; to: Point }) {
  if (m.stage !== 'fly') return null;
  const { fly } = m;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        s.flyer,
        {
          left: fly.interpolate({ inputRange: [0, 1], outputRange: [from.x - 50, to.x] }),
          top: fly.interpolate({ inputRange: [0, 1], outputRange: [from.y, to.y - 12] }),
          transform: [{ scale: fly.interpolate({ inputRange: [0, 1], outputRange: [1.3, 0.6] }) }],
        },
      ]}
      testID="hand-score-flyer"
    >
      <OutlinedText style={s.num} stroke={3}>{`+${short(hand.extra)}`}</OutlinedText>
      <Brain size={22} />
    </Animated.View>
  );
}

/** "+12" over a card while it pays, "+1" while its like counts */
function Pops({ m, k, w }: { m: Moment; k: number; w: number }) {
  return (
    <>
      {m.adds?.k === k && (
        <OutlinedText style={s.adds} stroke={2.5} wrapStyle={[s.over, { width: w }]}>
          {m.adds.text}
        </OutlinedText>
      )}
      {m.pop?.k === k && (
        <OutlinedText style={s.likePop} stroke={2.5} wrapStyle={[s.over, { width: w }]} testID="hand-score-pop">
          {m.pop.text}
        </OutlinedText>
      )}
    </>
  );
}

/** the dim behind, fading out as the total flies */
function Dim({ m, color = 'rgba(8,6,16,0.55)' }: { m: Moment; color?: string }) {
  const out = m.fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: Animated.multiply(m.dim, out) }]} />;
}

// ─── A · Band ──────────────────────────────────────────────────────────────────────────────────────────────

export function BandLook({ m, hand, to, screenW, screenH, pace, artOf }: LookProps) {
  const hold = useFastHold(m.speed, pace);
  const { dim, slide, hop, name, fly, rank } = m;
  const { w, h, xs, runOf } = layout(hand, screenW - 16);
  const runs = handRuns(hand);
  const bandH = h + 64;
  const bandW = screenW * 1.4;
  const bandTop = Math.round(screenH * 0.44 - bandH / 2);
  const [c0, c1] = handColors(hand.types[0]);
  // the band sweeps in with the dim, and out (to the left) as the total flies
  const bandX = Animated.add(
    dim.interpolate({ inputRange: [0, 1], outputRange: [screenW * 1.3, 0] }),
    fly.interpolate({ inputRange: [0, 1], outputRange: [0, -screenW * 1.5] }),
  );
  const out = fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const nameSize = Math.min(36 + rank * 4, Math.floor((screenW * 0.9) / (label(hand).length * 0.62)));
  return (
    <>
      <Dim m={m} />
      <Animated.View style={[s.band, { top: bandTop, height: bandH, width: bandW, left: (screenW - bandW) / 2, transform: [{ translateX: bandX }, { rotate: '-7deg' }] }]} testID="hand-score-band">
        <Pressable {...hold} style={StyleSheet.absoluteFill} testID="hand-score">
          <LinearGradient colors={[c0, c1, '#ffffff']} locations={[0, 0.7, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          <SpeedLines width={bandW} />
          {/* the cards ride on the band: in from the right, one after another */}
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { left: (bandW - screenW) / 2 + 8 }]} testID="hand-score-chips">
            {hand.postIds.map((id, k) => {
              const x = slide[k].interpolate({ inputRange: [0, 1], outputRange: [screenW + 40 + k * 30, xs[k]] });
              const lift = hop[k].interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, -12, 0] });
              return (
                <Animated.View key={id} style={[s.card, { left: x, top: (bandH - h) / 2 - 4, transform: [{ translateY: lift }] }]}>
                  <Thumb type={hand.types[runOf[k]]} art={artOf(id)} w={w} />
                  <View style={[s.runLine, { width: w, top: h + 5, backgroundColor: suitColor(runs[runOf[k]].type) }]} />
                  {hand.liked[k] && <LikeBadge size={w} />}
                  <Pops m={m} k={k} w={w} />
                </Animated.View>
              );
            })}
          </View>
        </Pressable>
      </Animated.View>
      {/* the name slams in above the band */}
      <Animated.View pointerEvents="none" style={[s.center, { top: bandTop - 58, opacity: Animated.multiply(name, out), transform: [{ scale: name.interpolate({ inputRange: [0, 1], outputRange: [2.6, 1] }) }, { rotate: '-7deg' }, { skewX: '-10deg' }] }]}>
        <OutlinedText style={[s.name, { fontSize: nameSize, color: rank >= 1 ? HAND_COLOR[hand.id] : '#fff' }]} stroke={4} testID={`hand-score-name-${hand.id}`}>
          {label(hand)}
        </OutlinedText>
      </Animated.View>
      <MathLine m={m} hand={hand} style={[s.center, { top: bandTop + bandH + 30 }]} />
      <Flyer m={m} hand={hand} from={{ x: screenW / 2, y: bandTop + bandH + 40 }} to={to} />
    </>
  );
}

// ─── B · Panels ────────────────────────────────────────────────────────────────────────────────────────────

const PANEL_GAP = 6;
const PANEL_RUN_GAP = 18;

export function PanelsLook({ m, hand, to, screenW, screenH, pace, artOf }: LookProps) {
  const hold = useFastHold(m.speed, pace);
  const { dim, slide, hop, name, fly, rank } = m;
  const runs = handRuns(hand);
  const runOf = runs.flatMap((run, r) => run.posts.map(() => r));
  const n = hand.postIds.length;
  const bandH = 210;
  const bandW = screenW * 1.4;
  const bandTop = Math.round(screenH * 0.42 - bandH / 2);
  const inner = screenW - 24;
  const gaps = (n - runs.length) * PANEL_GAP + (runs.length - 1) * PANEL_RUN_GAP;
  const pw = (inner - gaps) / n;
  const xs: number[] = [];
  let x = (bandW - inner) / 2;
  runOf.forEach((r, k) => {
    if (k > 0) x += runOf[k - 1] === r ? PANEL_GAP : PANEL_RUN_GAP;
    xs.push(x);
    x += pw;
  });
  const [c0, c1] = handColors(hand.types[0]);
  const bandX = Animated.add(
    dim.interpolate({ inputRange: [0, 1], outputRange: [-screenW * 1.3, 0] }),
    fly.interpolate({ inputRange: [0, 1], outputRange: [0, screenW * 1.5] }),
  );
  const out = fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const nameSize = Math.min(44 + rank * 5, Math.floor((screenW * 0.95) / (label(hand).length * 0.6)));
  return (
    <>
      <Dim m={m} color="rgba(8,6,16,0.6)" />
      <Animated.View style={[s.band, s.panelBand, { top: bandTop, height: bandH, width: bandW, left: (screenW - bandW) / 2, transform: [{ translateX: bandX }, { rotate: '-6deg' }] }]} testID="hand-score-band">
        <Pressable {...hold} style={StyleSheet.absoluteFill} testID="hand-score">
          <LinearGradient colors={['#14101f', c0, '#14101f']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          <SpeedLines width={bandW} />
          {/* one slanted panel per post, the face close up; they drop into place one after another */}
          <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="hand-score-chips">
            {hand.postIds.map((id, k) => {
              const art = artOf(id);
              const type = hand.types[runOf[k]];
              const y = slide[k].interpolate({ inputRange: [0, 1], outputRange: [-bandH * 1.2, 0] });
              const flash = hop[k].interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.6, 0] });
              return (
                <Animated.View key={id} style={[s.panel, { left: xs[k], width: pw, borderColor: '#fff', transform: [{ translateY: y }, { skewX: '-10deg' }] }]}>
                  {art !== undefined ? (
                    <Image source={art} style={[s.panelImg, { width: pw * 2.4, left: -pw * 0.7, height: bandH * 1.9 }]} resizeMode="cover" />
                  ) : (
                    <View style={[StyleSheet.absoluteFill, s.mid, { backgroundColor: suitColor(type) }]}>
                      <TypeIcon type={type} size={Math.min(40, pw * 0.6)} color="#fff" strokeWidth={2.2} />
                    </View>
                  )}
                  {/* its run's colour along the bottom */}
                  <View style={[s.panelRun, { backgroundColor: suitColor(type) }]} />
                  <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#fff', opacity: flash }]} />
                  {hand.liked[k] && (
                    <View style={s.panelHeart}>
                      <Icon name="heart" size={18} fill={ICON_COLOR.heart} outline="#fff" strokeWidth={1.6} shadow={false} />
                    </View>
                  )}
                  <View style={{ position: 'absolute', top: 40, left: 0, width: pw }}>
                    <Pops m={m} k={k} w={pw} />
                  </View>
                </Animated.View>
              );
            })}
          </View>
        </Pressable>
      </Animated.View>
      {/* the name slams across the panels */}
      <Animated.View pointerEvents="none" style={[s.center, { top: bandTop + bandH - 40, opacity: Animated.multiply(name, out), transform: [{ scale: name.interpolate({ inputRange: [0, 1], outputRange: [3, 1] }) }, { rotate: '-6deg' }, { skewX: '-12deg' }] }]}>
        <OutlinedText style={[s.name, { fontSize: nameSize, color: rank >= 1 ? HAND_COLOR[hand.id] : '#fff' }]} stroke={5} ink={c1} testID={`hand-score-name-${hand.id}`}>
          {label(hand)}
        </OutlinedText>
      </Animated.View>
      <MathLine m={m} hand={hand} style={[s.center, { top: bandTop + bandH + 44 }]} />
      <Flyer m={m} hand={hand} from={{ x: screenW / 2, y: bandTop + bandH + 54 }} to={to} />
    </>
  );
}

// ─── C · Burst ─────────────────────────────────────────────────────────────────────────────────────────────

const Rays = memo(function Rays({ size, color }: { size: number; color: string }) {
  const spin = useSpin(9000);
  const rays = 16;
  const r = size / 2;
  const pts = Array.from({ length: rays }, (_, i) => {
    const a0 = (i / rays) * Math.PI * 2;
    const a1 = a0 + (Math.PI * 2) / rays / 2;
    return `${r},${r} ${r + Math.cos(a0) * r},${r + Math.sin(a0) * r} ${r + Math.cos(a1) * r},${r + Math.sin(a1) * r}`;
  });
  return (
    <Animated.View pointerEvents="none" style={{ width: size, height: size, transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
      <Svg width={size} height={size}>
        {pts.map((p, i) => (
          <Polygon key={i} points={p} fill={color} opacity={0.12} />
        ))}
      </Svg>
    </Animated.View>
  );
});

const BURST_GAP = 10;
const BURST_CARD = 74;

export function BurstLook({ m, hand, to, screenW, screenH, pace, artOf, resultEq }: LookProps) {
  const hold = useFastHold(m.speed, pace);
  const { dim, slide, hop, name, total, fly, rank, stage } = m;
  const runs = handRuns(hand);
  const runOf = runs.flatMap((run, r) => run.posts.map(() => r));
  const n = hand.postIds.length;
  // an even row centred on the screen (the runs show by their colour line): the middle card sits in the
  // middle and the fan is the same on both sides, whatever the hand
  const w = Math.min(BURST_CARD, Math.floor((screenW - 24 - (n - 1) * BURST_GAP) / n));
  const h = Math.round(w * 1.4);
  const rowW = n * w + (n - 1) * BURST_GAP;
  const xs = hand.postIds.map((_, k) => (screenW - rowW) / 2 + k * (w + BURST_GAP));
  const mid = (n - 1) / 2;
  const fan = (k: number) => (n > 1 ? (k - mid) / mid : 0);
  // a gentle arc (not a V): the cards next to the middle one drop only a little, so it doesn't stick up
  const fanY = (k: number) => fan(k) * fan(k) * 5;
  const rowTop = Math.round(screenH * 0.42 - h / 2);
  const bandH = h + 40;
  const bandTop = rowTop + h / 2 - bandH / 2 + 10;
  const mathTop = rowTop + h + 40;
  const [c0, c1] = handColors(hand.types[0]);
  const out = fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const raysCy = rowTop + h / 2;
  const raysSize = Math.ceil(2 * Math.hypot(screenW / 2, Math.max(raysCy, screenH - raysCy)));
  // one size for every hand (the sticker is the same height whatever the hand); only a very long name shrinks
  const nameSize = Math.min(32, Math.floor((screenW * 0.85) / (label(hand).length * 0.62)));
  // the total pops: a ring flash behind it as it lands
  const ring = total.interpolate({ inputRange: [0, 1], outputRange: [0.5, 2.6] });
  // where the numbers fly: from a card's middle (its 🧠) or its heart (top right), into the line
  const [resultAt, setResultAt] = useState<Point | null>(null);
  // (until the line has been measured: about where its 🧠 and its × sit)
  const aim: MathTargets = { ...mathTargets(screenW, mathTop), r: resultAt ?? { x: screenW / 2, y: mathTop + 70 } };
  return (
    <>
      <Dim m={m} color="rgba(8,6,16,0.6)" />
      {/* light rays spinning behind */}
      <Animated.View pointerEvents="none" style={[s.center, { top: raysCy - raysSize / 2, opacity: Animated.multiply(dim, out) }]}>
        <Rays size={raysSize} color={HAND_COLOR[hand.id] === '#ffffff' ? '#fff3c4' : HAND_COLOR[hand.id]} />
      </Animated.View>
      {/* a flat band behind the cards */}
      <Animated.View pointerEvents="none" style={[s.flatBand, { top: bandTop, height: bandH, opacity: Animated.multiply(dim, out), transform: [{ scaleX: dim }] }]}>
        <LinearGradient colors={[`${c0}00`, c0, c1, c0, `${c0}00`]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Pressable {...hold} style={[s.press, { top: rowTop - 90, height: h + 200 }]} testID="hand-score" />
      {/* the cards drop in from above as a fan */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="hand-score-chips">
        {hand.postIds.map((id, k) => {
          const y = slide[k].interpolate({ inputRange: [0, 1], outputRange: [-screenH * 0.5, 0] });
          const lift = Animated.add(hop[k].interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, -14, 0] }), fly.interpolate({ inputRange: [0, 1], outputRange: [0, -40] }));
          const spin = slide[k].interpolate({ inputRange: [0, 1], outputRange: [`${fan(k) * 40 + 20}deg`, `${fan(k) * 7}deg`] });
          return (
            <Animated.View key={id} style={[s.card, { left: xs[k], top: rowTop + fanY(k), opacity: out, transform: [{ translateY: Animated.add(y, lift) }, { rotate: spin }] }]}>
              <View style={s.cardFrame}>
                <Thumb type={hand.types[runOf[k]]} art={artOf(id)} w={w} />
              </View>
              <View style={[s.runLine, { width: w, top: h + 8, backgroundColor: suitColor(runs[runOf[k]].type) }]} />
              {hand.liked[k] && (
                <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: 'top right', transform: [{ scale: m.pulse[k].interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.7, 1] }) }] }]}>
                  <LikeBadge size={w} />
                </Animated.View>
              )}
              {/* its numbers, waiting to fly: Seen on top, Like under it */}
              {stage !== 'slide' && (
                <View style={[s.cardChips, { width: w }]}>
                  {m.chips.map((c, i) =>
                    c.k !== k ? null : (
                      <Animated.View key={c.kind} style={[c.kind === 'like' ? s.cardChipLike : s.cardChipSeen, { opacity: i < m.sent ? 0 : 1, transform: [{ scale: m.bumpC[k] }] }]} testID={`hand-score-chip-${k}-${c.kind}`}>
                        <OutlinedText style={[s.cardChipText, c.kind === 'like' ? s.likeNum : s.seenNum]} stroke={2.5}>{`+${m.shown(c)}`}</OutlinedText>
                        {/* a friend firing on this number: its "+4" / "×2" rises off it */}
                        {m.friendPop?.k === k && m.friendPop.kind === c.kind && (
                          <Animated.View
                            key={m.friendPop.key}
                            pointerEvents="none"
                            style={[s.friendPop, { opacity: m.friendPop.v.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateY: m.friendPop.v.interpolate({ inputRange: [0, 1], outputRange: [0, -26] }) }] }]}
                            testID={`hand-score-friend-${k}`}
                          >
                            <OutlinedText style={s.friendPopText} stroke={2.5}>{m.friendPop.text}</OutlinedText>
                          </Animated.View>
                        )}
                      </Animated.View>
                    ),
                  )}
                </View>
              )}
            </Animated.View>
          );
        })}
      </View>
      {/* the name: a sticker stamped on, top left of the row */}
      <Animated.View pointerEvents="none" style={[s.sticker, { bottom: screenH - bandTop + 10, opacity: Animated.multiply(name, out), transform: [{ scale: name.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] }) }, { rotate: '-5deg' }] }]}>
        <OutlinedText style={[s.stickerText, { fontSize: nameSize, color: rank >= 1 ? HAND_COLOR[hand.id] : '#fff' }]} stroke={3} ink="#1a1030" testID={`hand-score-name-${hand.id}`}>
          {label(hand)}
        </OutlinedText>
      </Animated.View>
      {/* a ring flash as the total lands */}
      {/* the result's flash as it's done: a white glow bursting behind it and a ring flying out */}
      {stage === 'total' && (
        <>
          <Animated.View pointerEvents="none" testID="hand-score-flash" style={[s.glowAt, { left: aim.r.x - 60, top: aim.r.y - 60, opacity: total.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.9, 0] }), transform: [{ scale: total.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.8] }) }] }]} />
          <Animated.View pointerEvents="none" style={[s.ringAt, { left: aim.r.x - 60, top: aim.r.y - 60, opacity: total.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 1, 0] }), transform: [{ scale: ring }] }]} />
        </>
      )}
      <LiveMath m={m} hand={hand} top={mathTop} screenW={screenW} eq={resultEq} onResult={setResultAt} />
      {/* a like's "+1", rising over the multiplier as it goes up */}
      {m.rises.map((r) => {
        const o = aim[r.at];
        return (
          <Animated.View key={r.id} pointerEvents="none" style={[s.flyNum, { left: o.x - 40, top: r.v.interpolate({ inputRange: [0, 1], outputRange: [o.y - 30, o.y - 80] }), opacity: r.v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }) }]} testID="hand-score-pop">
            <OutlinedText style={[s.likePop, r.at === 'seen' ? s.seenNum : r.at === 'like' ? s.likeNum : null]} stroke={2.5}>{r.text}</OutlinedText>
          </Animated.View>
        );
      })}
      <Flyer m={m} hand={hand} from={{ x: aim.r.x + 20, y: aim.r.y - 16 }} to={to} />
    </>
  );
}

const s = StyleSheet.create({
  center: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  mid: { alignItems: 'center', justifyContent: 'center' },
  press: { position: 'absolute', left: 0, right: 0 },
  band: { position: 'absolute', overflow: 'hidden', borderTopWidth: 5, borderBottomWidth: 5, borderColor: '#fff', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 10 },
  panelBand: { borderTopWidth: 6, borderBottomWidth: 6 },
  flatBand: { position: 'absolute', left: 0, right: 0, borderTopWidth: 2, borderBottomWidth: 2, borderColor: 'rgba(255,255,255,0.7)' },
  line: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.45)', borderRadius: 2 },
  card: { position: 'absolute', top: 0, left: 0 },
  cardFrame: { borderRadius: 10, shadowColor: '#fff', shadowOpacity: 0.6, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  runLine: { position: 'absolute', left: 0, height: 4, borderRadius: 2 },
  panel: { position: 'absolute', top: 0, bottom: 0, overflow: 'hidden', borderLeftWidth: 3, borderRightWidth: 3 },
  panelImg: { position: 'absolute', top: -10 },
  panelRun: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 6 },
  panelHeart: { position: 'absolute', top: 8, right: 6 },
  over: { position: 'absolute', top: -30, left: 0, alignItems: 'center' },
  adds: { color: '#ffd23f', fontSize: 20 },
  likePop: { color: '#ff8aa0', fontSize: 20 },
  name: { fontFamily: FONT.black, letterSpacing: 0.5 },
  sticker: { position: 'absolute', left: 18, backgroundColor: '#1a1030', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 4, borderWidth: 3, borderColor: '#fff' },
  stickerText: { fontFamily: FONT.black },
  ringAt: { position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 5, borderColor: '#ffffff' },
  glowAt: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: '#fff6c8', shadowColor: '#fff', shadowOpacity: 1, shadowRadius: 30, shadowOffset: { width: 0, height: 0 } },
  flyNum: { position: 'absolute', width: 80, alignItems: 'center' },
  flyText: { color: '#ffd23f', fontSize: 26 },
  cardChips: { position: 'absolute', left: 0, bottom: 5, height: 22 },
  cardChipSeen: { position: 'absolute', left: 3, bottom: 0 },
  cardChipLike: { position: 'absolute', right: 3, bottom: 0 },
  cardChipText: { fontSize: 18 },
  friendPop: { position: 'absolute', bottom: '100%', alignSelf: 'center' },
  friendPopText: { fontSize: 20, color: '#ffe066', fontWeight: '900' },
  math: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  num: { color: '#ffd23f', fontSize: 28, fontVariant: ['tabular-nums'] },
  mult: { color: '#ff6f8e', fontSize: 28 },
  eq: { color: '#fff', fontSize: 26 },
  sign: { color: '#ffffff', fontSize: 32 },
  groupNum: { color: '#ffd23f', fontSize: 24, fontVariant: ['tabular-nums'] },
  groupSign: { color: '#ffffff', fontSize: 22 },
  slot: { height: LINE_H, alignItems: 'center', justifyContent: 'center' },
  mathLine: { height: LINE_H, flexDirection: 'row' },
  seenNum: { color: '#5fa0ff' },
  likeNum: { color: '#ff5a70' },
  resultLine: { alignItems: 'center', marginTop: 4 },
  after: { position: 'absolute', left: '100%', top: 0, bottom: 0, justifyContent: 'center', paddingLeft: 2 },
  before: { position: 'absolute', right: '100%', top: 0, bottom: 0, justifyContent: 'center', paddingRight: 8 },
  totalNum: { color: '#ffd23f', fontSize: 32, fontVariant: ['tabular-nums'] },
  flyer: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 4 },
});
