/**
 * Animation lab (main menu → Animations): replays the feed's effects on their own, so they're easy to watch
 * again and tune.
 *
 * Pick a hand (Double … Poker), what its posts look like (pictures, no pictures, with a Crossover), how many
 * of them are liked and the speed, then:
 *   Build + score  the posts join the photo strip one by one (the real chain: hands.chainStep / likeInChain),
 *                  then the chain breaks and the hand scores with the real rules (scoreHand) and plays its
 *                  moment; the total lands in the 🧠 counter at the top
 *   Score now      the same hand's scoring moment straight away
 *   + pop          the floating +🧠 a Seen / Like gives
 * Tap the picture twice for the like heart (where you tap).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, GestureResponderEvent, Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { getBalance } from '../game/balance';
import { Chain, ChainPost, chainStep, closeChain, HAND_IDS, HAND_NAMES, HandId, handOfPosts, HandScore, HandShape, likeInChain, RunType, scoreHand } from '../game/hands';
import { TYPE_MAP } from '../game/content';
import { TypeId } from '../game/types';
import { POST_ART } from '../components/postArt.generated';
import { HandTracker } from '../components/HandTracker';
import { HandScoreLayer } from '../components/HandScoreLayer';
import { FloatingRewards, FloatItem } from '../components/FloatingRewards';
import { Halftone, OutlinedText } from '../components/AnimeText';
import { Brain, Icon, ICON_COLOR } from '../components/Icons';
import { colors, short } from '../theme';

type Look = 'pictures' | 'plain' | 'crossover';
type Likes = 0 | 1 | 2 | 'all';
const LOOKS: { id: Look; label: string }[] = [
  { id: 'pictures', label: 'Pictures' },
  { id: 'plain', label: 'No pictures' },
  { id: 'crossover', label: 'Crossover' },
];
const LIKES: { id: Likes; label: string }[] = [
  { id: 0, label: 'None' },
  { id: 1, label: '1' },
  { id: 2, label: '2' },
  { id: 'all', label: 'All' },
];
const PACES = [0.25, 0.5, 1, 2];
/** each hand's runs */
const SHAPES: Record<HandId, number[]> = { double: [2], triple: [3], twoDoubles: [2, 2], full: [3, 2], poker: [4] };

/** The posts of a lab hand, in the order they're seen (ids "lab-<n>-<k>"; seen 3–9, like 5–9) */
export function labPosts(hand: HandId, look: Look, likes: Likes, n: number): ChainPost[] {
  const runTypes: TypeId[] = look === 'plain' ? ['pets', 'food'] : ['fitness', 'pets'];
  const posts: ChainPost[] = [];
  SHAPES[hand].forEach((size, r) => {
    for (let i = 0; i < size; i++) {
      const k = posts.length;
      // Crossover: the first run's 2nd post counts as any category
      const type: RunType = look === 'crossover' && r === 0 && i === 1 ? 'any' : runTypes[r];
      posts.push({ id: `lab-${n}-${k}`, type, seen: 3 + ((k * 5 + n) % 7), like: 5 + ((k * 3 + n) % 5) });
    }
  });
  const liked = (k: number) => likes === 'all' || (likes === 1 && k === 0) || (likes === 2 && (k === 0 || k === posts.length - 1));
  return posts.map((p, k) => (liked(k) ? { ...p, liked: true } : { ...p, like: undefined }));
}

function Chips<T extends string | number>({ label, items, value, onPick, testID }: { label: string; items: { id: T; label: string }[]; value: T; onPick: (v: T) => void; testID: string }) {
  return (
    <View style={styles.chipRow}>
      <Text style={styles.chipLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {items.map((it) => (
          <Pressable key={String(it.id)} onPress={() => onPick(it.id)} style={[styles.chip, value === it.id && styles.chipOn]} testID={`${testID}-${it.id}`}>
            <Text style={[styles.chipText, value === it.id && styles.chipTextOn]}>{it.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/** the double-tap heart, where you tapped */
function TapHeart({ x, y, onDone }: { x: number; y: number; onDone: () => void }) {
  const v = useRef(new Animated.Value(0)).current;
  const tilt = useRef(Math.random() * 30 - 15).current;
  useEffect(() => {
    Animated.sequence([
      Animated.spring(v, { toValue: 1, useNativeDriver: true, friction: 4 }),
      Animated.timing(v, { toValue: 0, duration: 250, delay: 250, useNativeDriver: true }),
    ]).start(onDone);
  }, [v, onDone]);
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: x - 60, top: y - 60, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.2] }) }, { rotate: `${tilt}deg` }] }}>
      <Icon name="heart" size={120} fill={ICON_COLOR.heart} strokeWidth={1.2} />
    </Animated.View>
  );
}

