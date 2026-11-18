import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BedroomStage, StagePhase } from '../components/BedroomStage';
import { FloatingRewards, FloatItem } from '../components/FloatingRewards';
import { Hud, HUD_HEIGHT } from '../components/Hud';
import { PostCard } from '../components/PostCard';
import { SavedTray } from '../components/SavedTray';
import { ASLEEP_QUIPS, BATTERY_QUIPS } from '../game/content';
import {
  canFollow,
  ctxFromSave,
  finishNight,
  followCurrent,
  likeCurrent,
  likeSaved,
  nextPost,
  reportCurrent,
  saveCurrent,
  startNight,
  tick,
} from '../game/engine';
import { NightResult, NightState, SaveData } from '../game/types';
import { colors } from '../theme';

interface Props {
  save: SaveData;
  onFinish: (result: NightResult) => void;
}

const haptic = (fn: () => Promise<void>) => {
  if (Platform.OS === 'web') return;
  fn().catch(() => {});
};

const HINTS = [
  'Swipe up for the next post 👆',
  'Double-tap the picture or press ❤️ to collect the like bonus',
  '🚩 Report = less of this type · ➕ Follow = more of this channel',
  '🔗 Like a combo post and the next matching post gets multiplied',
];

const AD_HINT = '📢 Ads drain dopamine and make you sleepy. Just swipe past.';

