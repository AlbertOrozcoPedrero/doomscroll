/**
 * The chain tracker (Seen hands): a floating photo strip on the post on screen, centred a bit below the
 * middle, with no box behind it:
 *   - the hand it is now as a white sticker ("DOUBLE"), and what it would pay right now ("+43 🧠", with a
 *     pink "×3" when there are likes). Nothing named while there's no hand yet.
 *   - the chain's posts as small cards of their pictures, in the order seen (a post with no picture yet:
 *     its category's colour and icon). Each run has a line in its category's colour under it; a liked post
 *     has a heart on its corner. A dashed slot at the end: the chain can still grow.
 * A card pops in when a post joins; cards that leave without scoring (a run of 1 that broke the chain) fall
 * away. Cards that leave because their hand scored are taken by the scoring moment (HandScoreLayer).
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import { Chain, chainRuns, HAND_NAMES, handNow, HandScore, RunType } from '../game/hands';
import { suitColor } from './HandChips';
import { Brain, Icon, ICON_COLOR, TypeIcon } from './Icons';
import { FONT, OutlinedText } from './AnimeText';
import { short } from '../theme';

/** a card's size at full scale (they shrink to fit a long chain) */
export const THUMB_W = 40;
export const THUMB_H = 56;
export const THUMB_GAP = 4;
/** between runs */
export const RUN_GAP = 10;
const MIN_W = 26;

/** A post's picture, by id (undefined: no picture: the category's colour and icon) */
export type ArtOf = (postId: string) => ImageSourcePropType | undefined;

const CROSS = ['#ffa24d', '#5ee07a', '#ff6b8a', '#5aa9ff'];

interface Placed {
  id: string;
  type: RunType;
  cross: boolean;
  liked: boolean;
  /** which run it's in (0 or 1) */
  run: number;
  x: number;
  w: number;
}

/** Where each card of the chain sits: one line, in the order seen, a gap between runs; smaller cards if they don't fit */
export function placeChain(chain: Chain, width: number, slot = true): { cards: Placed[]; w: number; total: number } {
  const runs = chainRuns(chain);
  const n = runs.reduce((a, r) => a + r.posts.length, 0) + (slot && n0(runs) ? 1 : 0);
  const gaps = Math.max(0, n - 1) * THUMB_GAP + Math.max(0, runs.length - 1) * (RUN_GAP - THUMB_GAP);
  const w = n ? Math.max(MIN_W, Math.min(THUMB_W, Math.floor((width - gaps) / n))) : THUMB_W;
  const cards: Placed[] = [];
  let x = 0;
  runs.forEach((run, r) => {
    if (r > 0) x += RUN_GAP - THUMB_GAP;
    for (const p of run.posts) {
      cards.push({ id: p.id, type: run.type, cross: p.type === 'any', liked: !!p.liked, run: r, x, w });
      x += w + THUMB_GAP;
    }
  });
  return { cards, w, total: n ? x + (slot && n0(runs) ? w : -THUMB_GAP) : 0 };
}
const n0 = (runs: { posts: unknown[] }[]) => runs.reduce((a, r) => a + r.posts.length, 0);

/** A liked post's heart, on its card's corner */
export function LikeBadge({ size }: { size: number }) {
  const s = Math.max(11, Math.round(size * 0.36));
  return (
    <View style={[styles.heart, { width: s, height: s, top: -s * 0.45, right: -s * 0.45 }]} testID="hand-like-badge">
      <Icon name="heart" size={s} fill={ICON_COLOR.heart} color="#fff" strokeWidth={2.4} shadow={false} />
    </View>
  );
}

/** One post as a small card: its picture, or its category's colour and icon (Crossover: the four colours) */
export function Thumb({ type, cross, art, w }: { type: RunType; cross?: boolean; art?: ImageSourcePropType; w: number }) {
  const h = Math.round((w * THUMB_H) / THUMB_W);
  const r = Math.round(w * 0.2);
  return (
    <View style={[styles.card, { width: w, height: h, borderRadius: r }]}>
      {art ? (
        <Image source={art} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      ) : cross || type === 'any' ? (
        <View style={[StyleSheet.absoluteFill, { flexDirection: 'row', flexWrap: 'wrap' }]}>
          {CROSS.map((c) => (
            <View key={c} style={{ width: '50%', height: '50%', backgroundColor: c }} />
          ))}
        </View>
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: suitColor(type) }]}>
          <TypeIcon type={type} size={Math.round(w * 0.55)} color="#fff" strokeWidth={2.4} />
        </View>
      )}
    </View>
  );
}

function LiveCard({ c, art }: { c: Placed; art?: ImageSourcePropType }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 160, useNativeDriver: true }).start();
  }, [pop]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  return (
    <Animated.View style={[styles.slot, { left: c.x, opacity: pop, transform: [{ scale }] }]} testID={`hand-chip-${c.id}`}>
      <Thumb type={c.type} cross={c.cross} art={art} w={c.w} />
      {c.liked && <LikeBadge size={c.w} />}
    </Animated.View>
  );
}

