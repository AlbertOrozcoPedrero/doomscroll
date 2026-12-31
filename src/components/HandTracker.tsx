/**
 * The hand strip: a floating row on top of the post on screen, centred (PostCard: where the posts you scroll go), with no
 * box behind it: one place per post of a hand (balance.hand.size), filled in the order you like them. A card is its
 * category's colour and icon (no pictures) with its rarity's frame and its filter's and hashtag's marks; a wild one (Black &
 * White) is white, an Ad grey.
 * Under it, only with balance.hand.showValue (off since 29 Dec 2026): what the hand is and what it's worth as it is now.
 * Only the newest card moves: it pops in. One that leaves without scoring (the night's end) falls away; a
 * hand that scored is taken by the scoring moment (HandScoreLayer).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { ChainPost, HAND_NAMES, HandScore, multText, Pot } from '../game/hands';
import { HIT_WORD, short } from '../theme';
import { suitColor } from './HandChips';
import { Brain, TypeIcon } from './Icons';
import { OutlinedText } from './AnimeText';
import { MiniLayers } from './PostLook';

/** a card's size */
export const THUMB_W = 40;
export const THUMB_H = 56;
/** between places */
const GAP = 8;
/** a place's corners */
export const THUMB_R = THUMB_W * 0.2;
/** how wide a hand of this many places is */
export const handWidth = (size: number) => size * (THUMB_W + GAP) - GAP;

/** A post's picture, by id (undefined: no picture: the category's colour and icon) */
export type ArtOf = (postId: string) => ImageSourcePropType | undefined;

/** One card of the hand: its category's colour and icon (Black & White: white; an Ad: grey), with its layers */
function HandCard({ p }: { p: ChainPost }) {
  const r = THUMB_R;
  const framed = !!p.rarity && p.rarity !== 'common';
  return (
    <View style={[styles.card, styles.center, { width: THUMB_W, height: THUMB_H, borderRadius: r, backgroundColor: p.dead ? '#3a3a44' : p.wild ? '#f2f2f2' : suitColor(p.type) }, framed && { borderWidth: 0 }]}>
      {/* (up a little when it has marks under it) */}
      <View style={!p.dead && (p.filter || p.seal) ? { marginBottom: 15 } : undefined}>
        <TypeIcon type={p.type} bad={p.dead ? 'ad' : undefined} size={Math.round(THUMB_W * 0.55)} color={p.dead ? 'rgba(255,255,255,0.7)' : p.wild ? '#1a1030' : '#fff'} strokeWidth={2.4} />
      </View>
      {!p.dead && (
        // (over its border: the frame takes the border's place)
        <View style={[styles.layers, framed && { top: 0, left: 0 }]}>
          <MiniLayers card={p} width={THUMB_W} height={THUMB_H} radius={r} mark={14} />
        </View>
      )}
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
  last,
}: {
  pot: Pot | undefined;
  /** places in a hand */
  size: number;
  /** what the hand is worth as it is now (null: don't show it) */
  value: HandScore | null;
  /** post ids that left in a hand that scored (they don't fall) */
  scoredIds: Set<string>;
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
      <View style={{ width: handWidth(size), height: THUMB_H + 6 }}>
        {Array.from({ length: size }, (_, i) => (
          <View key={i} style={[styles.slot, styles.empty, { left: placeX(i), width: THUMB_W, height: THUMB_H, borderRadius: THUMB_R }]} testID="hand-place" />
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
            {value.id !== 'none' && <OutlinedText style={[styles.lineText, { color: HIT_WORD }]} stroke={2} numberOfLines={1} testID="hand-name">{HAND_NAMES[value.id]}</OutlinedText>}
            <Brain size={15} />
            <OutlinedText style={styles.lineText} stroke={2} numberOfLines={1} testID="hand-total">
              {value.even !== undefined ? `${short(value.even)} × ${value.boss ? multText(value.even + value.boss.delta) : short(value.even)} = ${short(value.total)}` : value.mult === 1 ? short(value.points) : `${short(value.points)} × ${multText(value.mult)} = ${short(value.total)}`}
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
  layers: { position: 'absolute', top: -2, left: -2, width: THUMB_W, height: THUMB_H },
  empty: { borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.55)', backgroundColor: 'rgba(0,0,0,0.22)' },
  line: { height: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  lineText: { color: '#fff', fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
