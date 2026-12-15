/**
 * Animation lab (main menu → Animations): replays the feed's effects on their own, so they're easy to watch
 * again and tune.
 *
 * Pick a hand (Double … Poker), what its posts look like (pictures, no pictures, with a #Duet post), how many
 * of them are liked and the speed, then:
 *   Build + score  the posts join the photo strip one by one (the real chain: hands.chainStep / likeInChain),
 *                  then the chain breaks and the hand scores with the real rules (scoreHand) and plays its
 *                  moment; the total lands in the 🧠 counter at the top
 *   Score now      the same hand's scoring moment straight away
 *   + pop          the floating +🧠 a Seen / Like gives
 * Tap the picture twice for the like heart (where you tap).
 *
 * Post page: pick a picture and try its filter, rarity and hashtag (sticker or stamp) the way they could look
 * on the art (components/PostLook). "Hide" folds the controls away to see the whole post.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, GestureResponderEvent, Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { getBalance } from '../game/balance';
import { Chain, ChainPost, chainPostId, chainStep, closeChain, duetId, HAND_IDS, HAND_NAMES, HandId, handOfPosts, HandScore, HandShape, likeInChain, scoreHand } from '../game/hands';
import { TYPE_MAP } from '../game/content';
import { TypeId } from '../game/types';
import { POST_ART } from '../components/postArt.generated';
import { HandTracker } from '../components/HandTracker';
import { HandScoreLayer, RESULT_EQ, SCORE_LOOKS, ScoreLook } from '../components/HandScoreLayer';
import { FloatingRewards, FloatItem } from '../components/FloatingRewards';
import { OutlinedText } from '../components/AnimeText';
import { FilterLayer, HashtagStamp, HashtagSticker, RarityFrame } from '../components/PostLook';
import { ViralFoil } from '../components/ViralFoil';
import { FILTERS, SEALS } from '../game/deck';
import { FilterId, Rarity, SealId } from '../game/types';
import { Brain, Icon, ICON_COLOR } from '../components/Icons';
import { colors, short } from '../theme';

type Look = 'pictures' | 'plain' | 'duet';
type Likes = 0 | 1 | 2 | 'all';
const LOOKS: { id: Look; label: string }[] = [
  { id: 'pictures', label: 'Pictures' },
  { id: 'plain', label: 'No pictures' },
  { id: 'duet', label: 'With a #Duet' },
];
const LIKES: { id: Likes; label: string }[] = [
  { id: 0, label: 'None' },
  { id: 1, label: '1' },
  { id: 2, label: '2' },
  { id: 'all', label: 'All' },
];
const PACES = [0.25, 0.5, 1, 2];
type Page = 'scoring' | 'post';
const PAGES: { id: Page; label: string }[] = [
  { id: 'scoring', label: 'Scoring' },
  { id: 'post', label: 'Post' },
];
const FILTER_IDS = Object.keys(FILTERS) as FilterId[];
const FILTER_CHIPS: { id: FilterId | 'none'; label: string }[] = [{ id: 'none', label: 'None' }, ...FILTER_IDS.map((id) => ({ id, label: FILTERS[id].name }))];
const RARITY_CHIPS: { id: Rarity; label: string }[] = [
  { id: 'common', label: 'Common' },
  { id: 'rare', label: 'Hyped' },
  { id: 'trending', label: 'Trending' },
  { id: 'viral', label: 'Viral' },
];
const SEAL_CHIPS: { id: SealId | 'none'; label: string }[] = [{ id: 'none', label: 'None' }, ...(Object.keys(SEALS) as SealId[]).map((id) => ({ id, label: SEALS[id].name }))];
type TagStyle = 'sticker' | 'stamp';
const TAG_STYLES: { id: TagStyle; label: string }[] = [
  { id: 'sticker', label: 'A · Sticker' },
  { id: 'stamp', label: 'B · Stamp' },
];
const ON_OFF: { id: 'on' | 'off'; label: string }[] = [
  { id: 'on', label: 'On' },
  { id: 'off', label: 'Off' },
];
/** each hand's runs */
const SHAPES: Record<HandId, number[]> = { double: [2], triple: [3], twoDoubles: [2, 2], full: [3, 2], poker: [4] };