export function AnimationLabScreen({ onBack }: { onBack: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const b = getBalance();
  const [hand, setHand] = useState<HandId>('triple');
  const [look, setLook] = useState<Look>('pictures');
  const [likes, setLikes] = useState<Likes>(1);
  const [pace, setPace] = useState(1);
  const [chain, setChain] = useState<Chain>({});
  const [queue, setQueue] = useState<HandScore[]>([]);
  const [scored, setScored] = useState<Set<string>>(new Set());
  const [earned, setEarned] = useState(0);
  const [floats, setFloats] = useState<FloatItem[]>([]);
  const [hearts, setHearts] = useState<{ key: number; x: number; y: number }[]>([]);
  const lastTap = useRef(0);
  const run = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const bump = useRef(new Animated.Value(0)).current;
  const fitness = POST_ART.fitness ?? [];
  const bg = fitness[3 % Math.max(1, fitness.length)];
  // pictures for the lab's fitness posts (by id: a different one per post)
  const artOf = useMemo(() => {
    const types = new Map<string, RunType>();
    return Object.assign(
      (id: string) => {
        const t = types.get(id);
        if (t !== 'fitness' && t !== 'any') return undefined;
        const k = Number(id.split('-')[2] ?? 0) + Number(id.split('-')[1] ?? 0);
        return fitness.length ? fitness[k % fitness.length] : undefined;
      },
      { types },
    );
  }, [fitness]);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clear, []);

  const score = (shapes: HandShape[], n: number) => {
    const hs = shapes.map((s) => scoreHand(b, s, n, (t) => (t === 'any' ? '⭐' : TYPE_MAP[t].icon)));
    setScored((s) => new Set([...s, ...hs.flatMap((h) => h.postIds)]));
    setQueue((q) => [...q, ...hs]);
  };

  const remember = (posts: ChainPost[]) => posts.forEach((p) => artOf.types.set(p.id, p.type));

  /** the posts join the strip one by one (the real chain), then the chain breaks and the hand scores */
  const buildAndScore = () => {
    clear();
    const n = ++run.current;
    const posts = labPosts(hand, look, likes, n);
    remember(posts);
    let c: Chain = {};
    setChain(c);
    const step = 520 / pace;
    posts.forEach((p, k) => {
      timers.current.push(
        setTimeout(() => {
          const s = chainStep(c, { kind: 'post', post: { ...p, liked: false, like: undefined } });
          c = s.chain;
          if (p.liked) c = likeInChain(c, p.id, p.like ?? 0);
          setChain(c);
          setFloats((f) => [...f, { key: Date.now() + k, amount: p.seen + (p.liked ? p.like ?? 0 : 0) }]);
          if (s.hands.length) score(s.hands, k + 1);
        }, step * (k + 1)),
      );
    });
    // then a break (an ad): what's waiting scores
    timers.current.push(
      setTimeout(() => {
        const s = closeChain(c);
        setChain(s.chain);
        if (s.hands.length) score(s.hands, posts.length);
      }, step * (posts.length + 1.6)),
    );
  };

  /** the hand's moment right away (no strip) */
  const scoreNow = () => {
    clear();
    const n = ++run.current;
    const posts = labPosts(hand, look, likes, n);
    remember(posts);
    setChain({});
    const shape = handOfPosts(posts);
    if (shape) score([shape], posts.length);
  };

  const onTap = (e: GestureResponderEvent) => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      lastTap.current = 0;
      setHearts((h) => [...h, { key: now, x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }]);
    } else lastTap.current = now;
  };

  // what the waiting hand would pay now (the strip's score)
  const preview = useMemo(() => {
    const shape = closeChain(chain).hands[0];
    return shape ? scoreHand(b, shape, 0) : null;
  }, [chain, b]);
  const counter = { x: 22 + 26, y: insets.top + 64 };

  return (
    <View style={StyleSheet.absoluteFill} testID="anim-lab">
      <Pressable onPress={onTap} style={StyleSheet.absoluteFill} testID="anim-lab-post">
        {bg !== undefined ? <Image source={bg} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <LinearGradient colors={TYPE_MAP.fitness.colors[0]} style={StyleSheet.absoluteFill} />}
        <LinearGradient colors={['rgba(94,224,122,0.15)', 'rgba(19,154,95,0.25)']} style={StyleSheet.absoluteFill} />
        <Halftone width={W} height={H} />
        <LinearGradient colors={['rgba(0,0,0,0.6)', 'rgba(0,0,0,0)']} style={[styles.shade, { top: 0, height: insets.top + 120 }]} />
      </Pressable>

      {/* top: back, the 🧠 counter (hands land here) */}
      <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <Pressable onPress={onBack} hitSlop={10} style={styles.back} testID="anim-lab-back">
          <View style={{ transform: [{ rotate: '180deg' }] }}>
            <Icon name="arrow" size={18} color="#fff" />
          </View>
          <Text style={styles.backText}>Animations</Text>
        </Pressable>
        <Animated.View style={[styles.counter, { transform: [{ scale: bump.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.3, 1] }) }] }]} testID="anim-lab-earned">
          <Brain size={22} />
          <OutlinedText style={styles.counterNum} stroke={2.5}>{short(earned)}</OutlinedText>
        </Animated.View>
      </View>

      {/* the photo strip (higher than on a post, at 60%: the controls take the bottom here) */}
      <View style={[styles.strip, { top: H * 0.3 }]} pointerEvents="none">
        <HandTracker chain={chain} preview={preview} scoredIds={scored} width={W - 2 * 56} artOf={artOf} />
      </View>

      <FloatingRewards items={floats} onDone={(key) => setFloats((f) => f.filter((x) => x.key !== key))} />
      {hearts.map((h) => (
        <TapHeart key={h.key} x={h.x} y={h.y} onDone={() => setHearts((hs) => hs.filter((x) => x.key !== h.key))} />
      ))}


      {/* the controls */}
      <View style={[styles.panel, { paddingBottom: insets.bottom + 12 }]}>
        <Chips label="Hand" items={HAND_IDS.map((id) => ({ id, label: HAND_NAMES[id] }))} value={hand} onPick={setHand} testID="anim-lab-hand" />
        <Chips label="Posts" items={LOOKS} value={look} onPick={setLook} testID="anim-lab-look" />
        <Chips label="Likes" items={LIKES} value={likes} onPick={setLikes} testID="anim-lab-likes" />
        <Chips label="Speed" items={PACES.map((p) => ({ id: p, label: `${p}×` }))} value={pace} onPick={setPace} testID="anim-lab-pace" />
        <View style={styles.actions}>
          <Pressable style={[styles.btn, styles.primary]} onPress={buildAndScore} testID="anim-lab-build">
            <Text style={styles.btnText}>▶ Build + score</Text>
          </Pressable>
          <Pressable style={styles.btn} onPress={scoreNow} testID="anim-lab-score">
            <Text style={styles.btnText}>Score now</Text>
          </Pressable>
          <Pressable style={[styles.btn, styles.btnRow]} onPress={() => setFloats((f) => [...f, { key: Date.now(), amount: 4 + (Date.now() % 9) }])} testID="anim-lab-pop">
            <Text style={styles.btnText}>+</Text>
            <Brain size={18} />
          </Pressable>
        </View>
        <Text style={styles.hint}>Double-tap the picture for the like heart · tap a scoring hand to speed it up</Text>
      </View>

      {/* (over the controls, so the whole moment shows) */}
      <HandScoreLayer
        queue={queue}
        to={counter}
        screenW={W}
        pace={pace}
        artOf={artOf}
        onHaptic={() => {}}
        onLand={(h) => {
          setEarned((e) => e + h.extra);
          bump.setValue(0);
          Animated.timing(bump, { toValue: 1, duration: 360, useNativeDriver: true }).start();
        }}
        onNext={() => setQueue((q) => q.slice(1))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute', left: 0, right: 0 },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 16, gap: 10 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  backText: { color: '#fff', fontWeight: '900', fontSize: 17 },
  counter: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  counterNum: { color: colors.dopamine, fontSize: 24, fontVariant: ['tabular-nums'] },
  strip: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 12, paddingHorizontal: 12, gap: 8, backgroundColor: 'rgba(11,11,18,0.88)', borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chipLabel: { color: colors.textDim, fontWeight: '800', fontSize: 13, width: 52 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.surface2 },
  chipOn: { backgroundColor: colors.accent2 },
  chipText: { color: 'rgba(255,255,255,0.75)', fontWeight: '800', fontSize: 13 },
  chipTextOn: { color: '#fff' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  btn: { flex: 1, paddingVertical: 12, borderRadius: 16, alignItems: 'center', backgroundColor: colors.surface2 },
  primary: { flex: 1.6, backgroundColor: colors.accent },
  btnRow: { flexDirection: 'row', justifyContent: 'center', gap: 2 },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  hint: { color: colors.textDim, fontSize: 11.5, textAlign: 'center' },
});
