/**
 * The pot strip: a floating row on the post on screen, centred, about two thirds of the way down (PostCard), with no
 * box behind it. One stack of cards per streak, in the order seen: its category's colour and icon (no pictures), the
 * ones before it peeking out behind, and how many it has on its corner. The cards keep one size: the newest stacks
 * pile on the right, and the oldest ones that don't fit fold into a "+X" on the left (X: how many posts).
 * No maths and no hints: the pot shows only what's in it.
 * Only the newest card moves: its stack pops in when a streak starts, or bumps when it grows. A pot an Ad breaks
 * burns away on the Ad's strip (the Skia burn); one the night ends with falls away; a pot that cashed out is taken
 * by the scoring moment (HandScoreLayer).
 */
import { Pic } from './Pic';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import { Pot, potStreaks } from '../game/hands';
import { TypeId } from '../game/types';
import { suitColor } from './HandChips';
import { Icon, ICON_COLOR, TypeIcon } from './Icons';
import { FONT } from './AnimeText';
import { BurningCard } from './BurningIcon';

/** a card's size at full scale (they shrink to fit a long pot) */
export const THUMB_W = 40;
export const THUMB_H = 56;
/** between stacks */
const STACK_GAP = 12;
/** how far each card behind the top one peeks out */
const PEEK = 3;
/** cards drawn behind the top one, at most */
const BEHIND = 2;
/** the "+X" on the left */
const FOLD_W = 34;

/** A post's picture, by id (undefined: no picture: the category's colour and icon) */
export type ArtOf = (postId: string) => ImageSourcePropType | undefined;

interface Stack {
  key: string;
  type: TypeId;
  /** its posts' ids, in order (the last is on top) */
  ids: string[];
  x: number;
}

/** The pot's streaks as stacks, left to right, the newest that fit in `width` (one card size), and the posts folded into "+X" */
export function placeStacks(pot: Pot | undefined, width: number): { stacks: Stack[]; w: number; total: number; folded: number } {
  const posts = pot?.posts ?? [];
  const { groups } = potStreaks(posts);
  const w = THUMB_W;
  const extra = (size: number) => Math.min(BEHIND, size - 1) * PEEK;
  const all: Omit<Stack, 'x'>[] = [];
  let i = 0;
  for (const g of groups) {
    all.push({ key: posts[i].id, type: g.type, ids: posts.slice(i, i + g.size).map((p) => p.id) });
    i += g.size;
  }
  // from the newest back, while they fit (leaving room for the "+X")
  const room = (n: number) => (n < all.length ? FOLD_W + STACK_GAP : 0);
  let shown = 0;
  let used = 0;
  for (let k = all.length - 1; k >= 0; k--) {
    const need = w + extra(all[k].ids.length) + (shown ? STACK_GAP : 0);
    if (shown > 0 && used + need + room(shown + 1) > width) break;
    used += need;
    shown++;
  }
  const keep = all.slice(all.length - shown);
  const folded = all.slice(0, all.length - shown).reduce((a, st) => a + st.ids.length, 0);
  let x = folded ? FOLD_W + STACK_GAP : 0;
  const stacks = keep.map((st) => {
    const out = { ...st, x };
    x += w + extra(st.ids.length) + STACK_GAP;
    return out;
  });
  return { stacks, w, total: stacks.length ? x - STACK_GAP : folded ? FOLD_W : 0, folded };
}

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

function StackCards({ st, w }: { st: Stack; w: number }) {
  const behind = Math.min(BEHIND, st.ids.length - 1);
  const h = Math.round((w * THUMB_H) / THUMB_W);
  return (
    <View style={{ width: w + behind * PEEK, height: h }}>
      {Array.from({ length: behind }, (_, b) => (
        <View key={b} style={[styles.slot, { left: (behind - b) * PEEK, top: 0, opacity: 0.55 + 0.2 * b }]}>
          <Thumb type={st.type} w={w} />
        </View>
      ))}
      <View style={[styles.slot, { left: 0, top: 0 }]}>
        <Thumb type={st.type} w={w} />
      </View>
      {st.ids.length > 1 && (
        <View style={[styles.count, { minWidth: Math.max(16, Math.round(w * 0.45)), height: Math.max(16, Math.round(w * 0.45)), borderRadius: w }]} testID={`pot-count-${st.key}`}>
          <Text style={[styles.countText, { fontSize: Math.max(10, Math.round(w * 0.3)) }]}>{st.ids.length}</Text>
        </View>
      )}
    </View>
  );
}

/** A stack; the one the newest post went on (`newest`) pops in (a new streak) or bumps (it grew), the rest stay still */
function LiveStack({ st, w, newest }: { st: Stack; w: number; newest: boolean }) {
  const pop = useRef(new Animated.Value(newest && st.ids.length === 1 ? 0 : 1)).current;
  const bump = useRef(new Animated.Value(1)).current;
  const size = st.ids.length;
  useEffect(() => {
    if (!newest) return;
    if (size === 1) {
      pop.setValue(0);
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 160, useNativeDriver: true }).start();
    } else {
      bump.setValue(1.18);
      Animated.spring(bump, { toValue: 1, friction: 4, tension: 200, useNativeDriver: true }).start();
    }
  }, [newest, size, pop, bump]);
  const scale = Animated.multiply(pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }), bump);
  return (
    <Animated.View style={[styles.slot, { left: st.x, opacity: pop, transform: [{ scale }] }]} testID={`pot-stack-${st.key}`} accessibilityHint={newest ? 'newest' : undefined}>
      <StackCards st={st} w={w} />
    </Animated.View>
  );
}

