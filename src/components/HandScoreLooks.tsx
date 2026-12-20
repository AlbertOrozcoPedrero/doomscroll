/**
 * How a scoring hand looks (HandScoreLayer plays the timeline): a gacha pull. Light rays spin behind, the cards
 * drop in from above as an even fan (the middle card in the middle), the name is a sticker stamped on top. The
 * maths line is there from the start ("chips × Mult", the result under it): each card's chips fly into the chips,
 * its like and its layers and friends push the chips or the Mult, and the result follows; the total lands with a ring.
 */
import { Fragment, memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Polygon } from 'react-native-svg';
import { handRuns, HandScore, multText } from '../game/hands';
import { TYPE_MAP } from '../game/content';
import type { TypeId } from '../game/types';
import { short } from '../theme';
import { Brain, TypeIcon } from './Icons';
import { FONT, OutlinedText } from './AnimeText';
import { LayerIcons } from './PostLook';
import { BurningIcon, GROW_MS } from './BurningIcon';
import { suitColor } from './HandChips';
import { LikeBadge, Thumb } from './HandTracker';
import { RANK_COLOR, handTiming, LookProps, Moment, Point, useSlowHold } from './HandScoreLayer';

const ANIMATE = process.env.NODE_ENV !== 'test';

/** the hand's colours: its first run's category, dark → light */
function handColors(t: TypeId): [string, string] {
  const c = TYPE_MAP[t].colors[0];
  return [c[1] ?? c[0], c[0]];
}
const label = (h: HandScore) => (h.by === 'clickbait' ? 'CLICKBAIT!' : 'CASH OUT!');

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
 *    chips × Mult       every sign fixed in place: each number has its own slot, centred in it,
 *       R 🧠            and shrinks (then goes short: 1.2k) instead of pushing the signs
 * The chips and the Mult go up as the cards score; R is the result (under it). Tells the look where the chips (`seen`),
 * the Mult (`n`) and R sit (window coords), for the "+X" rising off them.
 */
