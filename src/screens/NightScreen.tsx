import { ComboStack } from '../components/ComboStack';
import { appsFull, itemSellValue, sellValue, unfriendValue } from '../game/shop';
import { ConfirmModal } from '../components/ConfirmModal';
import { IconText } from '../components/Icons';
import { RichText } from '../components/Chips';
import { ShareSheet } from '../components/ShareSheet';
import { isPagerScrollLocked } from '../components/scrollLock';
import { NightOptions } from '../components/NightOptions';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, Modal, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useStore } from 'zustand';
import { APP_MAP } from '../game/apps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ads } from '../ads/AdService';
import { AppIcon } from '../components/AppsDock';
import { AppsPanel, FriendsPanel } from '../components/NightPanels';
import { FollowingPanel } from '../components/Following';
import { weatherFor } from '../components/BedroomScene';
import { rngFor } from '../game/rng';
import { BedroomStage, StagePhase } from '../components/BedroomStage';
import { BOSS_MAP } from '../game/bosses';
import { SleepBonusBar } from '../components/SleepBonusBar';
import { appLevel, appMaxLevel } from '../game/apps';
import { setTourScene, tourAllows, tourNotify, tourRef } from '../tour/tour';
import { flyItem, ItemFlyLayer } from '../components/ItemFly';
import { FriendNoticeLayer } from '../components/FriendNotice';
import { usePrefs } from '../state/prefs';
import { ActiveTile } from '../components/ActiveEffects';
import { FloatingRewards, FloatItem } from '../components/FloatingRewards';
import { Hud, hudBottom } from '../components/Hud';
import { PostCard } from '../components/PostCard';
import { ItemsTray } from '../components/ItemsTray';
import { DeckPickSheet } from '../components/DeckCards';
import { DrowsyOverlay, Eyelids } from '../components/SleepEffects';
import { MinigameHost } from '../components/minigames/MinigameHost';
import { EventCue, EventToastView, PracticeDone } from '../components/LocationEventUI';
import { LOCATION_EVENT_MAP } from '../game/locationEvents';
import { PackModal } from '../components/PackModal';
import { PackDef } from '../game/shop';
import { FRIEND_MAP } from '../game/friends';
import { canFollow, describePlayable, followSlots, goSleepBonusPct, projectedTotal, shareTargets, sharesLeft, upcomingPosts } from '../game/engine';
import { NightResult, SaveData } from '../game/types';
import { createNightStore, Fx, HapticKind, NightStore } from '../state/nightStore';
import { useRunStore } from '../state/runStore';
import { colors } from '../theme';
import { LookAround } from '../components/LookAround';
import { locationOf, WENT_TO_SLEEP_QUIPS } from '../game/locations';


interface Props {
  save: SaveData;
  /** "Wake up": hand the night's result to the run */
  onFinish: (result: NightResult) => void;
  /** Leave to the main menu (tonight restarts on Continue) */
  onExit: () => void;
  /** Practice nights (main menu → Events): play the same event again / go back to the Events screen */
  onPracticeAgain?: () => void;
  onBackToEvents?: () => void;
  /** tests: drive a pre-seeded night store */
  store?: NightStore;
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
const HAPTIC: Record<HapticKind, () => Promise<void>> = {
  select: () => Haptics.selectionAsync(),
  light: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  medium: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  heavy: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy),
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  warning: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  error: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
};

/**
 * The night: renders from the night store and calls its actions. All rules live in the store
 * and the engine; this file only owns layout, the swipe pager (native-driven animation) and side
 * effects (ads, haptics, floating rewards).
 */
