import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  FlatList,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ListViewToken,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FloatingRewards, FloatItem } from '../components/FloatingRewards';
import { Hud } from '../components/Hud';
import { PostCard } from '../components/PostCard';
import { ASLEEP_QUIPS, BATTERY_QUIPS } from '../game/content';
import {
  clockLabel,
  ensureBuffer,
  finishNight,
  likePost,
  reportPost,
  sleepNow,
  startNight,
  tick,
  viewPost,
} from '../game/engine';
import { NightResult, NightState, Post, SaveData } from '../game/types';
import { colors } from '../theme';

interface Props {
  save: SaveData;
  onFinish: (result: NightResult) => void;
}

const haptic = (fn: () => Promise<void>) => {
  if (Platform.OS === 'web') return;
  fn().catch(() => {});
};

export function NightScreen({ save, onFinish }: Props) {
  const insets = useSafeAreaInsets();
  const [night, setNightState] = useState<NightState>(() => startNight(save));
  const nightRef = useRef(night);
  const [height, setHeight] = useState(0);
  const [floats, setFloats] = useState<FloatItem[]>([]);
  const floatKey = useRef(0);
  const endFade = useRef(new Animated.Value(0)).current;
  const [quip] = useState(() => Math.random());

  const { coffee, algorithm } = save.upgrades;

  const setNight = useCallback(
    (next: NightState) => {
      const withBuffer = next.ended ? next : ensureBuffer(next, algorithm);
      nightRef.current = withBuffer;
      setNightState(withBuffer);
    },
    [algorithm],
  );

  const pushFloat = useCallback((amount: number, label?: string) => {
    if (amount === 0) return;
    const key = ++floatKey.current;
    setFloats((f) => [...f.slice(-4), { key, amount, label }]);
  }, []);
  const removeFloat = useCallback((key: number) => setFloats((f) => f.filter((x) => x.key !== key)), []);

  // First post's view reward (already applied in startNight).
  useEffect(() => {
    const first = nightRef.current.posts[0];
    if (first) pushFloat(first.viewReward);
  }, [pushFloat]);

  const handleView = useCallback(
    (index: number) => {
      const before = nightRef.current;
      const post = before.posts[index];
      if (!post || before.ended) return;
      const wasSeen = post.seen;
      const next = viewPost(before, index, coffee);
      setNight(next);
      if (!wasSeen) {
        const seenPost = next.posts[index];
        pushFloat(seenPost.viewReward);
        if (seenPost.rarity === 'viral') haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
        else if (seenPost.category === 'ex') haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
        else haptic(() => Haptics.selectionAsync());
      }
    },
    [coffee, pushFloat, setNight],
  );

  const handleLike = useCallback(
    (index: number) => {
      const before = nightRef.current;
      const next = likePost(before, index);
      if (next === before) return;
      setNight(next);
      pushFloat(before.posts[index].likeReward, '❤️');
      haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
    },
    [pushFloat, setNight],
  );

  const handleReport = useCallback(
    (index: number) => {
      const before = nightRef.current;
      const next = reportPost(before, index);
      if (next === before) return;
      setNight(next);
      haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
    },
    [setNight],
  );

  // Idle drowsiness while the app is in the foreground.
  useEffect(() => {
    let active = AppState.currentState === 'active' || Platform.OS === 'web';
    const sub = AppState.addEventListener('change', (s) => (active = s === 'active'));
    const id = setInterval(() => {
      if (!active || nightRef.current.ended) return;
      setNight(tick(nightRef.current, 1, coffee));
    }, 1000);
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [coffee, setNight]);

  // Fade to black when the night ends.
  useEffect(() => {
    if (night.ended) {
      haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
      Animated.timing(endFade, { toValue: 1, duration: 900, useNativeDriver: true }).start();
    }
  }, [night.ended, endFade]);

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const handleViewRef = useRef(handleView);
  handleViewRef.current = handleView;
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems.find((v) => v.isViewable && v.index != null);
    if (first && first.index != null) handleViewRef.current(first.index);
  }).current;

  const onLayout = (e: LayoutChangeEvent) => setHeight(e.nativeEvent.layout.height);

  const renderItem = ({ item, index }: { item: Post; index: number }) => (
    <PostCard
      post={item}
      height={height}
      likesLeft={night.likesLeft}
      reportsLeft={night.reportsLeft}
      bottomInset={insets.bottom}
      onLike={() => handleLike(index)}
      onReport={() => handleReport(index)}
    />
  );

  const quips = night.ended === 'battery' ? BATTERY_QUIPS : ASLEEP_QUIPS;

  return (
    <View style={styles.root} onLayout={onLayout}>
      {height > 0 && (
        <FlatList
          data={night.posts}
          keyExtractor={(p) => p.id}
          renderItem={renderItem}
          extraData={`${night.likesLeft}-${night.reportsLeft}`}
          pagingEnabled
          snapToInterval={height}
          snapToAlignment="start"
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          scrollEnabled={!night.ended}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          windowSize={3}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          testID="feed"
        />
      )}

      <Hud night={night} topInset={insets.top} />

      {!night.ended && (
        <Pressable
          style={[styles.sleepBtn, { top: insets.top + 64 }]}
          onPress={() => setNight(sleepNow(nightRef.current))}
          accessibilityLabel="Put the phone down and sleep"
          testID="sleep-button"
        >
          <Text style={styles.sleepBtnText}>🌙 Sleep</Text>
        </Pressable>
      )}

      {night.forgotToCharge && night.seenCount <= 2 && !night.ended && (
        <View style={[styles.toast, { top: insets.top + 64 }]} pointerEvents="none">
          <Text style={styles.toastText}>🔌 You forgot to charge your phone…</Text>
        </View>
      )}

      <FloatingRewards items={floats} onDone={removeFloat} />

      {night.ended && (
        <Animated.View style={[styles.endOverlay, { opacity: endFade }]} testID="night-end">
          <Text style={styles.endEmoji}>{night.ended === 'battery' ? '🪫' : '😴'}</Text>
          <Text style={styles.endTitle}>
            {night.ended === 'battery' ? 'Phone died' : 'You fell asleep'}
          </Text>
          <Text style={styles.endTime}>{clockLabel(night.minutes)}</Text>
          <Text style={styles.endQuip}>{quips[Math.floor(quip * quips.length)]}</Text>
          <Pressable style={styles.wakeBtn} onPress={() => onFinish(finishNight(nightRef.current))} testID="wake-button">
            <Text style={styles.wakeText}>Wake up ☀️</Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  sleepBtn: {
    position: 'absolute',
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  sleepBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  toast: {
    position: 'absolute',
    left: 14,
    backgroundColor: 'rgba(255,82,82,0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  toastText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  endOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  endEmoji: { fontSize: 96 },
  endTitle: { color: '#fff', fontSize: 32, fontWeight: '900', marginTop: 12 },
  endTime: { color: colors.textDim, fontSize: 20, marginTop: 4, fontVariant: ['tabular-nums'] },
  endQuip: { color: '#ddd', fontSize: 16, textAlign: 'center', marginTop: 20, lineHeight: 22 },
  wakeBtn: {
    marginTop: 36,
    backgroundColor: colors.dopamine,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 28,
  },
  wakeText: { color: '#1a1a1a', fontWeight: '900', fontSize: 18 },
});