export type MathTargets = { seen: Point; n: Point; r: Point };
const LINE_H = 44;
const SLOT = 80; // the chips' slot
const MULT_SLOT = 64;
const TIMES = 36;
/** the line's pieces, left to right, and their widths */
const MATH_PIECES = [SLOT, TIMES, MULT_SLOT];
const MATH_W = MATH_PIECES.reduce((a, x) => a + x, 0);
/** where piece `i` of the line starts (from the line's left) */
const pieceX = (i: number) => MATH_PIECES.slice(0, i).reduce((a, x) => a + x, 0);
/** a number's font size so it fits its slot: the longer it gets, the smaller (it's short()ened first) */
const fitSize = (text: string, base: number) => (text.length <= 3 ? base : text.length === 4 ? Math.round(base * 0.84) : Math.round(base * 0.7));
export const mathTargets = (screenW: number, top: number): Omit<MathTargets, 'r'> => {
  const x0 = (screenW - MATH_W) / 2;
  const y = top + LINE_H / 2;
  return { seen: { x: x0 + pieceX(0) + SLOT / 2, y }, n: { x: x0 + pieceX(2) + MULT_SLOT / 2, y } };
};
function LiveMath({ m, hand, top, screenW, onResult }: { m: Moment; hand: HandScore; top: number; screenW: number; onResult: (r: Point) => void }) {
  const { points, multNow, stage, bumpS, bumpN, bumpR, total } = m;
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
      {/* chips × Mult: every piece in a fixed slot, so nothing moves as the numbers grow */}
      <View style={[s.mathLine, { width: MATH_W, marginLeft: (screenW - MATH_W) / 2 }]} testID="hand-score-points">
        {slot(short(points), SLOT, bumpS, { ...s.groupNum, ...s.seenNum, fontSize: 28 }, 'hand-score-chips-now')}
        {sign('×', TIMES, s.sign)}
        {slot(multText(multNow), MULT_SLOT, bumpN, s.mult, 'hand-score-mult')}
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
/** the number flying into the line: its font (it starts at its card's size) */
const FLY_FONT = 20;

/** The friends that fire in this cash out (in the order they first fire), as faces; the one firing now is big and lit */
function FriendsRow({ hand, m, top }: { hand: HandScore; m: Moment; top: number }) {
  const seen = new Map<string, string>();
  for (const st of hand.cards.flat()) if (st.by.kind === 'friend' && !seen.has(st.by.hit.id)) seen.set(st.by.hit.id, st.by.hit.emoji);
  const now = m.friendPop?.who.kind === 'friend' ? m.friendPop.who.id : null;
  if (!seen.size) return null;
  return (
    <Animated.View pointerEvents="none" style={[s.friendsRow, { top, opacity: m.dim }]} testID="hand-score-friends">
      {[...seen].map(([id, emoji]) => (
        <View key={id} style={[s.rowFace, now === id ? s.rowFaceOn : now ? s.rowFaceOff : null]} testID={now === id ? 'hand-score-friend-on' : undefined}>
          <Text style={{ fontSize: now === id ? 26 : 18 }}>{emoji}</Text>
        </View>
      ))}
    </Animated.View>
  );
}

export function BurstLook({ m, hand, to, screenW, screenH, pace, artOf }: LookProps) {
  const hold = useSlowHold();
  const { dim, slide, hop, name, total, fly, rank, stage } = m;
  const runs = handRuns(hand);
  const runOf = runs.flatMap((run, r) => run.posts.map(() => r));
  // a carousel: the cards in a row at one size, the card scoring in the middle of the screen (the first one at the
  // start, the last one at the end); the ones before it go off to the left, the ones after it wait on the right
  const w = Math.min(BURST_CARD, Math.floor(screenW / 4.2));
  // a card's dopamine number, in its middle
  const numFont = Math.max(14, Math.round(w * 0.3));
  const h = Math.round(w * 1.4);
  // (a layer's burn: as long as its wait, at the hand's speed)
  const burnMs = handTiming(hand).burn / m.speed.current;
  const stepW = w + BURST_GAP;
  // the stacks: one per streak, its cards peeking out above its first (up, not sideways: a stack takes one card's
  // place in the row, so nothing moves under a card as the stacks before it unfold)
  const peek = Math.max(3, Math.round(w * 0.06));
  // where card k is, from the middle: one row, the stacks before it as wide as they are (a stack: one card and its
  // peeks; unfolded, m.open: a card each), and in its own stack, peeking, or unfolded, in its place; the row slides
  // by m.scroll cards (every stack before the middle has unfolded by then)
  const xOf = useMemo(() => {
    const widthOf = (G: number) => Animated.add(stepW, Animated.multiply(m.open[G], (m.groupSizes[G] - 1) * stepW));
    return hand.postIds.map((_, k) => {
      const g = m.groupOf[k];
      const j = k - m.firstOf[g];
      const before = Array.from({ length: g }, (_, G) => widthOf(G)).reduce<Animated.AnimatedNode | number>((a, x) => (a === 0 ? x : Animated.add(a as Animated.Value, x)), 0);
      const inStack = Animated.multiply(m.open[g], j * stepW);
      return Animated.add(Animated.add(before as Animated.Value, inStack), Animated.multiply(m.scroll, -stepW));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w]);
  const left0 = screenW / 2 - w / 2;
  const fan = (_k: number) => 0;
  const fanY = (_k: number) => 0;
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
  /**
   * A layer's or a streak's step, popping out in the middle of a `cw` × `ch` box (a card up in the spotlight, or a
   * stack): "×2" (`numPx`) over "Rush"; a streak's with what made it ("Streak ×3") over it. Then it flies to the line.
   */
  const stepPop = (k: number, cw: number, ch: number, numPx: number) => {
    const p = m.friendPop!;
    return (
      <Animated.View
        key={`n-${p.key}`}
        pointerEvents="none"
        style={[s.resolveWrap, { width: cw, height: ch }, { opacity: p.v.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] }), transform: [{ scale: p.v.interpolate({ inputRange: [0, 0.45, 0.75, 1], outputRange: [0.3, 1.2, 0.97, 1] }) }] }]}
        testID={`hand-score-layer-pop-${k}`}
      >
        {p.who.kind === 'streak' && (
          <View style={[s.streakTag, { backgroundColor: suitColor(hand.types[runOf[k]]) }]} testID={`hand-score-streak-tag-${k}`}>
            <TypeIcon type={hand.types[runOf[k]]} size={Math.round(numPx * 0.36)} strokeWidth={2.6} />
            <Text style={[s.streakTagText, { fontSize: Math.round(numPx * 0.36) }]} numberOfLines={1}>{`Streak ×${p.who.length}`}</Text>
          </View>
        )}
        <OutlinedText style={[s.layerNum, { fontSize: numPx, color: p.text.endsWith('Rush') ? '#ff8aa0' : '#ffd23f' }]} stroke={3.5} numberOfLines={1}>{p.text.slice(0, p.text.lastIndexOf(' '))}</OutlinedText>
        <OutlinedText style={[s.layerUnit, { fontSize: Math.round(numPx * 0.4) }]} stroke={2.5} numberOfLines={1}>{p.text.slice(p.text.lastIndexOf(' ') + 1)}</OutlinedText>
      </Animated.View>
    );
  };
  /** a card's face: its picture, its layers, its like's heart, its numbers (`big`: the one resolving, in the middle) */
  const body = (k: number, id: string, big: boolean) => {
    const cw = big ? bigW : w;
    const ch = big ? bigH : h;
    // its dopamine number sits in its middle; up in the spotlight it's the same number, only bigger with the card
    const nf = big ? Math.round(numFont * LIFT_SCALE) : numFont;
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
                  <BurningIcon key={m.resolving.key} part={m.resolving.part} size={Math.round(cw * 0.5)} burning={m.resolving.phase === 'burn'} burnMs={burnMs} growMs={GROW_MS / m.speed.current} />
                </View>
              )}
              {!big && <View style={[s.runLine, { width: cw, top: ch + 8, backgroundColor: suitColor(runs[runOf[k]].type) }]} />}
              {/* the like that cashed it out: its heart */}
              {hand.liked[k] && (
                <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: 'top right', transform: [{ scale: m.pulse[k].interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.7, 1] }) }] }]}>
                  <LikeBadge size={cw} />
                </Animated.View>
              )}
              {/* its dopamine, in its middle, waiting to fly into the line */}
              {stage !== 'slide' && (
                <View pointerEvents="none" style={[s.cardNum, { width: cw, height: ch }]}>
                  {m.chips.map((c, i) =>
                    c.k !== k ? null : (
                      <Animated.View key={c.kind} style={{ opacity: i < m.sent ? 0 : 1, transform: [{ scale: m.bumpC[k] }] }} testID={big ? `hand-score-big-chip-${k}` : `hand-score-chip-${k}-${c.kind}`}>
                        <OutlinedText style={[s.cardChipText, { fontSize: nf }, s.seenNum]} stroke={big ? 2.5 * LIFT_SCALE : 2.5} numberOfLines={1}>{`+${m.shown(c)}`}</OutlinedText>
                      </Animated.View>
                    ),
                  )}
                </View>
              )}
              {/* a layer's step: what it does pops out of its icon as it burns, in the card's middle; then it flies */}
              {big && m.friendPop?.k === k && m.friendPop.who.kind === 'layer' && stepPop(k, cw, ch, Math.round(cw * 0.3))}
              {/* a friend's step: a callout over the card, who did it and what */}
              {big && m.friendPop?.k === k && m.friendPop.who.kind === 'friend' && (
                <Animated.View
                  key={m.friendPop.key}
                  pointerEvents="none"
                  style={[s.callout, { bottom: ch + 14, width: Math.max(220, cw * 1.6), left: (cw - Math.max(220, cw * 1.6)) / 2 }, { opacity: m.friendPop.v.interpolate({ inputRange: [0, 0.12, 0.85, 1], outputRange: [0, 1, 1, 0] }), transform: [{ scale: m.friendPop.v.interpolate({ inputRange: [0, 0.12, 0.2, 1], outputRange: [0.6, 1.12, 1, 1] }) }] }]}
                  testID={`hand-score-friend-${k}`}
                >
                  <View style={s.calloutWho}>
                    {m.friendPop.who.kind === 'friend' && (
                      <View style={s.calloutFace}>
                        <Text style={{ fontSize: 20 }}>{m.friendPop.who.emoji}</Text>
                      </View>
                    )}
                    <Text style={s.calloutName} numberOfLines={1} testID="hand-score-who">
                      {m.friendPop.who.name}
                    </Text>
                  </View>
                  <OutlinedText style={[s.calloutText, { color: m.friendPop.text.endsWith('Rush') ? '#ff8aa0' : '#ffd23f' }]} stroke={3} numberOfLines={1}>{m.friendPop.text}</OutlinedText>
                </Animated.View>
              )}
      </>
    );
  };
  return (
    <>
      <Dim m={m} color="rgba(8,6,16,0.6)" />
      {/* light rays spinning behind */}
      <Animated.View pointerEvents="none" style={[s.center, { top: raysCy - raysSize / 2, opacity: Animated.multiply(dim, out) }]}>
        <Rays size={raysSize} color={rank === 0 ? '#fff3c4' : RANK_COLOR[rank]} />
      </Animated.View>
      {/* your friends that fire in this cash out, over the dim (the bar is under it): the one firing now bounces */}
      <FriendsRow hand={hand} m={m} top={Math.max(56, bandTop - 240)} />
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
            {m.focus === k && <Animated.View style={[s.ghost, { left: left0, top: rowTop + fanY(k), width: w, height: h, opacity: m.lift[k], transform: [{ translateX: xOf[k] }] }]} />}
            <Animated.View
              style={[
                s.card,
                {
                  left: left0,
                  top: rowTop + fanY(k),
                  // (a stack's first card on top)
                  zIndex: hand.postIds.length - k,
                  // (lifted out: the big one is it; the rest step back while it's up)
                  opacity: m.focus === k ? 0 : m.focus !== null ? Animated.multiply(out, m.lift[m.focus].interpolate({ inputRange: [0, 1], outputRange: [1, 0.4] })) : out,
                  transform: [
                    { translateX: xOf[k] },
                    { translateY: Animated.add(y, lift) },
                    // (in its stack: peeking out above the one in front)
                    { translateY: m.open[m.groupOf[k]].interpolate({ inputRange: [0, 1], outputRange: [-Math.min(k - m.firstOf[m.groupOf[k]], 2) * peek, 0] }) },
                    { rotate: spin },
                    // the cards behind in a stack lean a little; straight once it unfolds
                    { rotate: m.open[m.groupOf[k]].interpolate({ inputRange: [0, 1], outputRange: [`${Math.min(k - m.firstOf[m.groupOf[k]], 2) * 4}deg`, '0deg'] }) },
                  ],
                },
              ]}
            >
              {k === m.firstOf[m.groupOf[k]] ? (
                body(k, id, false)
              ) : (
                // a card behind in a stack: only its category's colour (no picture, nothing on it); its face shows as
                // the stack unfolds
                <>
                  <View style={[s.cardBack, { width: w, height: h, borderRadius: Math.round(w * 0.2), backgroundColor: suitColor(hand.types[runOf[k]]) }]} testID={`hand-score-back-${k}`} />
                  <Animated.View style={{ opacity: m.open[m.groupOf[k]] }}>{body(k, id, false)}</Animated.View>
                </>
              )}
              {/* a stack's count, on its first card, while it's a stack */}
              {k === m.firstOf[m.groupOf[k]] && m.groupSizes[m.groupOf[k]] > 1 && (
                <Animated.View pointerEvents="none" style={[s.stackCount, { opacity: m.open[m.groupOf[k]].interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: 'clamp' }) }]} testID={`hand-score-stack-${m.groupOf[k]}`}>
                  <Text style={s.stackCountText}>{m.groupSizes[m.groupOf[k]]}</Text>
                </Animated.View>
              )}
            </Animated.View>
            </Fragment>
          );
        })}
        {/* a streak's Rush, out of its stack in the middle (before it fans out) */}
        {m.friendPop?.who.kind === 'streak' && m.focus === null && (
          <View pointerEvents="none" style={{ position: 'absolute', left: screenW / 2 - w, top: rowTop, zIndex: 20 }}>
            {stepPop(m.friendPop.k, w * 2, h, Math.round(w * 0.45))}
          </View>
        )}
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
                  // from its place in the row, wherever the row is as it slides, to the middle
                  { translateX: Animated.multiply(Animated.multiply(Animated.add(m.scroll, -m.focus), -stepW), m.lift[m.focus].interpolate({ inputRange: [0, 1], outputRange: [1, 0] })) },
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
        <OutlinedText style={[s.stickerText, { fontSize: nameSize, color: RANK_COLOR[rank] }]} stroke={3} ink="#1a1030" testID={`hand-score-name-${hand.by}`}>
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
          // from the card's middle (up in the spotlight, or in the row's middle)
          const from = up ? { x: screenW / 2, y: bigTop + bigH / 2 } : { x: screenW / 2, y: rowTop + fanY(f.k) + h / 2 };
          // (it starts the size it was on the card: its own dopamine, or a step's pop)
          const startScale = (f.pop ? (up ? Math.round(bigW * 0.3) : Math.round(w * 0.45)) : up ? numFont * LIFT_SCALE : numFont) / FLY_FONT;
          const color = f.kind === 'n' ? '#ff8aa0' : f.pop ? '#ffd23f' : undefined;
          const at = aim[f.kind];
          return (
            <Animated.View
              key={f.key}
              pointerEvents="none"
              style={[
                s.flyNum,
                {
                  left: -40,
                  top: -Math.round(FLY_FONT * 0.65),
                  transform: [
                    { translateX: f.v.interpolate({ inputRange: [0, 1], outputRange: [from.x, at.x] }) },
                    { translateY: f.v.interpolate({ inputRange: [0, 1], outputRange: [from.y, at.y] }) },
                    { scale: f.v.interpolate({ inputRange: [0, 1], outputRange: [startScale, 0.8] }) },
                  ],
                },
              ]}
              testID="hand-score-flying"
            >
              <OutlinedText style={[s.likePop, s.seenNum, { fontSize: FLY_FONT }, color ? { color } : null]} stroke={2.5} numberOfLines={1}>{f.text}</OutlinedText>
            </Animated.View>
          );
        })()}
      {/* a "+X" rising a little over the chips or the Mult as it goes up (not up into the cards) */}
      {m.rises.map((r) => {
        const o = aim[r.at];
        return (
          <Animated.View key={r.id} pointerEvents="none" style={[s.flyNum, { left: o.x - 40, top: r.v.interpolate({ inputRange: [0, 1], outputRange: [o.y - 26, o.y - 46] }), opacity: r.v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }) }]} testID="hand-score-pop">
            <OutlinedText style={[s.likePop, r.at === 'seen' ? s.seenNum : null]} stroke={2.5}>{r.text}</OutlinedText>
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
  cardUp: { zIndex: 100 },
  cardBack: { position: 'absolute', left: 0, top: 0, borderWidth: 2, borderColor: '#fff' },
  stackCount: { position: 'absolute', top: -8, right: -8, minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 5, backgroundColor: '#1a1426', borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  stackCountText: { color: '#fff', fontFamily: FONT.black, fontSize: 13 },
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
  layerNum: { fontFamily: FONT.black },
  streakTag: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 12, borderWidth: 2, borderColor: '#fff', paddingHorizontal: 8, paddingVertical: 2, marginBottom: 2 },
  streakTagText: { fontFamily: FONT.black, color: '#fff' },
  layerUnit: { fontFamily: FONT.black, color: '#fff', marginTop: -4 },
  cardNum: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  // the big card's: its chips to its left, a little below its middle (never wrapping)
  cardChipText: { fontSize: 18 },
  resolveWrap: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  // (its own width, not the number's under it: a "+10" never wraps)
  callout: { position: 'absolute', alignItems: 'center', gap: 2 },
  calloutWho: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(14,10,28,0.92)', borderRadius: 18, paddingLeft: 4, paddingRight: 12, paddingVertical: 4, borderWidth: 2, borderColor: '#fff' },
  calloutFace: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  calloutName: { color: '#fff', fontFamily: FONT.black, fontSize: 16 },
  calloutText: { fontFamily: FONT.black, fontSize: 30 },
  friendsRow: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  rowFace: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(14,10,28,0.85)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)' },
  rowFaceOn: { width: 46, height: 46, borderRadius: 23, borderColor: '#ffd23f', borderWidth: 3, backgroundColor: 'rgba(60,40,10,0.95)' },
  rowFaceOff: { opacity: 0.45 },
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
  resultLine: { alignItems: 'center', marginTop: 4 },
  after: { position: 'absolute', left: '100%', top: 0, bottom: 0, justifyContent: 'center', paddingLeft: 2 },
  before: { position: 'absolute', right: '100%', top: 0, bottom: 0, justifyContent: 'center', paddingRight: 8 },
  totalNum: { color: '#ffd23f', fontSize: 32, fontVariant: ['tabular-nums'] },
  flyer: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 4 },
});