/** "Hold on, it's a game": shown while a fast swipe landed on a game post and swiping is locked. */
function SwipeLockHint({ store, top }: { store: NightStore; top: number }) {
  const lock = useStore(store, (s) => s.swipeLock);
  const fill = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!lock) return;
    fill.setValue(Math.max(0, 1 - (lock.until - Date.now()) / lock.ms));
    Animated.timing(fill, { toValue: 1, duration: Math.max(0, lock.until - Date.now()), easing: Easing.linear, useNativeDriver: false }).start();
  }, [lock, fill]);
  if (!lock) return null;
  return (
    <View style={[lockStyles.pill, { top }]} pointerEvents="none" testID="swipe-lock">
      <IconText style={lockStyles.text}>🎮 A game! Take a look</IconText>
      <View style={lockStyles.track}>
        <Animated.View style={[lockStyles.bar, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
      </View>
    </View>
  );
}
const lockStyles = StyleSheet.create({
  pill: { position: 'absolute', alignSelf: 'center', backgroundColor: 'rgba(16,14,28,0.92)', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9, gap: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  text: { color: '#fff', fontWeight: '800', fontSize: 14 },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  bar: { height: 4, borderRadius: 2, backgroundColor: '#ffd23f' },
});

export function NightScreen({ save, onFinish, onExit, onPracticeAgain, onBackToEvents, store: injected }: Props) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();

  // ---- floating rewards + haptics, fed by the store's fx events ----
  const [floats, setFloats] = useState<FloatItem[]>([]);
  const floatKey = useRef(0);
  const pushFloat = useCallback((amount: number, label?: string, text?: string) => {
    if (!amount && !text) return;
    const key = ++floatKey.current;
    setFloats((f) => [...f.slice(-3), { key, amount, label, text }]);
  }, []);
  const removeFloat = useCallback((key: number) => setFloats((f) => f.filter((x) => x.key !== key)), []);
  const onFx = useRef<(e: Fx) => void>(() => {});
  onFx.current = (e) => (e.type === 'float' ? pushFloat(e.amount, e.label, e.text) : haptic(HAPTIC[e.kind]));

  const [store] = useState<NightStore>(() => injected ?? createNightStore(save, { fx: (e) => onFx.current(e), adReady: (p) => ads.isReady(p), editSave: (fn) => run().apply(fn) }));
  const A = store.getState; // actions always see the latest state
  const night = useStore(store, (s) => s.night);
  const ctx = useStore(store, (s) => s.ctx);
  const phase = useStore(store, (s) => s.phase);
  const prompt = useStore(store, (s) => s.prompt);
  const overlay = useStore(store, (s) => s.overlay);
  const tab = useStore(store, (s) => s.tab);
  const replaceApp = useStore(store, (s) => s.replaceApp);
  const lookDir = useStore(store, (s) => s.lookDir);
  const [menuFromLook, setMenuFromLook] = useState<'left' | 'right' | null>(null);
  const run = useRunStore.getState;

  // the run's save can change mid-night (install / uninstall / unfriend / reorder)
  useEffect(() => {
    if (A().save !== save) A().setSave(save);
  }, [save, A]);

  const [quip] = useState(() => Math.random());
  // tonight's weather outside the window (seeded, so it's the same if the night restarts)
  const weather = useMemo(() => {
    // web testing: ?weather=rainy forces it
    const forced = Platform.OS === 'web' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('weather') : null;
    return forced === 'clear' || forced === 'cloudy' || forced === 'rainy' || forced === 'stormy' ? forced : weatherFor(rngFor(night.seed, 'weather')());
  }, [night.seed]);
  const halfOpen = useRef(new Animated.Value(0.3)).current;

  // ---- swipe pager (up = next post) ----
  // One continuous scroll offset (= −index·H + drag). Every *slot* (index) sits at its own fixed
  // position (index·H) for its whole life, so nothing is swapped or reset after a swipe — even when
  // a saved post is shown in the current slot. (Swapping native-driven values glitched on iOS.)
  const scroll = useRef(new Animated.Value(0)).current;
  const base = () => -A().night.index * H;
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
  const canSwipe = () => !A().isPaused() && !busy.current && !isPagerScrollLocked();

  const goNext = useCallback(() => {
    if (!canSwipe()) return;
    busy.current = true;
    const target = base() - H;
    Animated.timing(scroll, { toValue: target, duration: 230, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
      if (!finished) {
        busy.current = false;
        return;
      }
      if (!A().swipe()) {
        // nothing to move to: slide back
        busy.current = false;
        Animated.spring(scroll, { toValue: base(), useNativeDriver: true }).start();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [H]);

  useLayoutEffect(() => {
    busy.current = false;
    // forget positions of slots that are gone
    for (const k of cardY.keys()) if (k < night.index - 1) cardY.delete(k);
  }, [night.index, cardY]);

  // vertical drag = next post (captured, so it wins over anything inside); horizontal swipe = look around
  // (not captured: a row's own swipe, like swipe-to-uninstall in the Apps tab, still wins)
  const sideways = useRef(false);
  // where the top bar ends (posts start): kept current for the gesture handler
  const topRef = useRef(0);
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => {
          const v = canSwipe() && Math.abs(g.dy) > 12 && Math.abs(g.dy) > Math.abs(g.dx) * 1.2;
          if (v) sideways.current = false;
          return v;
        },
        onMoveShouldSetPanResponder: (e, g) => {
          // a swipe that starts in the top bar (tabs, the friends bar) never looks away from the phone
          // (where it started = where the finger is now minus how far it moved: y0 isn't set yet here)
          const startY = e.nativeEvent.pageY - g.dy;
          const h = !A().isPaused() && startY > topRef.current && Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5;
          if (h) sideways.current = true;
          return h;
        },
        onPanResponderMove: (_, g) => {
          if (!sideways.current) scroll.setValue(base() + Math.min(0, g.dy));
        },
        onPanResponderRelease: (_, g) => {
          if (sideways.current) {
            sideways.current = false;
            if (Math.abs(g.dx) > W * 0.18 || Math.abs(g.vx) > 0.5) A().look(g.dx < 0 ? 'left' : 'right');
            return;
          }
          if (g.dy < -H * 0.14 || g.vy < -0.6) goNext();
          else Animated.spring(scroll, { toValue: base(), useNativeDriver: true, friction: 7 }).start();
        },
        onPanResponderTerminate: () => {
          sideways.current = false;
          Animated.spring(scroll, { toValue: base(), useNativeDriver: true }).start();
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [H, W, goNext],
  );

  // Keyboard / wheel for quick web testing.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === ' ') goNext();
      // web testing: ← / → look around, Esc goes back to the phone
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const dir = e.key === 'ArrowLeft' ? 'left' : 'right';
        // looking: only the opposite way brings the phone back (phone on the right → ←)
        if (A().overlay === 'look') {
          if (dir !== A().lookDir) A().close();
        } else A().look(dir);
      }
      else if (e.key === 'Escape' && A().overlay === 'look') A().close();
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

  // ---- idle drowsiness (+ time ramp): only the hardest difficulty has it, so only it runs a clock ----
  const idleClock = ctx.b.sleep.idlePerSec > 0 || ctx.b.sleep.timeRampPerMinute > 0;
  useEffect(() => {
    if (!idleClock) return;
    let active = AppState.currentState === 'active' || Platform.OS === 'web';
    const sub = AppState.addEventListener('change', (st) => (active = st === 'active'));
    const id = setInterval(() => {
      if (active) A().tick(1);
    }, 1000);
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [A, idleClock]);

  // ---- promoted apps: GET → real rewarded ad → app goes to the dock ----
  // promos you already claimed tonight (the app is installed / levelled up)
  const [claimedPromos, setClaimed] = useState<string[]>([]);
  const replacePost = useRef('');
  const doInstall = async (appId: string, postId: string, replaceIndex?: number) => {
    if (!tourAllows('install')) return;
    A().close();
    A().open('ad');
    const ok = await ads.showRewarded('install_app');
    A().close();
    if (ok) {
      run().installApp(appId, replaceIndex);
      setClaimed((c) => [...c, postId]);
      haptic(HAPTIC.success);
      tourNotify('install');
    }
  };
  const onInstall = (appId: string, postId: string) => {
    if (claimedPromos.includes(postId)) return;
    const owned = save.apps.includes(appId);
    if (owned && appLevel(save.appLevels, appId) >= appMaxLevel(appId)) return;
    if (!owned && appsFull(save)) {
      replacePost.current = postId;
      A().askReplace(appId);
    }
    else doInstall(appId, postId);
  };

  // ---- location events (boss nights) ----
  const event = useStore(store, (s) => s.event);
  const eventToast = useStore(store, (s) => s.eventToast);
  const lastEvent = useStore(store, (s) => s.lastEvent);
  useEffect(() => {
    if (!event) return;
    const id = setInterval(() => A().eventCheck(), 100);
    return () => clearInterval(id);
  }, [event?.id, A]); // eslint-disable-line react-hooks/exhaustive-deps
  // Practice (main menu → Events): the event starts right after the first post shows, no matter what
  const practice = save.practiceEvent;
  // practice: when it's over, an overlay offers Play again / Back to events / Main menu (real runs just go on)
  const practiceDone = !!practice && !!night.locEvent?.result;
  const lastToast = useRef(eventToast);
  if (eventToast) lastToast.current = eventToast;
  useEffect(() => {
    if (!practice || phase !== 'playing') return;
    const t = setTimeout(() => A().forceEvent(practice), 700);
    return () => clearTimeout(t);
  }, [practice, phase, A]);
  useEffect(() => {
    if (!eventToast) return;
    const id = setTimeout(() => A().clearEventToast(), 2800);
    return () => clearTimeout(id);
  }, [eventToast, A]);

  // ---- playable ads ----
  const prize = useStore(store, (s) => s.prize);
  const deckPick = useStore(store, (s) => s.deckPick);
  // a free pack right after a sheet closed (share, items): iOS can't present a modal while another is
  // dismissing, so the pack opens a moment later (one pack after another stays on screen: no wait)
  const [shownPrize, setShownPrize] = useState<typeof prize>(null);
  useEffect(() => {
    if (!prize) return setShownPrize(null);
    if (shownPrize || Platform.OS !== 'ios') return setShownPrize(prize);
    const t = setTimeout(() => setShownPrize(prize), 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prize]);
  // the game's modal closes before the prize opens (iOS can't present a modal while one is dismissing)
  const [gameHidden, setGameHidden] = useState(false);
  const onGameDone = (won: boolean | null) => {
    if (won === null) return A().close();
    setGameHidden(true);
    setTimeout(() => {
      A().endGame(won);
      setGameHidden(false);
    }, Platform.OS === 'ios' ? 450 : 0);
  };

  // ---- stay awake (rewarded ad) when the night ends below the target ----
  const watchToStayAwake = async () => {
    const ok = await ads.showRewarded('stay_awake');
    A().stayAwake(ok);
  };

  // Options → "Main menu": open the confirm only once the options sheet has really closed
  // (iOS can't present a second modal while one is still dismissing).
  const afterOptionsClosed = useRef<(() => void) | null>(null);

  const current = night.posts[night.index];
  // any item you get tonight (a share, an event, a game, an item…) flies into the bag button;
  // prize packs in the floating layout already fly their own
  const packLayout = usePrefs((p) => p.packLayout);
  // bento layout: the 'what's active' banner becomes the bento's first tile (the HUD row goes away)
  const effectsLayout = usePrefs((p) => p.effectsLayout);
  const activeTile = useMemo(() => (effectsLayout === 'bento' ? <ActiveTile night={night} /> : undefined), [effectsLayout, night]);
  const prevItems = useRef(night.items);
  useEffect(() => {
    const before = prevItems.current;
    prevItems.current = night.items;
    if (night.items.length <= before.length || (shownPrize && packLayout === 'floating')) return;
    const left = [...before];
    const added = night.items.filter((k) => {
      const i = left.indexOf(k);
      if (i < 0) return true;
      left.splice(i, 1);
      return false;
    });
    added.forEach((k, i) => flyItem(k, null, i * 160));
  }, [night.items, shownPrize, packLayout]);
  // stable props, so the post on screen only redraws when something it shows changes (not on every tick)
  const postActions = useMemo(
    () => ({
      like: () => A().like(),
      report: () => A().report(),
      follow: () => A().follow(),
      unfollow: () => A().unfollow(),
      save: () => A().toggleSave(),
      share: () => A().open('share'),
      items: () => A().open('items'),
      options: () => A().open('options'),
    }),
    [A],
  );
  const comboFooter = useMemo(() => <ComboStack combos={night.activeCombos} maxWidth={W - 84} />, [night.activeCombos, W]);
  // the upcoming posts you can foresee (none by default; worked out again whenever the feed rules change)
  const nextPosts = useMemo(
    () => (night.ended ? [] : upcomingPosts(ctx, night)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctx, night.index, night.posts, night.reportWeights, night.buffs, night.runDelta, night.followed, night.comebacks, night.ended],
  );
  const upcoming = night.posts[night.index + 1];
  const counts = useMemo(
    () => ({ likes: night.likesLeft, reports: night.reportsLeft, follows: night.followsLeft, saves: night.savesLeft }),
    [night.likesLeft, night.reportsLeft, night.followsLeft, night.savesLeft],
  );
  // posts start below the HUD: its measured height (incl. the active-effects banner row), never less than the estimate
  const [hudH, setHudH] = useState(0);
  const topOffset = Math.max(hudBottom(insets.top), Math.ceil(hudH));
  topRef.current = topOffset;
  const total = projectedTotal(ctx, night);
  // 🧠 you'd get for going to sleep right now (shown on the Sleep buttons)
  const sleepGain = Math.round(Math.max(0, night.earned) * goSleepBonusPct(ctx.b, night.sleepiness));
  // Missed the target: no "Wake up" card, straight to Game over once the outro has played.
  const result = useMemo(() => (phase === 'end' ? A().finish() : null), [phase, night]); // eslint-disable-line react-hooks/exhaustive-deps
  const runOver = !!result && !result.passed;
  const handedOff = useRef(false);
  useEffect(() => {
    if (!runOver || !result || handedOff.current) return;
    handedOff.current = true;
    onFinish(result);
  }, [runOver, result, onFinish]);
  // the guided demo shows its steps only while you're actually scrolling / on the end card
  useEffect(() => {
    setTourScene(phase === 'playing' ? 'night' : phase === 'end' && !runOver ? 'night-end' : 'other');
    return () => setTourScene('other');
  }, [phase, runOver]);
  // the bedroom animation keeps its outro pose while the end card is up
  const stagePhase: StagePhase = phase === 'end' ? (night.ended === 'battery' ? 'outro-battery' : 'outro-asleep') : phase === 'prompt' ? 'playing' : phase;

  const card = (p: typeof current, role: 'current' | 'next') =>
    p && (
      <Animated.View
        // keyed by slot (not post id): each slot keeps its own native-driven position for its whole life
        key={`slot-${p.index}`}
        style={[StyleSheet.absoluteFill, { transform: [{ translateY: yFor(p.index) }] }]}
        pointerEvents={role === 'current' ? 'auto' : 'none'}
      >
        {role === 'next' ? (
          // The upcoming post stays hidden until you actually land on it (no peeking by half-swiping).
          <NextPlaceholder width={W} height={H} topOffset={topOffset} />
        ) : (
          <PostCard
            key={p.id}
            post={p}
            upcoming={role === 'current' ? nextPosts : undefined}
            activeTile={role === 'current' ? activeTile : undefined}
            width={W}
            height={H}
            topOffset={topOffset}
            bottomInset={insets.bottom}
            counts={counts}
            canFollow={canFollow(night)}
            isFollowing={!!p.fromFollowed && night.followed.some((a) => a.id === p.fromFollowed)}
            onLike={postActions.like}
            onReport={postActions.report}
            onFollow={postActions.follow}
            onUnfollow={postActions.unfollow}
            onSave={postActions.save}
            canShare={shareTargets(ctx, night, p).length > 0}
            shareOnlyMum={(() => {
              const t = shareTargets(ctx, night, p);
              return t.length > 0 && t.every((id) => FRIEND_MAP[id]?.anyCategory);
            })()}
            sharesLeft={sharesLeft(ctx, night)}
            onShare={postActions.share}
            itemsCount={night.items.length}
            footer={comboFooter}
            onOpenItems={postActions.items}
            onOptions={postActions.options}
            appInstalled={!!p.appAd && claimedPromos.includes(p.id)}
            appLevel={p.appAd && save.apps.includes(p.appAd) ? appLevel(save.appLevels, p.appAd) : 0}
            onInstall={p.appAd ? () => onInstall(p.appAd!, p.id) : undefined}
            onPlay={p.playable ? () => A().play() : undefined}
          />
        )}
      </Animated.View>
    );

  // Falling asleep / the phone dying happens where you are (with that place's lines); going to sleep on
  // purpose means you went home to bed: the outro shows the bed and has its own lines.
  const place = locationOf(save);
  const quips = night.wentToSleep ? WENT_TO_SLEEP_QUIPS : night.ended === 'battery' ? place.quips.battery : place.quips.asleep;
  // (wentToSleep is set the moment you confirm, while the phone fills the screen, so the swap is never seen)
  const stageLocation = night.wentToSleep ? 'bed' : place.id;
  // Main menu pressed while looking around: the phone stays down behind the "Leave tonight?" confirm
  const lookPeek = overlay === 'look' ? lookDir : overlay === 'exitAsk' && menuFromLook ? menuFromLook : null;

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      <BedroomStage width={W} height={H} phase={stagePhase} weather={weather} location={stageLocation} peek={lookPeek} event={event?.id ?? null} eventResult={lastEvent} boss={night.boss ? BOSS_MAP[night.boss] : null} onIntroDone={() => A().introDone()} onOutroDone={() => A().outroDone()}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, overflow: 'hidden' }]} {...pan.panHandlers} testID="feed">
          {card(upcoming, 'next')}
          {card(current, 'current')}
          {/* Your eyes, not the phone: only while the phone is your whole view */}
          {phase === 'playing' && !night.ended && (
            <DrowsyOverlay width={W} height={H} sleepiness={night.sleepiness} at={ctx.b.sleep.drowsyAt} veryAt={ctx.b.sleep.veryDrowsyAt} />
          )}
          {tab === 'friends' && (
            <FriendsPanel
              friends={save.friends}
              slots={ctx.b.friends.slots}
              width={W}
              topOffset={topOffset}
              onReorder={(o) => run().reorderFriends(o)}
              onUnfriend={(id) => run().unfriend(id)}
              unfriendValue={(id) => unfriendValue(save, id)}
            />
          )}
          {tab === 'following' && <FollowingPanel accounts={night.followed} slots={followSlots(ctx)} topOffset={topOffset} />}
          {tab === 'apps' && (
            <AppsPanel
              apps={save.apps}
              slots={ctx.b.apps.slots}
              width={W}
              topOffset={topOffset}
              onReorder={(o) => run().reorderApps(o)}
              onUninstall={(id) => run().uninstallApp(id)}
              sellValue={(id) => sellValue(save, id)}
            />
          )}
          {/* tap outside the active-effects dropdown to close it */}
          {overlay === 'active' && <Pressable style={StyleSheet.absoluteFill} onPress={() => A().close()} testID="active-backdrop" />}
          {/* a feed item's pick: blocks the night under the HUD (its friends / items bar stays usable) */}
          <DeckPickSheet
            visible={overlay === 'deckPick' && !!deckPick}
            itemKey={deckPick?.key ?? null}
            deck={night.deck ?? []}
            choices={deckPick?.choices ?? []}
            picked={deckPick?.picked ?? []}
            onToggle={(id) => A().toggleDeckPick(id)}
            onConfirm={() => A().confirmDeckPick()}
            onClose={() => A().close()}
          />
          <Hud
            night={night}
            topInset={insets.top}
            onOpenItems={() => A().open('items')}
            tab={tab}
            friendsCount={save.friends.length}
            friends={save.friends}
            hideBanner={effectsLayout === 'bento'}
            friendSlots={ctx.b.friends.slots}
            onReorderFriends={(o) => useRunStore.getState().reorderFriends(o)}
            onUseItem={(i) => A().useItemFromBar(i)}
            onSellItem={(i) => A().sellItem(i)}
            onSellFriend={(id) => A().sellFriend(id)}
            itemValue={(k) => itemSellValue(save, k)}
            friendValue={(id) => unfriendValue(save, id)}
            pickOpen={overlay === 'deckPick'}
            followingCount={night.followed.length}
            appsCount={save.apps.length}
            onTab={(t) => A().setTab(t)}
            onSleep={() => A().open('sleepAsk')}
            sleepBonus={sleepGain}
            canSleep={night.earned >= night.target}
            onActive={() => (overlay === 'active' ? A().close() : A().open('active'))}
            activeOpen={overlay === 'active'}
            onHeight={(h) => setHudH((prev) => (Math.abs(prev - h) > 1 ? h : prev))}
          />
          <FloatingRewards items={floats} onDone={removeFloat} />
        </View>
      </BedroomStage>
      {/* practice night: say so (and which event is coming) until it starts */}
      {practice && !event && !night.locEvent?.result && phase === 'playing' && overlay !== 'look' && (
        <View pointerEvents="none" style={[styles.practicePill, { top: topOffset + 6 }]} testID="practice-pill">
          <Text style={styles.practiceText}>PRACTICE · {LOCATION_EVENT_MAP[practice]?.name ?? practice} · starting…</Text>
        </View>
      )}
      {/* location event: the warning while you're on the phone, and how it went */}
      {event && overlay !== 'look' && phase === 'playing' && LOCATION_EVENT_MAP[event.id] && <EventCue key={event.id} def={LOCATION_EVENT_MAP[event.id]} event={event} top={topOffset + 6} />}
      {overlay === 'look' && <LookAround location={locationOf(save)} side={lookDir} width={W} height={H} event={event && LOCATION_EVENT_MAP[event.id] ? { def: LOCATION_EVENT_MAP[event.id], state: event, onTap: () => A().eventTap(), onLift: () => A().eventLift() } : null} onBack={() => A().close()} onMainMenu={() => {
        setMenuFromLook(lookDir);
        A().close();
        A().open('exitAsk');
      }} />}
      {/* scrolled fast onto a game: it holds for a moment, with a bar that fills */}
      <SwipeLockHint store={store} top={topOffset + 6} />
      {/* how the event went: over everything (when looking around, under the place's card) */}
      {eventToast && !practiceDone && <EventToastView key={`${eventToast.won}${eventToast.text}`} toast={eventToast} top={overlay === 'look' ? insets.top + 200 : topOffset + 6} />}
      {/* practice only: once the event is over, play it again, go back to the Events screen or to the main menu */}
      {practiceDone && (
        <PracticeDone
          won={night.locEvent?.result === 'won'}
          name={LOCATION_EVENT_MAP[practice!]?.name ?? ''}
          toast={eventToast ?? lastToast.current}
          menuSide={lookDir === 'left' ? 'right' : 'left'}
          onAgain={() => onPracticeAgain?.()}
          onEvents={() => onBackToEvents?.()}
          onMenu={onExit}
        />
      )}

      <ShareSheet
        visible={overlay === 'share'}
        post={current ?? null}
        friends={ctx.shareFriends}
        sharedTo={night.sharedTo}
        targets={current ? shareTargets(ctx, night, current) : []}
        onClose={() => A().close()}
        onPick={(id) => A().shareTo(id)}
      />
      <NightOptions
        visible={overlay === 'options'}
        save={save}
        night={night}
        onClose={() => A().close()}
        onClosed={() => {
          const f = afterOptionsClosed.current;
          afterOptionsClosed.current = null;
          f?.();
        }}
        onMainMenu={() => {
          afterOptionsClosed.current = () => A().open('exitAsk');
          A().close();
        }}
      />
      <ConfirmModal
        visible={overlay === 'sleepAsk'}
        title="Go to sleep?"
        message="Please don't go… just one more post?"
        cancelLabel="Stay"
        confirmLabel={`Sleep: +${sleepGain} 🧠`}
        onCancel={() => A().close()}
        onConfirm={() => A().confirmSleep()}
      >
        <SleepBonusBar sleepiness={night.sleepiness} b={ctx.b} />
      </ConfirmModal>
      <ConfirmModal
        visible={overlay === 'exitAsk'}
        title="Leave tonight?"
        message="Tonight's progress is lost. Your run is saved: Continue from the main menu restarts this night."
        confirmLabel="Leave"
        destructive
        onCancel={() => {
          A().close();
          // came from looking around: go back to looking (the phone never came up)
          if (menuFromLook) A().look(menuFromLook);
          setMenuFromLook(null);
        }}
        onConfirm={() => {
          A().close();
          onExit();
        }}
      />

      {/* Playable ad: the minigame, then (won) its free offers, opened like a pack */}
      <MinigameHost
        visible={overlay === 'game' && !gameHidden && !!current?.playable}
        gameId={current?.playable?.game ?? ''}
        b={ctx.b}
        stakes={current?.playable ? { play: describePlayable(current.playable.play), lose: describePlayable(current.playable.lose) } : undefined}
        onDone={onGameDone}
      />
      <PackModal
        open={shownPrize ? { ...shownPrize, pack: shownPrize.queued ? { ...shownPrize.pack, name: `${shownPrize.pack.name} · ${shownPrize.queued} more after this` } : shownPrize.pack } : null}
        save={save}
        installed={save.friends}
        slots={ctx.b.friends.slots}
        onPick={(c) => A().pickPrize(c.key)}
        onDone={() => A().closePrize()}
      />

      <Modal visible={overlay === 'replaceApp' && !!replaceApp} transparent animationType="fade" onRequestClose={() => A().close()}>
        <View style={styles.replaceBg}>
          <View style={styles.replaceBox} testID="replace-app">
            <Text style={styles.replaceTitle}>Your dock is full</Text>
            <Text style={styles.replaceText}>Which app should {replaceApp ? APP_MAP[replaceApp]?.name : ''} replace?</Text>
            <View style={styles.replaceRow}>
              {save.apps.map((id, i) => (
                <Pressable key={id} onPress={() => replaceApp && doInstall(replaceApp, replacePost.current, i)} testID={`replace-app-${id}`}>
                  <AppIcon id={id} size={46} />
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => A().close()}>
              <Text style={styles.giveUp}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <ItemsTray visible={overlay === 'items'} items={night.items} slots={ctx.b.items.slots} onUse={(i) => A().useItem(i)} onClose={() => A().close()} />



      {phase === 'prompt' && prompt && (
        <View style={StyleSheet.absoluteFill} testID="stay-awake-prompt">
          {prompt === 'asleep' ? <Eyelids width={W} height={H} openness={halfOpen} /> : <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.85)' }]} />}
          <View style={styles.promptBox}>
            <IconText style={styles.promptEmoji}>{prompt === 'asleep' ? '😪' : '🪫'}</IconText>
            <Text style={styles.promptTitle}>{prompt === 'asleep' ? 'You’re dozing off…' : 'Battery at 0%…'}</Text>
            <RichText center color="#ddd" size={15} text={`Tonight’s target is 🧠 ${night.target} and you have 🧠 ${total}. Miss it and the run is over.`} />
            <Pressable style={styles.watchBtn} onPress={watchToStayAwake} testID="watch-stay-awake">
              <IconText style={styles.watchText}>
                📺 Watch an ad · {prompt === 'asleep' ? `stay awake (−${ctx.b.monetization.reviveSleep}% sleep)` : `quick charge (+${ctx.b.monetization.reviveBatteryPct}%)`}
              </IconText>
            </Pressable>
            <Pressable onPress={() => A().giveUp()} testID="give-up">
              <Text style={styles.giveUp}>{prompt === 'asleep' ? 'Let me sleep' : 'Put the phone down'}</Text>
            </Pressable>
          </View>
        </View>
      )}

      {phase === 'end' && night.ended && !runOver && (
        <View style={styles.endOverlay} testID="night-end">
          <Text style={styles.endTitle}>{night.ended === 'battery' ? 'Phone died' : night.wentToSleep ? 'You went to sleep' : 'You fell asleep'}</Text>
          <Text style={styles.endQuip}>{quips[Math.floor(quip * quips.length)]}</Text>
          <Pressable
            ref={tourRef('wake-button')}
            style={styles.wakeBtn}
            onPress={() => {
              if (!tourAllows('wake')) return;
              tourNotify('wake');
              onFinish(A().finish());
            }}
            testID="wake-button"
          >
            <Text style={styles.wakeText}>Wake up</Text>
          </Pressable>
        </View>
      )}
      <FriendNoticeLayer />
      <ItemFlyLayer />
    </View>
  );
}

const styles = StyleSheet.create({
  practicePill: { position: 'absolute', alignSelf: 'center', backgroundColor: '#111', borderRadius: 12, borderWidth: 1.5, borderColor: colors.dopamine, paddingHorizontal: 12, paddingVertical: 5 },
  practiceText: { color: colors.dopamine, fontWeight: '900', fontSize: 12, letterSpacing: 1 },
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
