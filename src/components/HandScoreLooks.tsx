/**
 * How a scoring hand looks (HandScoreLayer plays the timeline): a gacha pull. Light rays spin behind, the cards
 * drop in from above as an even fan (the middle card in the middle), the name is a sticker stamped on top. The
 * maths line is there from the start ("X 🧠 × N  R 🧠"): each card's 🧠 flies into X, each like's +1 from its
 * heart into N, and R follows; the total lands with a ring.
 */
import { Fragment, memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Polygon } from 'react-native-svg';
import { HAND_NAMES, handRuns, HandScore } from '../game/hands';
import { TYPE_MAP } from '../game/content';
import type { TypeId } from '../game/types';
import { short } from '../theme';
import { Brain } from './Icons';
import { FONT, OutlinedText } from './AnimeText';
import { LayerIcons, LayerMark } from './PostLook';
import { BurningIcon } from './BurningIcon';
import { suitColor } from './HandChips';
import { LikeBadge, Thumb } from './HandTracker';
import { HAND_COLOR, handTiming, LookProps, Moment, Point, useFastHold } from './HandScoreLayer';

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

/**
 * The live maths, all of it from the start, on two lines:
 *    ( base + Seen + Like ) × N     every sign fixed in place: each number has its own slot, centred in it,
 *              R 🧠                  and shrinks (then goes short: 1.2k) instead of pushing the signs
 * Seen and Like add up the cards' badges as they go, N the likes' +1s; R is the result (under it). Tells the look where Seen, Like, N and R sit (window coords), for the "+X"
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
function LiveMath({ m, hand, top, screenW, onResult }: { m: Moment; hand: HandScore; top: number; screenW: number; onResult: (r: Point) => void }) {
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

/** the dim behind, fading out as the total flies */
function Dim({ m, color = 'rgba(8,6,16,0.55)' }: { m: Moment; color?: string }) {
  const out = m.fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: Animated.multiply(m.dim, out) }]} />;
}

// ─── A · Band ──────────────────────────────────────────────────────────────────────────────────────────────

// ─── B · Panels ────────────────────────────────────────────────────────────────────────────────────────────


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

const BURST_GAP = 6;
// as big as fits (5 posts across a phone: about 70)
const BURST_CARD = 100;
/** a card resolving: how much bigger it gets in the middle */
const LIFT_SCALE = 1.9;

