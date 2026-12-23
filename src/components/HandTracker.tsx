/**
 * The hand strip: a floating row on top of the post on screen, centred (PostCard: where the posts you scroll go), with no
 * box behind it: one place per post of a hand (balance.hand.size), filled in the order you like them. A card is its
 * category's colour and icon (no pictures); a wild one (Black & White) shows its own with a white look, an Ad its icon.
 * Under it: what the hand is and what it's worth as it is now (balance.hand.showValue turns that off).
 * Only the newest card moves: it pops in. One that leaves without scoring (Your ex, the night's end) falls away; a
 * hand that scored is taken by the scoring moment (HandScoreLayer).
 */
import { Pic } from './Pic';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { ChainPost, HAND_NAMES, HandScore, multText, Pot } from '../game/hands';
import { TypeId } from '../game/types';
import { suitColor } from './HandChips';
import { Brain, Icon, ICON_COLOR, TypeIcon } from './Icons';
import { OutlinedText } from './AnimeText';

/** a card's size */
export const THUMB_W = 40;
export const THUMB_H = 56;
/** between places */
const GAP = 8;

/** A post's picture, by id (undefined: no picture: the category's colour and icon) */
export type ArtOf = (postId: string) => ImageSourcePropType | undefined;

/** A liked post's heart, on its card's corner */
export function LikeBadge({ size }: { size: number }) {
  const s = Math.max(11, Math.round(size * 0.36));
  return (
    <View style={[styles.heart, { width: s, height: s, top: -s * 0.45, right: -s * 0.45 }]} testID="hand-like-badge">
      <Icon name="heart" size={s} fill={ICON_COLOR.heart} outline="#fff" strokeWidth={1.6} shadow={false} />
    </View>
  );
}

/** One post as a small card: its picture, or its category's colour and icon */
export function Thumb({ type, art, w }: { type: TypeId; art?: ImageSourcePropType; w: number }) {
  const h = Math.round((w * THUMB_H) / THUMB_W);
  const r = Math.round(w * 0.2);
  return (
    <View style={[styles.card, { width: w, height: h, borderRadius: r }]}>
      {art ? (
        <Pic source={art} style={{ width: '100%', height: '100%' }} />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: suitColor(type) }]}>
          <TypeIcon type={type} size={Math.round(w * 0.55)} color="#fff" strokeWidth={2.4} />
        </View>
      )}
    </View>
  );
}

/** One card of the hand */
function HandCard({ p }: { p: ChainPost }) {
  if (!p.dead && !p.wild) return <Thumb type={p.type} w={THUMB_W} />;
  return (
    <View style={[styles.card, styles.center, { width: THUMB_W, height: THUMB_H, borderRadius: THUMB_W * 0.2, backgroundColor: p.dead ? '#3a3a44' : '#f2f2f2' }]}>
      <TypeIcon type={p.type} bad={p.dead ? 'ad' : undefined} size={Math.round(THUMB_W * 0.55)} color={p.dead ? 'rgba(255,255,255,0.7)' : '#1a1030'} strokeWidth={2.4} />
    </View>
  );
}

const placeX = (i: number) => i * (THUMB_W + GAP);

/** A card in its place; the newest one pops in */
function LiveCard({ p, i, newest }: { p: ChainPost; i: number; newest: boolean }) {
  const pop = useRef(new Animated.Value(newest ? 0 : 1)).current;
  useEffect(() => {
    if (newest) Animated.spring(pop, { toValue: 1, friction: 5, tension: 160, useNativeDriver: true }).start();
    // (once, as it goes in)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View style={[styles.slot, { left: placeX(i), opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }]} testID={`hand-card-${p.id}`}>
      <HandCard p={p} />
    </Animated.View>
  );
}

function FallingCard({ p, i, onDone }: { p: ChainPost; i: number; onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 460, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(onDone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.slot,
        {
          left: placeX(i),
          opacity: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, 34] }) }, { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '22deg'] }) }],
        },
      ]}
      testID="hand-card-falling"
    >
      <HandCard p={p} />
    </Animated.View>
  );
}

export function HandTracker({
  pot,
  size,
  value,
  scoredIds,
  chipsRef,
  last,
}: {
  pot: Pot | undefined;
  /** places in a hand */
  size: number;
  /** what the hand is worth as it is now (null: don't show it) */
  value: HandScore | null;
  /** post ids that left in a hand that scored (they don't fall) */
  scoredIds: Set<string>;
  /** the cards' box (the scoring moment starts there) */
  chipsRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
  /** the hand as last drawn, kept by the screen: every post has its own strip, and a bad post changes the hand as it comes */
  last?: React.RefObject<ChainPost[]>;
}) {
  const posts = pot?.posts ?? [];
  const own = useRef<ChainPost[]>(posts);
  const prev = last ?? own;
  const [falling, setFalling] = useState<{ p: ChainPost; i: number; key: string }[]>([]);
  const seq = useRef(0);
  useEffect(() => {
    const now = new Set(posts.map((p) => p.id));
    const gone = prev.current.map((p, i) => ({ p, i, key: `${p.id}-${++seq.current}` })).filter(({ p }) => !now.has(p.id) && !scoredIds.has(p.id));
    if (gone.length) setFalling((f) => [...f, ...gone]);
    prev.current = posts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pot]);
  // cards already there when the strip appears (the next post's strip) don't pop in again
  const [first] = useState(() => new Set(prev.current.map((p) => p.id)));
  return (
    <View style={styles.wrap} pointerEvents="none" testID="hand-tracker">
      <View style={{ width: placeX(size) - GAP, height: THUMB_H + 6 }} ref={chipsRef} collapsable={false}>
        {Array.from({ length: size }, (_, i) => (
          <View key={i} style={[styles.slot, styles.empty, { left: placeX(i), width: THUMB_W, height: THUMB_H, borderRadius: THUMB_W * 0.2 }]} testID="hand-place" />
        ))}
        {posts.map((p, i) => (
          <LiveCard key={p.id} p={p} i={i} newest={!first.has(p.id)} />
        ))}
        {falling.map((f) => (
          <FallingCard key={f.key} p={f.p} i={f.i} onDone={() => setFalling((all) => all.filter((x) => x.key !== f.key))} />
        ))}
      </View>
      <View style={styles.line}>
        {value && posts.length > 0 && (
          <View style={styles.row} testID="hand-value">
            {value.id !== 'none' && <OutlinedText style={styles.lineText} stroke={2} numberOfLines={1} testID="hand-name">{HAND_NAMES[value.id]}</OutlinedText>}
            <Brain size={15} />
            <OutlinedText style={styles.lineText} stroke={2} numberOfLines={1} testID="hand-total">
              {value.mult === 1 ? `${value.points}` : `${value.points} × ${multText(value.mult)} = ${value.total}`}
            </OutlinedText>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  slot: { position: 'absolute', top: 0 },
  card: { overflow: 'hidden', borderWidth: 2, borderColor: '#fff', backgroundColor: '#222', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  center: { alignItems: 'center', justifyContent: 'center' },
  heart: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  empty: { borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.55)', backgroundColor: 'rgba(0,0,0,0.22)' },
  line: { height: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  lineText: { color: '#fff', fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
