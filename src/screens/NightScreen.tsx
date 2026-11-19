import { ComboStack } from '../components/ComboStack';
import { sellValue, unfriendValue } from '../game/shop';
import { ConfirmModal } from '../components/ConfirmModal';
import { IconText } from '../components/Icons';
import { ShareSheet } from '../components/ShareSheet';
import { NightOptions } from '../components/NightOptions';
import { FRIEND_MAP } from '../game/friends';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, Modal, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { APP_MAP } from '../game/apps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ads } from '../ads/AdService';
import { AppIcon } from '../components/AppsDock';
import { AppsPanel, FriendsPanel } from '../components/NightPanels';
import { FollowingPanel } from '../components/Following';
import { weatherFor } from '../components/BedroomScene';
import { rngFor } from '../game/rng';
import { BedroomStage, StagePhase } from '../components/BedroomStage';
import { FloatingRewards, FloatItem } from '../components/FloatingRewards';
import { Hud, hudBottom, NightTab } from '../components/Hud';
import { PostCard } from '../components/PostCard';
import { SavedTray } from '../components/SavedTray';
import { ItemsTray } from '../components/ItemsTray';
import { applyItem } from '../game/items';
import { DrowsyOverlay, Eyelids } from '../components/SleepEffects';
import { ASLEEP_QUIPS, BATTERY_QUIPS } from '../game/content';
import {
  canFollow,
  goToSleep,
  followSlots,
  unfollowCurrent,
  ctxFromSave,
  finishNight,
  followCurrent,
  likeCurrent,
  shareCurrent,
  shareTargets,
  sharesLeft,
  showSaved,
  unsaveCurrent,
  nextPost,
  projectedTotal,
  reportCurrent,
  revive,
  saveCurrent,
  startNight,
  tick,
} from '../game/engine';
import { NightEnd, NightResult, NightState, SaveData } from '../game/types';
import { colors } from '../theme';

interface Props {
  save: SaveData;
  onFinish: (result: NightResult) => void;
  onReorderApps: (order: string[]) => void;
  onInstallApp: (appId: string, replaceIndex?: number) => void;
  onReorderFriends: (order: string[]) => void;
  onUninstallApp: (id: string) => void;
  onUnfriend: (id: string) => void;
  /** Leave to the main menu (tonight restarts on Continue) */
  onExit: () => void;
}