function FallingCard({ c, art, onDone }: { c: Placed; art?: ImageSourcePropType; onDone: () => void }) {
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
          left: c.x,
          opacity: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, 34] }) }, { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '22deg'] }) }],
        },
      ]}
      testID="hand-chip-falling"
    >
      <Thumb type={c.type} cross={c.cross} art={art} w={c.w} />
      {c.liked && <LikeBadge size={c.w} />}
    </Animated.View>
  );
}

export function HandTracker({
  chain,
  preview,
  scoredIds,
  width,
  chipsRef,
  artOf = () => undefined,
}: {
  chain: Chain;
  /** the waiting hand as it would score now (engine.waitingHand) */
  preview: HandScore | null;
  /** post ids that left the chain in a scored hand (they don't fall) */
  scoredIds: Set<string>;
  /** the most the strip may take */
  width: number;
  /** the cards' box (the scoring moment starts there) */
  chipsRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
  artOf?: ArtOf;
}) {
  const { cards, w, total } = placeChain(chain, width);
  const prev = useRef<Placed[]>([]);
  const [falling, setFalling] = useState<(Placed & { key: string })[]>([]);
  const seq = useRef(0);
  useEffect(() => {
    const now = new Set(cards.map((p) => p.id));
    const gone = prev.current.filter((p) => !now.has(p.id) && !scoredIds.has(p.id));
    if (gone.length) setFalling((f) => [...f, ...gone.map((g) => ({ ...g, key: `${g.id}-${++seq.current}` }))]);
    prev.current = cards;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chain]);
  const now = handNow(chain);
  const name = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!now) return;
    name.setValue(0.5);
    Animated.spring(name, { toValue: 1, friction: 4, tension: 180, useNativeDriver: true }).start();
  }, [now, name]);
  const h = Math.round((w * THUMB_H) / THUMB_W);
  // the runs' colour lines, under their cards
  const runLines = chainRuns(chain).map((run, r) => {
    const inRun = cards.filter((c) => c.run === r);
    return inRun.length ? { key: r, left: inRun[0].x, width: inRun[inRun.length - 1].x + w - inRun[0].x, color: run.type === 'any' ? '#b98cff' : suitColor(run.type) } : null;
  });
  const stripW = Math.max(total, falling.reduce((a, f) => Math.max(a, f.x + f.w), 0));
  return (
    <View style={styles.wrap} pointerEvents="none" testID="hand-tracker">
      {/* the hand now and what it would pay (kept in place while there's none, so the cards don't jump) */}
      <View style={styles.top}>
        {now && (
          <Animated.View style={[styles.sticker, { transform: [{ scale: name }, { rotate: '-4deg' }] }]}>
            <Text style={[styles.stickerText, { color: suitColor(chainRuns(chain)[0]?.type ?? 'any') }]} numberOfLines={1} testID="hand-now">
              {HAND_NAMES[now].toUpperCase()}
            </Text>
          </Animated.View>
        )}
        {now && preview && <Preview hand={preview} />}
      </View>
      <View style={{ width: stripW, height: h + 8 }} ref={chipsRef} collapsable={false}>
        {runLines.map((l) => l && <View key={l.key} style={[styles.runLine, { left: l.left, width: l.width, top: h + 4, backgroundColor: l.color }]} />)}
        {cards.map((c) => (
          <LiveCard key={c.id} c={c} art={artOf(c.id)} />
        ))}
        {/* the chain can still grow */}
        {cards.length > 0 && <View style={[styles.slot, styles.ghost, { left: total - w, width: w, height: h, borderRadius: Math.round(w * 0.2) }]} testID="hand-slot-next" />}
        {falling.map((c) => (
          <FallingCard key={c.key} c={c} art={artOf(c.id)} onDone={() => setFalling((f) => f.filter((x) => x.key !== c.key))} />
        ))}
      </View>
    </View>
  );
}

/** What the hand would pay now: "+43 🧠", and "×3" in pink when likes multiply it (the total already includes it) */
function Preview({ hand }: { hand: HandScore }) {
  return (
    <View style={styles.previewRow} testID="hand-preview">
      <OutlinedText style={styles.total} stroke={2.5} testID="hand-preview-total">
        {`+${short(hand.total)}`}
      </OutlinedText>
      <Brain size={17} />
      {hand.mult > 1 && (
        <OutlinedText style={styles.mult} stroke={2.5} testID="hand-preview-mult">
          {`×${hand.mult}`}
        </OutlinedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 8 },
  top: { height: 26, flexDirection: 'row', alignItems: 'center', gap: 8 },
  sticker: { backgroundColor: '#fff', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 1, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 0, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  stickerText: { fontFamily: FONT.black, fontSize: 15, letterSpacing: 0.3 },
  slot: { position: 'absolute', top: 0 },
  card: { overflow: 'hidden', borderWidth: 2, borderColor: '#fff', backgroundColor: '#222', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  center: { alignItems: 'center', justifyContent: 'center' },
  heart: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ghost: { borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.7)' },
  runLine: { position: 'absolute', height: 4, borderRadius: 2 },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  total: { color: '#ffd23f', fontSize: 17, fontVariant: ['tabular-nums'] },
  mult: { color: '#ff8aa0', fontSize: 16, marginLeft: 3 },
});