/** how long the lost pot burns, and between one stack starting to burn and the next */
export const POT_BURN = { wait: 220, burn: 900, stagger: 90 };

/** The pot an Ad broke: its stacks, as they were, burn away one after another (the Skia burn), then are gone */
function BurningPot({ pot, width }: { pot: Pot; width: number }) {
  const { stacks, w, total, folded } = placeStacks(pot, width);
  const h = Math.round((w * THUMB_H) / THUMB_W);
  const [lit, setLit] = useState(-1);
  const [gone, setGone] = useState(false);
  const fold = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const ts = stacks.map((_, k) => setTimeout(() => setLit(k), POT_BURN.wait + k * POT_BURN.stagger));
    Animated.timing(fold, { toValue: 0, delay: POT_BURN.wait, duration: POT_BURN.burn, useNativeDriver: true }).start();
    const end = setTimeout(() => setGone(true), POT_BURN.wait + stacks.length * POT_BURN.stagger + POT_BURN.burn);
    return () => {
      ts.forEach(clearTimeout);
      clearTimeout(end);
    };
    // (once: a new lost pot is a new strip)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (gone) return null;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: total, height: h }} testID="pot-burning">
      {folded > 0 && (
        <Animated.View style={[styles.slot, styles.fold, { width: FOLD_W, height: h, opacity: fold }]}>
          <Text style={styles.foldText}>{`+${folded}`}</Text>
        </Animated.View>
      )}
      {stacks.map((st, k) => {
        const behind = Math.min(BEHIND, st.ids.length - 1);
        return (
          <View key={st.key} style={[styles.slot, { left: st.x, width: w + behind * PEEK, height: h }]}>
            {Array.from({ length: behind }, (_, b) => (
              <View key={b} style={[styles.slot, { left: (behind - b) * PEEK, top: 0, opacity: 0.55 + 0.2 * b }]}>
                <BurningCard type={st.type} w={w} h={h} burning={lit >= k} burnMs={POT_BURN.burn} />
              </View>
            ))}
            <View style={[styles.slot, { left: 0, top: 0 }]}>
              <BurningCard type={st.type} w={w} h={h} burning={lit >= k} burnMs={POT_BURN.burn} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

function FallingStack({ st, w, onDone }: { st: Stack; w: number; onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 460, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(onDone);
  }, [t, onDone]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.slot,
        {
          left: st.x,
          opacity: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, 34] }) }, { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '22deg'] }) }],
        },
      ]}
      testID="pot-stack-falling"
    >
      <StackCards st={st} w={w} />
    </Animated.View>
  );
}

export function HandTracker({
  pot,
  scoredIds,
  width,
  chipsRef,
  artOf = () => undefined,
  lost,
}: {
  pot: Pot | undefined;
  /** the pot an Ad just broke: it burns */
  lost?: Pot;
  /** post ids that left the pot in a cash out (they don't fall) */
  scoredIds: Set<string>;
  /** the most the strip may take */
  width: number;
  /** the stacks' box (the scoring moment starts there) */
  chipsRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
  artOf?: ArtOf;
}) {
  const { stacks, w, total, folded } = placeStacks(pot, width);
  const prev = useRef<{ stacks: Stack[]; w: number }>({ stacks: [], w });
  const [falling, setFalling] = useState<(Stack & { fk: string; w: number })[]>([]);
  const seq = useRef(0);
  useEffect(() => {
    const now = new Set(stacks.flatMap((st) => st.ids));
    // a pot that left without cashing out falls (a stack whose posts are all gone, and didn't score)
    const gone = prev.current.stacks.filter((st) => st.ids.every((id) => !now.has(id) && !scoredIds.has(id)));
    const pw = prev.current.w;
    if (gone.length) setFalling((f) => [...f, ...gone.map((g) => ({ ...g, w: pw, fk: `${g.key}-${++seq.current}` }))]);
    prev.current = { stacks, w };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pot]);
  const h = Math.round((w * THUMB_H) / THUMB_W);
  const newestId = pot?.posts[pot.posts.length - 1]?.id;
  const stripW = Math.max(total, lost ? placeStacks(lost, width).total : 0, falling.reduce((a, f) => Math.max(a, f.x + f.w + BEHIND * PEEK), 0));
  return (
    <View style={styles.wrap} pointerEvents="none" testID="hand-tracker">
      <View style={{ width: stripW, height: h + 8 }} ref={chipsRef} collapsable={false}>
        {folded > 0 && (
          <View style={[styles.slot, styles.fold, { width: FOLD_W, height: h }]} testID="pot-folded">
            <Text style={styles.foldText}>{`+${folded}`}</Text>
          </View>
        )}
        {stacks.map((st) => (
          <LiveStack key={st.key} st={st} w={w} newest={!!newestId && st.ids.includes(newestId)} />
        ))}
        {lost && <BurningPot pot={lost} width={width} />}
        {falling.map((st) => (
          <FallingStack key={st.fk} st={st} w={st.w} onDone={() => setFalling((f) => f.filter((x) => x.fk !== st.fk))} />
        ))}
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
  count: { position: 'absolute', right: -6, bottom: -6, paddingHorizontal: 4, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 0, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  countText: { fontFamily: FONT.black, color: '#1a1030' },
  fold: { left: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.92)', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 0, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  foldText: { fontFamily: FONT.black, color: '#1a1030', fontSize: 14 },
});