/** Blank "loading" slot shown in place of the next post while you drag. */
function NextPlaceholder({ width, height, topOffset }: { width: number; height: number; topOffset: number }) {
  return (
    <View style={{ width, height, backgroundColor: '#0e0d16' }}>
      <View style={{ position: 'absolute', top: topOffset + 14, left: 12, right: 12, height: 130, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.05)' }} />
      <View style={{ position: 'absolute', top: height * 0.42, alignSelf: 'center', width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.04)' }} />
      <View style={{ position: 'absolute', bottom: 120, left: 14, width: 180, height: 14, borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.06)' }} />
      <View style={{ position: 'absolute', bottom: 96, left: 14, width: 120, height: 14, borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.05)' }} />
    </View>
  );
}

const haptic = (fn: () => Promise<void>) => {
  if (Platform.OS === 'web') return;
  fn().catch(() => {});
};

export function NightScreen({ save, onFinish, onReorderApps, onInstallApp, onReorderFriends, onUninstallApp, onUnfriend, onExit }: Props) {
  const [exitAsk, setExitAsk] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [sleepAsk, setSleepAsk] = useState(false);
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const ctx = useMemo(() => ctxFromSave(save), [save]);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const [night, setNightState] = useState<NightState>(() => startNight(save));
  const nightRef = useRef(night);
  const [phase, setPhase] = useState<StagePhase>('intro');
  const [showEnd, setShowEnd] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [itemsOpen, setItemsOpen] = useState(false);
  const [prompt, setPrompt] = useState<NightEnd | null>(null);
  const [adShowing, setAdShowing] = useState(false);
  const [floats, setFloats] = useState<FloatItem[]>([]);
  const floatKey = useRef(0);
  const [quip] = useState(() => Math.random());
  const [tab, setTab] = useState<NightTab>('foryou');
  // tonight's weather outside the window (seeded, so it's the same if the night restarts)
  const weather = useMemo(() => {
    // web testing: ?weather=rainy forces it
    const forced = Platform.OS === 'web' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('weather') : null;
    return forced === 'clear' || forced === 'cloudy' || forced === 'rainy' || forced === 'stormy' ? forced : weatherFor(rngFor(night.seed, 'weather')());
  }, [night.seed]);
  // an emptied tab (last friend/app removed) can't stay open: back to the feed
  const tabCount = tab === 'friends' ? save.friends.length : tab === 'apps' ? save.apps.length : tab === 'following' ? night.followed.length : 1;
  useEffect(() => {
    if (tabCount === 0) setTab('foryou');
  }, [tabCount]);
  const [replacePick, setReplacePick] = useState<string | null>(null);
  const halfOpen = useRef(new Animated.Value(0.3)).current;

  // Everything that should freeze swiping and idle drowsiness.
  const paused = useRef(false);
  paused.current = phase !== 'playing' || trayOpen || itemsOpen || optionsOpen || shareOpen || sleepAsk || exitAsk || tab !== 'foryou' || !!replacePick || !!prompt || adShowing;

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

  // ---- swipe pager (up = next post) ----
  // One continuous scroll offset (= −index·H + drag). Every card sits at its own fixed
  // position (index·H) for its whole life, so nothing is swapped or reset after a swipe.
  // (Resetting/swapping native-driven values right after an animation glitched on iOS:
  // black screens and the wrong card flashing in.)
  const scroll = useRef(new Animated.Value(0)).current;
  const base = () => -nightRef.current.index * H;
  const cardY = useRef(new Map<number, Animated.AnimatedAddition>()).current;
  const yFor = (index: number) => {
    let v = cardY.get(index);
    if (!v) {
      v = Animated.add(scroll, index * H);
      cardY.set(index, v);
    }
    return v;
  };
  const busy = useRef(false);
  const canSwipe = () => !paused.current && !nightRef.current.ended && !busy.current;

  const goNext = useCallback(() => {
    if (!canSwipe()) return;
    busy.current = true;
    const target = base() - H;
    Animated.timing(scroll, { toValue: target, duration: 230, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
      if (!finished) {
        busy.current = false;
        return;
      }
      const wasSeen = !!nightRef.current.posts[nightRef.current.index + 1]?.seen;
      const next = nextPost(ctxRef.current, nightRef.current);
      if (next.index === nightRef.current.index) {
        // nothing to move to: slide back
        busy.current = false;
        Animated.spring(scroll, { toValue: base(), useNativeDriver: true }).start();
        return;
      }
      setNight(next);
      const seen = next.posts[next.index];
      if (seen && !wasSeen) {
        const hit = seen.viewSteps?.some((st) => st.source === '🔗 Combo');
        pushFloat(seen.viewReward, hit ? '⚡' : undefined);
        if (hit || seen.rarity === 'viral') haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
        else if (seen.viewReward < 0) haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
        else haptic(() => Haptics.selectionAsync());
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [H, pushFloat, setNight]);

  useLayoutEffect(() => {
    busy.current = false;
    // forget positions of cards that are gone
    for (const k of cardY.keys()) if (k < night.index - 1) cardY.delete(k);
  }, [night.index, cardY]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => canSwipe() && Math.abs(g.dy) > 10 && Math.abs(g.dy) > Math.abs(g.dx) * 1.2,
        onPanResponderMove: (_, g) => scroll.setValue(base() + Math.min(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy < -H * 0.14 || g.vy < -0.6) goNext();
          else Animated.spring(scroll, { toValue: base(), useNativeDriver: true, friction: 7 }).start();
        },
        onPanResponderTerminate: () => Animated.spring(scroll, { toValue: base(), useNativeDriver: true }).start(),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [H, goNext],
  );

  // Keyboard / wheel for quick web testing.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === ' ') goNext();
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
      pushFloat(b.posts[b.index].likeReward, 'heart');
      haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
    });
  const onReport = () => act((n) => reportCurrent(ctx, n), () => haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)));
  const onFollow = () => act((n) => followCurrent(ctx, n), () => haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)));
  const onUnfollow = () => act((n) => unfollowCurrent(ctx, n), () => haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)));
  const onShare = () => setShareOpen(true);
  const onShareTo = (friendId: string) =>
    act(
      (n) => shareCurrent(ctx, n, friendId),
      (b) => {
        const post = b.posts[b.index];
        if (post.share?.brains) pushFloat(post.share.brains, 'share');
        haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
      },
    );
  // tap the bookmark: save; tap again on the same post: unsave (the save comes back)
  const onSave = () => act((n) => (n.posts[n.index]?.saved ? unsaveCurrent(n) : saveCurrent(n)), () => haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)));
  // Show a saved post now: it takes the screen, the current post moves down to be next.
  const onShowSaved = (id: string) => {
    setTrayOpen(false);
    act(
      (n) => showSaved(ctx, n, id),
      (_, a) => {
        const p = a.posts[a.index];
        if (p && !p.id.startsWith(id)) return;
        if (p && p.viewReward) pushFloat(p.viewReward, p.hitCombos?.length ? '⚡' : undefined);
        haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
      },
    );
  };

  // ---- idle drowsiness (+ time ramp on the hardest difficulty) ----
  useEffect(() => {
    let active = AppState.currentState === 'active' || Platform.OS === 'web';
    const sub = AppState.addEventListener('change', (s) => (active = s === 'active'));
    const id = setInterval(() => {
      if (!active || paused.current || nightRef.current.ended) return;
      setNight(tick(ctxRef.current, nightRef.current, 1));
    }, 1000);
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [setNight]);

  const current = night.posts[night.index];

  // ---- promoted apps: GET → real rewarded ad → app goes to the dock ----
  const doInstall = async (appId: string, replaceIndex?: number) => {
    setReplacePick(null);
    setAdShowing(true);
    const ok = await ads.showRewarded('install_app');
    setAdShowing(false);
    if (ok) {
      onInstallApp(appId, replaceIndex);
      haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    }
  };
  const onInstall = (appId: string) => {
    if (save.apps.includes(appId)) return;
    if (save.apps.length >= ctx.b.apps.slots) setReplacePick(appId);
    else doInstall(appId);
  };

  // ---- night end: offer "stay awake" if the target isn't met, else outro ----
  const startOutro = useCallback((reason: NightEnd) => {
    setTrayOpen(false);
    setTab('foryou');
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
    setPhase(reason === 'battery' ? 'outro-battery' : 'outro-asleep');
  }, []);

  useEffect(() => {
    if (!night.ended || phase !== 'playing' || prompt) return;
    const short = projectedTotal(ctx, night) < night.target;
    if (short && !night.wentToSleep && night.revivesLeft > 0 && ads.isReady('stay_awake')) {
      setTrayOpen(false);
      setTab('foryou');
      setPrompt(night.ended);
    } else startOutro(night.ended);
  }, [night, phase, prompt, ctx, startOutro]);

  const watchToStayAwake = async () => {
    const reason = prompt!;
    const ok = await ads.showRewarded('stay_awake');
    setPrompt(null);
    if (ok) setNight(revive(ctx, nightRef.current));
    else startOutro(reason);
  };
  const giveUp = () => {
    const reason = prompt!;
    setPrompt(null);
    startOutro(reason);
  };

  const upcoming = night.posts[night.index + 1];
  const counts = { likes: night.likesLeft, reports: night.reportsLeft, follows: night.followsLeft, saves: night.savesLeft };
  const topOffset = hudBottom(insets.top);

  const card = (p: typeof current, role: 'current' | 'next') =>
    p && (
      <Animated.View
        key={p.id}
        style={[StyleSheet.absoluteFill, { transform: [{ translateY: yFor(p.index) }] }]}
        pointerEvents={role === 'current' ? 'auto' : 'none'}
      >
        {role === 'next' ? (
          // The upcoming post stays hidden until you actually land on it (no peeking by half-swiping).
          <NextPlaceholder width={W} height={H} topOffset={topOffset} />
        ) : (
        <PostCard
          post={p}
          width={W}
          height={H}
          topOffset={topOffset}
          bottomInset={insets.bottom}
          counts={counts}
          canFollow={role === 'current' && canFollow(night)}
          isFollowing={!!p.fromFollowed && night.followed.some((a) => a.id === p.fromFollowed)}
          onLike={onLike}
          onReport={onReport}
          onFollow={onFollow}
          onUnfollow={onUnfollow}
          onSave={onSave}
          onOpenSaved={() => setTrayOpen(true)}
          savedCount={night.saved.length}
          canShare={role === 'current' && shareTargets(ctx, night, p).length > 0}
          sharesLeft={sharesLeft(ctx, night)}
          onShare={onShare}
          itemsCount={night.items.length}
          footer={role === 'current' ? <ComboStack combos={night.activeCombos} maxWidth={W - 84} /> : undefined}
          onOpenItems={() => setItemsOpen(true)}
          onOptions={() => setOptionsOpen(true)}
          appInstalled={!!p.appAd && save.apps.includes(p.appAd)}
          onInstall={p.appAd ? () => onInstall(p.appAd!) : undefined}
        />
        )}
      </Animated.View>
    );

  const quips = night.ended === 'battery' ? BATTERY_QUIPS : ASLEEP_QUIPS;
  const total = projectedTotal(ctx, night);

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      <BedroomStage
        width={W}
        height={H}
        phase={phase}
        weather={weather}
        onIntroDone={() => {
          setPhase('playing');
          const first = nightRef.current.posts[0];
          if (first) pushFloat(first.viewReward);
        }}
        onOutroDone={() => setShowEnd(true)}
      >
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, overflow: 'hidden' }]} {...pan.panHandlers} testID="feed">
          {card(upcoming, 'next')}
          {card(current, 'current')}
          {/* Your eyes, not the phone: only while the phone is your whole view */}
          {phase === 'playing' && !night.ended && (
            <DrowsyOverlay width={W} height={H} sleepiness={night.sleepiness} at={ctx.b.sleep.drowsyAt} veryAt={ctx.b.sleep.veryDrowsyAt} />
          )}
          {tab === 'friends' && (
            <FriendsPanel friends={save.friends} slots={ctx.b.friends.slots} width={W} topOffset={topOffset} onReorder={onReorderFriends} onUnfriend={onUnfriend} unfriendValue={(id) => unfriendValue(save, id)} />
          )}
          {tab === 'following' && <FollowingPanel accounts={night.followed} slots={followSlots(ctx)} topOffset={topOffset} />}
          {tab === 'apps' && (
            <AppsPanel apps={save.apps} slots={ctx.b.apps.slots} width={W} topOffset={topOffset} onReorder={onReorderApps} onUninstall={onUninstallApp} sellValue={(id) => sellValue(save, id)} />
          )}
          <Hud
            night={night}
            topInset={insets.top}
            onOpenSaved={() => setTrayOpen(true)}
            onOpenItems={() => setItemsOpen(true)}
            tab={tab}
            friendsCount={save.friends.length}
            followingCount={night.followed.length}
            appsCount={save.apps.length}
            onTab={setTab}
            onSleep={() => setSleepAsk(true)}
          />
          <FloatingRewards items={floats} onDone={removeFloat} />
        </View>
      </BedroomStage>

      <ShareSheet
        visible={shareOpen}
        post={night.posts[night.index] ?? null}
        friends={ctx.shareFriends}
        sharedTo={night.sharedTo}
        charges={sharesLeft(ctx, night)}
        onClose={() => setShareOpen(false)}
        onPick={(id) => {
          setShareOpen(false);
          onShareTo(id);
        }}
      />
      <NightOptions
        visible={optionsOpen}
        save={save}
        night={night}
        onClose={() => setOptionsOpen(false)}
        onMainMenu={() => {
          setOptionsOpen(false);
          // let the drawer finish closing first (iOS can't show two modals at once)
          setTimeout(() => setExitAsk(true), 260);
        }}
      />
      <ConfirmModal
        visible={sleepAsk}
        title="Go to sleep?"
        message={
          projectedTotal(ctx, night) < night.target
            ? "Please don't go… just one more post?\nYou haven't reached tonight's target: sleeping now ends the run."
            : "Please don't go… just one more post?"
        }
        cancelLabel="Stay"
        confirmLabel="Go to sleep"
        onCancel={() => setSleepAsk(false)}
        onConfirm={() => {
          setSleepAsk(false);
          setNight(goToSleep(nightRef.current));
        }}
      />
      <ConfirmModal
        visible={exitAsk}
        title="Leave tonight?"
        message="Tonight's progress is lost. Your run is saved: Continue from the main menu restarts this night."
        confirmLabel="Leave"
        destructive
        onCancel={() => setExitAsk(false)}
        onConfirm={() => {
          setExitAsk(false);
          onExit();
        }}
      />

      <Modal visible={!!replacePick} transparent animationType="fade" onRequestClose={() => setReplacePick(null)}>
        <View style={styles.replaceBg}>
          <View style={styles.replaceBox} testID="replace-app">
            <Text style={styles.replaceTitle}>Your dock is full</Text>
            <Text style={styles.replaceText}>Which app should {replacePick ? APP_MAP[replacePick]?.name : ''} replace?</Text>
            <View style={styles.replaceRow}>
              {save.apps.map((id, i) => (
                <Pressable key={id} onPress={() => replacePick && doInstall(replacePick, i)} testID={`replace-app-${id}`}>
                  <AppIcon id={id} size={46} />
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => setReplacePick(null)}>
              <Text style={styles.giveUp}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <ItemsTray
        visible={itemsOpen}
        items={night.items}
        slots={ctx.b.items.slots}
        onUse={(i) => {
          act((n) => applyItem(n, i), () => haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)));
          setItemsOpen(false);
        }}
        onClose={() => setItemsOpen(false)}
      />

      <SavedTray visible={trayOpen} saved={night.saved} currentId={night.posts[night.index]?.id} onShow={onShowSaved} onClose={() => setTrayOpen(false)} />

      {prompt && (
        <View style={StyleSheet.absoluteFill} testID="stay-awake-prompt">
          {prompt === 'asleep' ? <Eyelids width={W} height={H} openness={halfOpen} /> : <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.85)' }]} />}
          <View style={styles.promptBox}>
            <IconText style={styles.promptEmoji}>{prompt === 'asleep' ? '😪' : '🪫'}</IconText>
            <Text style={styles.promptTitle}>{prompt === 'asleep' ? 'You’re dozing off…' : 'Battery at 0%…'}</Text>
            <IconText style={styles.promptText}>
              Tonight’s target is 🧠 {night.target} and you have 🧠 {total}. Miss it and the run is over.
            </IconText>
            <Pressable style={styles.watchBtn} onPress={watchToStayAwake} testID="watch-stay-awake">
              <IconText style={styles.watchText}>
                📺 Watch an ad · {prompt === 'asleep' ? `stay awake (−${ctx.b.monetization.reviveSleep}% sleep)` : `quick charge (+${ctx.b.monetization.reviveBatteryPct}%)`}
              </IconText>
            </Pressable>
            <Pressable onPress={giveUp} testID="give-up">
              <Text style={styles.giveUp}>{prompt === 'asleep' ? 'Let me sleep' : 'Put the phone down'}</Text>
            </Pressable>
          </View>
        </View>
      )}

      {showEnd && night.ended && (
        <View style={styles.endOverlay} testID="night-end">
          <Text style={styles.endTitle}>{night.ended === 'battery' ? 'Phone died' : 'You fell asleep'}</Text>
          <Text style={styles.endQuip}>{quips[Math.floor(quip * quips.length)]}</Text>
          <Pressable style={styles.wakeBtn} onPress={() => onFinish(finishNight(ctx, nightRef.current))} testID="wake-button">
            <Text style={styles.wakeText}>Wake up</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000', ...(Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : {}) },
  endOverlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.8)', alignItems: 'center', justifyContent: 'center', padding: 32 },
  endEmoji: { fontSize: 88 },
  endTitle: { color: '#fff', fontSize: 32, fontWeight: '900', marginTop: 12 },
  endQuip: { color: '#ddd', fontSize: 16, textAlign: 'center', marginTop: 16, lineHeight: 22 },
  wakeBtn: { marginTop: 36, backgroundColor: colors.dopamine, paddingHorizontal: 32, paddingVertical: 14, borderRadius: 28 },
  wakeText: { color: '#1a1a1a', fontWeight: '900', fontSize: 18 },
  replaceBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 20 },
  replaceBox: { backgroundColor: colors.surface, borderRadius: 22, padding: 18, alignItems: 'center', gap: 8 },
  replaceTitle: { color: '#fff', fontSize: 20, fontWeight: '900' },
  replaceText: { color: colors.textDim, textAlign: 'center' },
  replaceRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 },
  promptBox: { position: 'absolute', left: 24, right: 24, top: '30%', alignItems: 'center', gap: 10 },
  promptEmoji: { fontSize: 64 },
  promptTitle: { color: '#fff', fontSize: 26, fontWeight: '900' },
  promptText: { color: '#ddd', textAlign: 'center', fontSize: 15, lineHeight: 21 },
  watchBtn: { marginTop: 10, backgroundColor: colors.dopamine, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 26 },
  watchText: { color: '#1a1a1a', fontWeight: '900', fontSize: 15 },
  giveUp: { color: 'rgba(255,255,255,0.7)', paddingVertical: 10, textDecorationLine: 'underline' },
});