export function BurstLook({ m, hand, to, screenW, screenH, pace, artOf }: LookProps) {
  const hold = useFastHold(m.speed, pace);
  const { dim, slide, hop, name, total, fly, rank, stage } = m;
  const runs = handRuns(hand);
  const runOf = runs.flatMap((run, r) => run.posts.map(() => r));
  const n = hand.postIds.length;
  // an even row centred on the screen (the runs show by their colour line): the middle card sits in the
  // middle and the fan is the same on both sides, whatever the hand
  const w = Math.min(BURST_CARD, Math.floor((screenW - 12 - (n - 1) * BURST_GAP) / n));
  // a card's numbers: as big as fits two "+20"s side by side
  const chipFont = Math.min(18, Math.floor(w * 0.21));
  const h = Math.round(w * 1.4);
  // (a layer's burn: as long as its wait, at the hand's speed)
  const burnMs = handTiming(hand).burn / m.speed.current;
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
  // the card resolving, drawn big
  const bigW = Math.round(w * LIFT_SCALE);
  const bigH = Math.round(h * LIFT_SCALE);
  /** a card's face: its picture, its layers, its like's heart, its numbers (`big`: the one resolving, in the middle) */
  const body = (k: number, id: string, big: boolean) => {
    const cw = big ? bigW : w;
    const ch = big ? bigH : h;
    // (big: its numbers sit outside it, either side, with room to be big)
    const cf = big ? 38 : chipFont;
    const hs = Math.max(11, Math.round(cw * 0.36));
    const hb = Math.round(hs * 1.3);
    return (
      <>
              <View style={s.cardFrame}>
                <Thumb type={hand.types[runOf[k]]} art={artOf(id)} w={cw} />
              </View>
              {/* its layers' icons (category, rarity, filter, hashtag), top left; each leaves the row as it resolves */}
              <LayerIcons
                card={{ type: hand.types[runOf[k]], rarity: hand.postLayers?.[k]?.rarity ?? 'common', filter: hand.postLayers?.[k]?.filter, seal: hand.postLayers?.[k]?.seal }}
                size={Math.max(12, Math.round(cw * 0.17))}
                top
                burnt={[...(m.burnt[k] ?? []), ...(m.resolving?.k === k ? [m.resolving.part.layer] : [])]}
                testID={big ? `hand-score-big-${k}` : `hand-score-card-${k}`}
              />
              {/* the layer resolving: its icon big in the middle of the card, then it burns (Skia) */}
              {m.resolving?.k === k && (
                <View pointerEvents="none" style={[s.resolveWrap, { width: cw, height: ch }]}>
                  <BurningIcon key={m.resolving.key} part={m.resolving.part} size={Math.round(cw * 0.5)} burning={m.resolving.phase === 'burn'} burnMs={burnMs} />
                </View>
              )}
              {!big && <View style={[s.runLine, { width: cw, top: ch + 8, backgroundColor: suitColor(runs[runOf[k]].type) }]} />}
              {/* its like's heart: burns as its +1 goes into the multiplier */}
              {hand.liked[k] && m.heartsBurnt.includes(k) ? (
                // (burnt up in the middle: back in the hand it's gone)
                !big ? null : (
                <View pointerEvents="none" style={[s.heartBurn, { top: -hs * 0.45 - (hb - hs) / 2, right: -hs * 0.45 - (hb - hs) / 2 }]}>
                  <BurningIcon part="like" size={hs} burning burnMs={burnMs} />
                </View>
                )
              ) : hand.liked[k] && (
                <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: 'top right', transform: [{ scale: m.pulse[k].interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.7, 1] }) }] }]}>
                  <LikeBadge size={cw} />
                </Animated.View>
              )}
              {/* its numbers, waiting to fly: Seen on top, Like under it */}
              {stage !== 'slide' && (
                <View style={big ? [s.bigChips, { width: cw, height: ch }] : [s.cardChips, { width: cw }]}>
                  {m.chips.map((c, i) =>
                    c.k !== k ? null : (
                      <Animated.View key={c.kind} style={[big ? (c.kind === 'like' ? [s.bigLike, { left: cw + 14 }] : [s.bigSeen, { right: cw + 14 }]) : c.kind === 'like' ? s.cardChipLike : s.cardChipSeen, { opacity: i < m.sent || (!big && m.focus !== null && m.focus !== k) ? 0 : 1, transform: [{ scale: m.bumpC[k] }] }]} testID={big ? undefined : `hand-score-chip-${k}-${c.kind}`}>
                        <OutlinedText style={[s.cardChipText, { fontSize: cf }, c.kind === 'like' ? s.likeNum : s.seenNum]} stroke={big ? 3.5 : 2.5} numberOfLines={1}>{`+${m.shown(c)}`}</OutlinedText>
                        {/* a friend firing on this number: its "+4" / "×2" rises off it */}
                        {m.friendPop?.k === k && m.friendPop.kind === c.kind && (
                          <Animated.View
                            key={m.friendPop.key}
                            pointerEvents="none"
                            style={[s.friendPop, big && { justifyContent: c.kind === 'like' ? 'flex-start' : 'flex-end', alignSelf: c.kind === 'like' ? 'flex-start' : 'flex-end' }, { opacity: m.friendPop.v.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateY: m.friendPop.v.interpolate({ inputRange: [0, 1], outputRange: [0, big ? -60 : -26] }) }] }]}
                            testID={big ? `hand-score-friend-${k}` : undefined}
                          >
                            {/* who added it: the friend's face, as in the bar */}
                            {m.friendPop.emoji && (
                              <View style={[s.friendFace, { width: big ? 30 : 20, height: big ? 30 : 20, borderRadius: big ? 15 : 10 }]}>
                                <Text style={{ fontSize: big ? 18 : 12 }}>{m.friendPop.emoji}</Text>
                              </View>
                            )}
                            {m.friendPop.layer && <LayerMark layer={m.friendPop.layer.layer} id={m.friendPop.layer.id} size={big ? 30 : Math.round(cf * 1.1)} />}
                            <OutlinedText style={[s.friendPopText, { fontSize: big ? 30 : Math.round(cf * 1.1) }]} stroke={2.5} numberOfLines={1}>{m.friendPop.text}</OutlinedText>
                          </Animated.View>
                        )}
                      </Animated.View>
                    ),
                  )}
                </View>
              )}
      </>
    );
  };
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
            <Fragment key={id}>
            {/* lifted out to resolve: its place in the hand stays, as an outline */}
            {m.focus === k && <Animated.View style={[s.ghost, { left: xs[k], top: rowTop + fanY(k), width: w, height: h, opacity: m.lift[k] }]} />}
            <Animated.View
              style={[
                s.card,
                {
                  left: xs[k],
                  top: rowTop + fanY(k),
                  // (lifted out: the big one is it)
                  opacity: m.focus === k ? 0 : out,
                  transform: [{ translateY: Animated.add(y, lift) }, { rotate: spin }],
                },
              ]}
            >
              {body(k, id, false)}
            </Animated.View>
            </Fragment>
          );
        })}
        {/* the card resolving: drawn big (its own size, sharp), out of the hand in the middle, with a shadow; it
            comes from its place and goes back to it (only shrinking it there: no blur) */}
        {m.focus !== null && (
          <Animated.View
            style={[
              s.card,
              s.cardUp,
              {
                left: screenW / 2 - bigW / 2,
                top: rowTop + h / 2 - bigH / 2 - h * 0.15,
                transform: [
                  { translateX: m.lift[m.focus].interpolate({ inputRange: [0, 1], outputRange: [xs[m.focus] + w / 2 - screenW / 2, 0] }) },
                  { translateY: m.lift[m.focus].interpolate({ inputRange: [0, 1], outputRange: [fanY(m.focus) + h * 0.15, 0] }) },
                  { scale: m.lift[m.focus].interpolate({ inputRange: [0, 1], outputRange: [w / bigW, 1] }) },
                  // its tilt in the fan at its place, straight in the middle (no snap as it leaves or lands)
                  { rotate: m.lift[m.focus].interpolate({ inputRange: [0, 1], outputRange: [`${fan(m.focus) * 7}deg`, '0deg'] }) },
                ],
              },
            ]}
            testID="hand-score-big"
          >
            <Animated.View style={[s.liftShadow, { width: bigW, height: bigH, borderRadius: Math.round(bigW * 0.2), opacity: m.lift[m.focus] }]} />
            {body(m.focus, hand.postIds[m.focus], true)}
          </Animated.View>
        )}
      </View>
      {/* the name: a sticker stamped on, top left of the row (out of the way while a card is up) */}
      <Animated.View pointerEvents="none" style={[s.sticker, { bottom: screenH - bandTop + 10, opacity: Animated.multiply(Animated.multiply(name, out), m.focus !== null ? m.lift[m.focus].interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : 1), transform: [{ scale: name.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] }) }, { rotate: '-5deg' }] }]}>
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
      <LiveMath m={m} hand={hand} top={mathTop} screenW={screenW} onResult={setResultAt} />
      {/* a card's number flying into the line (from the card up in the middle, or from its place in the hand) */}
      {m.flying &&
        (() => {
          const f = m.flying;
          const up = m.focus === f.k;
          const bigTop = rowTop + h / 2 - bigH / 2 - h * 0.15;
          const from = up
            ? { x: screenW / 2 + (f.kind === 'seen' ? -1 : 1) * (bigW / 2 + 50), y: bigTop + bigH * 0.52 + 22 }
            : { x: xs[f.k] + (f.kind === 'seen' ? 16 : w - 16), y: rowTop + fanY(f.k) + h - 14 };
          const at = aim[f.kind];
          return (
            <Animated.View
              key={f.key}
              pointerEvents="none"
              style={[
                s.flyNum,
                {
                  left: -40,
                  top: -30,
                  transform: [
                    { translateX: f.v.interpolate({ inputRange: [0, 1], outputRange: [from.x, at.x] }) },
                    { translateY: f.v.interpolate({ inputRange: [0, 1], outputRange: [from.y, at.y] }) },
                    { scale: f.v.interpolate({ inputRange: [0, 1], outputRange: [up ? 1.4 : 1, 0.8] }) },
                  ],
                },
              ]}
              testID="hand-score-flying"
            >
              <OutlinedText style={[s.likePop, f.kind === 'seen' ? s.seenNum : s.likeNum]} stroke={2.5} numberOfLines={1}>{f.text}</OutlinedText>
            </Animated.View>
          );
        })()}
      {/* a like's "+1", rising a little over the multiplier as it goes up (not up into the cards) */}
      {m.rises.map((r) => {
        const o = aim[r.at];
        return (
          <Animated.View key={r.id} pointerEvents="none" style={[s.flyNum, { left: o.x - 40, top: r.v.interpolate({ inputRange: [0, 1], outputRange: [o.y - 26, o.y - 46] }), opacity: r.v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }) }]} testID="hand-score-pop">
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
  cardUp: { zIndex: 10 },
  heartBurn: { position: 'absolute' },
  ghost: { position: 'absolute', borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.45)' },
  liftShadow: { position: 'absolute', left: 0, top: 0, borderRadius: 10, backgroundColor: '#000', shadowColor: '#000', shadowOpacity: 0.7, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 16 },
  cardFrame: { borderRadius: 10, shadowColor: '#fff', shadowOpacity: 0.6, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  runLine: { position: 'absolute', left: 0, height: 7, borderRadius: 4, borderWidth: 1.5, borderColor: '#fff' },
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
  // the big card's: Seen to its left, Like to its right, a little below its middle (never wrapping)
  bigChips: { position: 'absolute', left: 0, top: 0 },
  bigSeen: { position: 'absolute', top: '52%', width: 140, alignItems: 'flex-end' },
  bigLike: { position: 'absolute', top: '52%', width: 140, alignItems: 'flex-start' },
  cardChipSeen: { position: 'absolute', left: 3, bottom: 0 },
  cardChipLike: { position: 'absolute', right: 3, bottom: 0 },
  cardChipText: { fontSize: 18 },
  resolveWrap: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  // (its own width, not the number's under it: a "+10" never wraps)
  friendPop: { position: 'absolute', bottom: '100%', alignSelf: 'center', width: 140, justifyContent: 'center', flexDirection: 'row', alignItems: 'center', gap: 3 },
  friendFace: { backgroundColor: 'rgba(14,10,28,0.85)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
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