/**
 * The posts of a lab hand, in the order they join the chain (ids "lab-<n>-<k>"; seen 3–9, like 5–9). With a
 * #Duet, the first post is a #duet post: its second place in the chain is its copy (duetId), right after it.
 */
export function labPosts(hand: HandId, look: Look, likes: Likes, n: number): ChainPost[] {
  const runTypes: TypeId[] = look === 'plain' ? ['pets', 'food'] : ['fitness', 'pets'];
  const posts: ChainPost[] = [];
  SHAPES[hand].forEach((size, r) => {
    for (let i = 0; i < size; i++) {
      const k = posts.length;
      if (look === 'duet' && r === 0 && i === 1) {
        posts.push({ ...posts[0], id: duetId(posts[0].id) });
        continue;
      }
      posts.push({ id: `lab-${n}-${k}`, type: runTypes[r], seen: 3 + ((k * 5 + n) % 7), like: 5 + ((k * 3 + n) % 5) });
    }
  });
  // (a #duet copy is liked with its post)
  const liked = (k: number): boolean => likes === 'all' || (likes === 1 && k === 0) || (likes === 2 && (k === 0 || k === posts.length - 1)) || (posts[k].id.endsWith('~duet') && liked(k - 1));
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
  const [scoreLook, setScoreLook] = useState<ScoreLook>('burst');
  const [resultEq, setResultEq] = useState<'eq' | 'plain'>(RESULT_EQ ? 'eq' : 'plain');
  const [chain, setChain] = useState<Chain>({});
  const [queue, setQueue] = useState<HandScore[]>([]);
  const [scored, setScored] = useState<Set<string>>(new Set());
  const [earned, setEarned] = useState(0);
  const [floats, setFloats] = useState<FloatItem[]>([]);
  const [hearts, setHearts] = useState<{ key: number; x: number; y: number }[]>([]);
  const [page, setPage] = useState<Page>('scoring');
  const [hidden, setHidden] = useState(false);
  const [panelH, setPanelH] = useState(0);
  const [pic, setPic] = useState(3);
  const [filter, setFilter] = useState<FilterId | 'none'>('none');
  const [rarity, setRarity] = useState<Rarity>('common');
  const [seal, setSeal] = useState<SealId | 'none'>('none');
  const [tagStyle, setTagStyle] = useState<TagStyle>('sticker');
  const [badges, setBadges] = useState<'on' | 'off'>('on');
  const lastTap = useRef(0);
  const run = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const bump = useRef(new Animated.Value(0)).current;
  const fitness = POST_ART.fitness ?? [];
  const bg = fitness.length ? fitness[pic % fitness.length] : undefined;
  const posting = page === 'post';
  // the caption sits above the controls (or at the bottom when they're folded away)
  const captionBottom = hidden ? insets.bottom + 18 : panelH + 14;
  // pictures for the lab's fitness posts (by id: a different one per post)
  const artOf = useMemo(() => {
    const types = new Map<string, TypeId>();
    return Object.assign(
      (id: string) => {
        const own = chainPostId(id);
        if (types.get(own) !== 'fitness') return undefined;
        const k = Number(own.split('-')[2] ?? 0) + Number(own.split('-')[1] ?? 0);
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
    const hs = shapes.map((s) => scoreHand(b, s, n, (t) => TYPE_MAP[t].icon));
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
    // (a #duet copy joins with its post, in the same beat)
    let beat = 0;
    posts.forEach((p, k) => {
      const copy = p.id.endsWith('~duet');
      if (!copy) beat++;
      timers.current.push(
        setTimeout(() => {
          const s = chainStep(c, { kind: 'post', post: { ...p, liked: false, like: undefined } });
          c = s.chain;
          if (p.liked) c = likeInChain(c, chainPostId(p.id), p.like ?? 0);
          setChain(c);
          if (!copy) setFloats((f) => [...f, { key: Date.now() + k, amount: p.seen + (p.liked ? p.like ?? 0 : 0) }]);
          if (s.hands.length) score(s.hands, k + 1);
        }, step * beat),
      );
    });
    // then a break (an ad): what's waiting scores
    timers.current.push(
      setTimeout(() => {
        const s = closeChain(c);
        setChain(s.chain);
        if (s.hands.length) score(s.hands, posts.length);
      }, step * (beat + 1.6)),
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
        {bg !== undefined ? <Image source={bg} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="cover" /> : <LinearGradient colors={TYPE_MAP.fitness.colors[0]} style={StyleSheet.absoluteFill} />}
        <LinearGradient colors={['rgba(94,224,122,0.15)', 'rgba(19,154,95,0.25)']} style={StyleSheet.absoluteFill} />
        {posting && (rarity === 'viral' || rarity === 'trending') && <ViralFoil art={bg} width={W} height={H} light={rarity === 'trending'} />}
        {posting && <FilterLayer filter={filter === 'none' ? undefined : filter} art={bg} width={W} height={H} badge={badges === 'on'} badgeTop={insets.top + 48} />}
        <LinearGradient colors={['rgba(0,0,0,0.6)', 'rgba(0,0,0,0)']} style={[styles.shade, { top: 0, height: insets.top + 120 }]} />
        {posting && <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.7)']} style={[styles.shade, { bottom: 0, height: captionBottom + 160 }]} />}
      </Pressable>

      {/* the post: its hashtag (stamp on the art, or a sticker in the caption), its caption, its rarity frame */}
      {posting && (
        <>
          {seal !== 'none' && tagStyle === 'stamp' && <HashtagStamp seal={seal} style={{ right: 24, top: H * 0.42 }} />}
          <View style={[styles.caption, { bottom: captionBottom }]} pointerEvents="none" testID="anim-lab-caption">
            {seal !== 'none' && tagStyle === 'sticker' && <HashtagSticker seal={seal} />}
            <View style={styles.chan}>
              <View style={styles.avatar} />
              <Text style={styles.chanName}>{pic % Math.max(1, fitness.length) < 11 ? '@freya.fit' : '@kaede.lifts'}</Text>
            </View>
            <Text style={styles.captionText}>pump check, don't skip leg day 😤</Text>
          </View>
          <RarityFrame rarity={rarity} width={W} height={H} badge={badges === 'on'} badgeTop={insets.top + 34} />
        </>
      )}

      {/* top: back, the 🧠 counter (hands land here; Scoring page) */}
      <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <Pressable onPress={onBack} hitSlop={10} style={styles.back} testID="anim-lab-back">
          <View style={{ transform: [{ rotate: '180deg' }] }}>
            <Icon name="arrow" size={18} color="#fff" />
          </View>
          <Text style={styles.backText}>Animations</Text>
        </Pressable>
        <Animated.View style={[styles.counter, { opacity: posting ? 0 : 1, transform: [{ scale: bump.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.3, 1] }) }] }]} testID="anim-lab-earned">
          <Brain size={22} />
          <OutlinedText style={styles.counterNum} stroke={2.5}>{short(earned)}</OutlinedText>
        </Animated.View>
      </View>

      {/* the photo strip (higher than on a post, at 60%: the controls take the bottom here) */}
      <View style={[styles.strip, { top: H * 0.3, opacity: posting ? 0 : 1 }]} pointerEvents="none">
        <HandTracker chain={chain} preview={preview} scoredIds={scored} width={W - 2 * 56} artOf={artOf} />
      </View>

      <FloatingRewards items={floats} onDone={(key) => setFloats((f) => f.filter((x) => x.key !== key))} />
      {hearts.map((h) => (
        <TapHeart key={h.key} x={h.x} y={h.y} onDone={() => setHearts((hs) => hs.filter((x) => x.key !== h.key))} />
      ))}


      {/* the controls */}
      {hidden && (
        <Pressable style={[styles.unfold, { top: insets.top + 6 }]} onPress={() => setHidden(false)} testID="anim-lab-show">
          <Text style={styles.btnText}>Controls ▴</Text>
        </Pressable>
      )}
      <View style={[styles.panel, { paddingBottom: insets.bottom + 12 }, hidden && styles.gone]} onLayout={(e) => setPanelH(e.nativeEvent.layout.height)}>
        <View style={styles.tabs}>
          {PAGES.map((pg) => (
            <Pressable key={pg.id} onPress={() => setPage(pg.id)} style={[styles.tab, page === pg.id && styles.tabOn]} testID={`anim-lab-page-${pg.id}`}>
              <Text style={[styles.tabText, page === pg.id && styles.chipTextOn]}>{pg.label}</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => setHidden(true)} style={styles.hide} hitSlop={8} testID="anim-lab-hide">
            <Text style={styles.chipText}>Hide ▾</Text>
          </Pressable>
        </View>
        {posting ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {fitness.map((src, i) => (
                <Pressable key={i} onPress={() => setPic(i)} style={[styles.thumb, pic === i && styles.thumbOn]} testID={`anim-lab-pic-${i}`}>
                  <Image source={src} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="cover" />
                </Pressable>
              ))}
            </ScrollView>
            <Chips label="Filter" items={FILTER_CHIPS} value={filter} onPick={setFilter} testID="anim-lab-filter" />
            <Chips label="Rarity" items={RARITY_CHIPS} value={rarity} onPick={setRarity} testID="anim-lab-rarity" />
            <Chips label="#Tag" items={SEAL_CHIPS} value={seal} onPick={setSeal} testID="anim-lab-seal" />
            <Chips label="Shown" items={TAG_STYLES} value={tagStyle} onPick={setTagStyle} testID="anim-lab-tagstyle" />
            <Chips label="Badges" items={ON_OFF} value={badges} onPick={setBadges} testID="anim-lab-badges" />
          </>
        ) : (
          <>
            <Chips label="Style" items={SCORE_LOOKS} value={scoreLook} onPick={setScoreLook} testID="anim-lab-style" />
            <Chips label="Result" items={[{ id: 'eq' as const, label: '= 243' }, { id: 'plain' as const, label: '243' }]} value={resultEq} onPick={setResultEq} testID="anim-lab-result" />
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
          </>
        )}
      </View>

      {/* (over the controls, so the whole moment shows) */}
      <HandScoreLayer
        queue={queue}
        to={counter}
        screenW={W}
        pace={pace}
        look={scoreLook}
        resultEq={resultEq === 'eq'}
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
  gone: { opacity: 0, pointerEvents: 'none' },
  unfold: { position: 'absolute', right: 14, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(11,11,18,0.8)' },
  tabs: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tab: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 12, backgroundColor: colors.surface2 },
  tabOn: { backgroundColor: colors.accent },
  tabText: { color: 'rgba(255,255,255,0.75)', fontWeight: '900', fontSize: 14 },
  hide: { marginLeft: 'auto', paddingHorizontal: 10, paddingVertical: 6 },
  thumb: { width: 46, height: 64, borderRadius: 9, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  thumbOn: { borderColor: '#fff' },
  caption: { position: 'absolute', left: 16, right: 70, gap: 7 },
  chan: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#139a5f', borderWidth: 2, borderColor: '#fff' },
  chanName: { color: '#fff', fontWeight: '900', fontSize: 15 },
  captionText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