export function NightScreen({ save, onFinish }: Props) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const ctx = useMemo(() => ctxFromSave(save), [save]);
  const [night, setNightState] = useState<NightState>(() => startNight(save));
  const nightRef = useRef(night);
  const [phase, setPhase] = useState<StagePhase>('intro');
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const [showEnd, setShowEnd] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [floats, setFloats] = useState<FloatItem[]>([]);
  const floatKey = useRef(0);
  const [quip] = useState(() => Math.random());

  const setNight = useCallback((n: NightState) => {
    nightRef.current = n;
    setNightState(n);
  }, []);

  const pushFloat = useCallback((amount: number, label?: string) => {
    if (amount === 0) return;
    const key = ++floatKey.current;
    setFloats((f) => [...f.slice(-3), { key, amount, label }]);
  }, []);
  const removeFloat = useCallback((key: number) => setFloats((f) => f.filter((x) => x.key !== key)), []);

  // ---- swipe pager: exactly one post forward per swipe ----
  const drag = useRef(new Animated.Value(0)).current;
  const busy = useRef(false);

  const canSwipe = () => phaseRef.current === 'playing' && !nightRef.current.ended && !busy.current;

  const goNext = useCallback(() => {
    if (!canSwipe()) return;
    busy.current = true;
    Animated.timing(drag, { toValue: -H, duration: 230, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => {
      const next = nextPost(ctx, nightRef.current);
      setNight(next);
      const seen = next.posts[next.index];
      if (seen) {
        pushFloat(seen.viewReward, seen.boost > 1 ? `⚡×${seen.boost}` : undefined);
        if (seen.boost > 1 || seen.rarity === 'viral') haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
        else if (seen.viewReward < 0) haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
        else haptic(() => Haptics.selectionAsync());
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx, H, pushFloat, setNight]);

  // Reset the drag only once React has rendered the new post in place.
  useLayoutEffect(() => {
    drag.setValue(0);
    busy.current = false;
  }, [night.index, drag]);

  const snapBack = () => Animated.spring(drag, { toValue: 0, useNativeDriver: true, friction: 7 }).start();

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => canSwipe() && Math.abs(g.dy) > 10 && Math.abs(g.dy) > Math.abs(g.dx) * 1.2,
        onPanResponderMove: (_, g) => drag.setValue(g.dy < 0 ? g.dy : g.dy * 0.15),
        onPanResponderRelease: (_, g) => (g.dy < -H * 0.14 || g.vy < -0.6 ? goNext() : snapBack()),
        onPanResponderTerminate: snapBack,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [H, goNext],
  );

  // Keyboard/wheel support for web testing.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === ' ' || e.key === 'ArrowUp') goNext();
    };
    let lastWheel = 0;
    const onWheel = (e: WheelEvent) => {
      const now = Date.now();
      if (e.deltaY > 20 && now - lastWheel > 400) {
        lastWheel = now;
        goNext();
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', onWheel);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('wheel', onWheel);
    };
  }, [goNext]);

  // ---- actions ----
  const act = (fn: (n: NightState) => NightState, after?: (before: NightState, n: NightState) => void) => {
    const before = nightRef.current;
    const n = fn(before);
    if (n === before) return;
    setNight(n);
    after?.(before, n);
  };

  const onLike = () =>
    act(likeCurrent, (b) => {
      pushFloat(b.posts[b.index].likeReward, '❤️');
      haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
    });
  const onReport = () => act((n) => reportCurrent(ctx, n), () => haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)));
  const onFollow = () => act((n) => followCurrent(ctx, n), () => haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)));
  const onSave = () => act(saveCurrent, () => haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)));
  const onLikeSaved = (id: string) =>
    act(
      (n) => likeSaved(n, id),
      (b) => {
        const p = b.saved.find((x) => x.id === id);
        if (p) pushFloat(p.likeReward, '🔖❤️');
        haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
      },
    );

  // ---- idle drowsiness ----
  useEffect(() => {
    let active = AppState.currentState === 'active' || Platform.OS === 'web';
    const sub = AppState.addEventListener('change', (s) => (active = s === 'active'));
    const id = setInterval(() => {
      if (!active || phaseRef.current !== 'playing' || nightRef.current.ended || trayOpenRef.current) return;
      setNight(tick(ctx, nightRef.current, 1));
    }, 1000);
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [ctx, setNight]);
  const trayOpenRef = useRef(false);
  trayOpenRef.current = trayOpen;

  // ---- night end → outro ----
  useEffect(() => {
    if (night.ended && phase === 'playing') {
      setTrayOpen(false);
      haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
      setPhase(night.ended === 'battery' ? 'outro-battery' : 'outro-asleep');
    }
  }, [night.ended, phase]);

  const current = night.posts[night.index];
  const upcoming = night.posts[night.index + 1];
  const counts = { likes: night.likesLeft, reports: night.reportsLeft, follows: night.followsLeft, saves: night.savesLeft };
  const topOffset = insets.top + HUD_HEIGHT;

  const card = (p: typeof current, role: 'current' | 'next') =>
    p && (
      <Animated.View
        key={p.id}
        style={[StyleSheet.absoluteFill, { transform: [{ translateY: role === 'current' ? drag : Animated.add(drag, H) }] }]}
        pointerEvents={role === 'current' ? 'auto' : 'none'}
      >
        <PostCard
          post={p}
          width={W}
          height={H}
          topOffset={topOffset}
          bottomInset={insets.bottom}
          counts={counts}
          canFollow={role === 'current' && canFollow(night)}
          isFollowing={night.followed.includes(p.channelId)}
          hint={night.day === 1 && role === 'current' ? (p.type === 'ads' ? AD_HINT : HINTS[night.index]) : undefined}
          onLike={onLike}
          onReport={onReport}
          onFollow={onFollow}
          onSave={onSave}
        />
      </Animated.View>
    );

  const quips = night.ended === 'battery' ? BATTERY_QUIPS : ASLEEP_QUIPS;

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      <BedroomStage
        width={W}
        height={H}
        phase={phase}
        onIntroDone={() => {
          setPhase('playing');
          const first = nightRef.current.posts[0];
          if (first) pushFloat(first.viewReward);
        }}
        onOutroDone={() => setShowEnd(true)}
      >
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} {...pan.panHandlers} testID="feed">
          {card(upcoming, 'next')}
          {card(current, 'current')}
          <Hud night={night} topInset={insets.top} onOpenSaved={() => setTrayOpen(true)} />
          <FloatingRewards items={floats} onDone={removeFloat} />
        </View>
      </BedroomStage>

      <SavedTray visible={trayOpen} saved={night.saved} likesLeft={night.likesLeft} onLike={onLikeSaved} onClose={() => setTrayOpen(false)} />

      {showEnd && night.ended && (
        <View style={styles.endOverlay} testID="night-end">
          <Text style={styles.endEmoji}>{night.ended === 'battery' ? '🪫' : '😴'}</Text>
          <Text style={styles.endTitle}>{night.ended === 'battery' ? 'Phone died' : 'You fell asleep'}</Text>
          <Text style={styles.endQuip}>{quips[Math.floor(quip * quips.length)]}</Text>
          <Pressable style={styles.wakeBtn} onPress={() => onFinish(finishNight(ctx, nightRef.current))} testID="wake-button">
            <Text style={styles.wakeText}>Wake up ☀️</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  endOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  endEmoji: { fontSize: 88 },
  endTitle: { color: '#fff', fontSize: 32, fontWeight: '900', marginTop: 12 },
  endQuip: { color: '#ddd', fontSize: 16, textAlign: 'center', marginTop: 16, lineHeight: 22 },
  wakeBtn: { marginTop: 36, backgroundColor: colors.dopamine, paddingHorizontal: 32, paddingVertical: 14, borderRadius: 28 },
  wakeText: { color: '#1a1a1a', fontWeight: '900', fontSize: 18 },
});
