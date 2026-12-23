import { ConfirmModal } from '../components/ConfirmModal';
import { IconText } from '../components/Icons';
import { RichText } from '../components/Chips';
import { isPagerScrollLocked } from '../components/scrollLock';
import { NightOptions } from '../components/NightOptions';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useStore } from 'zustand';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ads } from '../ads/AdService';
import { weatherFor } from '../components/BedroomScene';
import { rngFor } from '../game/rng';
import { BedroomStage, StagePhase } from '../components/BedroomStage';
import { BOSS_MAP } from '../game/bosses';
import { ActiveTile } from '../components/ActiveEffects';
import { FloatingRewards, FloatItem } from '../components/FloatingRewards';
import { Hud, hudBottom } from '../components/Hud';
import { HandScoreLayer, holdScoring, Point } from '../components/HandScoreLayer';
import { HandTracker } from '../components/HandTracker';
import { SavedPosts } from '../components/SavedPosts';
import type { ChainPost, HandScore } from '../game/hands';
import { chainPostId } from '../game/hands';
import { PostCard, postArt } from '../components/PostCard';
import { preloadNight } from '../components/Pic';
import { FeedSheet } from '../components/DeckCards';
import { dealtThisPass } from '../game/deck';
import { DrowsyOverlay, Eyelids } from '../components/SleepEffects';
import { MinigameHost } from '../components/minigames/MinigameHost';
import { EventCue, EventToastView, PracticeDone } from '../components/LocationEventUI';
import { LOCATION_EVENT_MAP } from '../game/locationEvents';
import { PackModal } from '../components/PackModal';
import { applyObjectWhy, describePlayable, potNow, projectedTotal, skipsBlocked, skipsLeft, upcomingPosts } from '../game/engine';
import { NightResult, SaveData } from '../game/types';
import { createNightStore, Fx, HapticKind, NightStore } from '../state/nightStore';
import { useRunStore } from '../state/runStore';
import { colors } from '../theme';
import { LookAround } from '../components/LookAround';
import { locationOf } from '../game/locations';
import { makeImageFromView, SkImage } from '@shopify/react-native-skia';
import { RevealLayer, RevealMode, revealFor } from '../components/RevealLayer';
import type { ViewRef } from '../components/Popover';
import { OBJECT_MAP } from '../game/objects';
import { GradientButton } from '../components/FriendShop';
import { cashOutCue } from '../game/voiceCues';

/** using an object plays its change over the post (no animation in tests) */
const REVEAL = process.env.NODE_ENV !== 'test';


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
  onFx.current = (e) => {
    if (e.type === 'float') pushFloat(e.amount, e.label, e.text);
    else haptic(HAPTIC[e.kind]);
  };

  const [store] = useState<NightStore>(() => injected ?? createNightStore(save, { fx: (e) => onFx.current(e), adReady: (p) => ads.isReady(p), editSave: (fn) => run().apply(fn) }));
  const A = store.getState; // actions always see the latest state
  const night = useStore(store, (s) => s.night);
  // everything tonight can show was decided when it started: load its pictures now (cached ones cost nothing)
  useEffect(() => {
    if (night.art) preloadNight(night.art, night.deck ?? []);
  }, [night.seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const ctx = useStore(store, (s) => s.ctx);
  const phase = useStore(store, (s) => s.phase);
  const prompt = useStore(store, (s) => s.prompt);
  const overlay = useStore(store, (s) => s.overlay);
  const lookDir = useStore(store, (s) => s.lookDir);
  const [menuFromLook, setMenuFromLook] = useState<'left' | 'right' | null>(null);
  const run = useRunStore.getState;

  // the run's save can change mid-night (a playable ad's prize)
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
  // a post is inserted in the current slot. (Swapping native-driven values glitched on iOS.)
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
  // a hand scoring holds the feed still (no swiping on, no looking away) until its moment has landed
  const scoring = useRef(false);
  const canSwipe = () => !A().isPaused() && !busy.current && !scoring.current && !isPagerScrollLocked();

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

  // vertical drag = next post (captured, so it wins over anything inside the feed, but not the top bar); horizontal swipe = look around
  // (not captured: a row's own swipe still wins)
  const sideways = useRef(false);
  // where the top bar ends (posts start): kept current for the gesture handler
  const topRef = useRef(0);
  // this screen's place in the window (the hand moments are drawn in this screen's coordinates)
  const rootRef = useRef<React.ComponentRef<typeof View>>(null);
  const [rootAt, setRootAt] = useState({ x: 0, y: 0 });
  // ---- Seen hands: each scored hand plays its moment (queued); its 🧠 shows in the HUD once it lands ----
  const trackerRef = useRef<React.ComponentRef<typeof View>>(null);
  const earnedRef = useRef<React.ComponentRef<typeof View>>(null);
  const [handQ, setHandQ] = useState<HandScore[]>([]);
  scoring.current = handQ.length > 0;
  const [handPulse, setHandPulse] = useState(0);
  const handsSeen = useRef<number | null>(null);
  const [handFrom, setHandFrom] = useState<Point>({ x: 18, y: 160 });
  const [handTo, setHandTo] = useState<Point>({ x: 40, y: 20 });
  // your bar (friends, objects): the cash out leaves its strip lit, so its friends bounce in it as they fire
  const loadoutRef = useRef<React.ComponentRef<typeof View>>(null);
  const [handLit, setHandLit] = useState<{ top: number; bottom: number } | undefined>(undefined);
  const outroWaiting = useRef(false);
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (e, g) => {
          // not from the top bar: a swipe that starts in the HUD isn't the feed's
          if (e.nativeEvent.pageY - g.dy <= topRef.current) return false;
          const v = canSwipe() && Math.abs(g.dy) > 12 && Math.abs(g.dy) > Math.abs(g.dx) * 1.2;
          if (v) sideways.current = false;
          return v;
        },
        onMoveShouldSetPanResponder: (e, g) => {
          // a swipe that starts in the top bar never looks away from the phone
          // (where it started = where the finger is now minus how far it moved: y0 isn't set yet here)
          const startY = e.nativeEvent.pageY - g.dy;
          const h = !A().isPaused() && !scoring.current && startY > topRef.current && Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5;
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
        } else if (!scoring.current) A().look(dir);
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
  // a free pack right after a sheet closed: iOS can't present a modal while another is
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
  // what's on tonight (boss, gifts…): a small button in the post's bento
  const activeTile = useMemo(() => <ActiveTile night={night} />, [night]);
  // stable props, so the post on screen only redraws when something it shows changes (not on every tick)
  const postActions = useMemo(
    () => ({
      like: () => A().like(),
      save: () => A().toggleSave(),
      options: () => A().open('options'),
      feed: () => A().open('feed'),
    }),
    [A],
  );
  // the upcoming posts you can foresee (none by default; worked out again whenever the feed rules change)
  const nextPosts = useMemo(
    () => (night.ended ? [] : upcomingPosts(ctx, night)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctx, night.index, night.posts, night.buffs, night.runDelta, night.ended],
  );
  const upcoming = night.posts[night.index + 1];
  const counts = useMemo(
    () => ({ hands: night.handsLeft, saves: ctx.b.start.saves - (night.saved?.length ?? 0), saved: night.saved?.length ?? 0 }),
    [night.handsLeft, night.saved, ctx],
  );
  const skips = { left: skipsLeft(ctx, night), rage: skipsBlocked(night) ? Math.min(ctx.b.badPosts.rageBaitPosts, night.rageUntil! - night.seenCount + 1) : undefined };
  // what the hand is worth as it is now (a feature flag: balance.hand.showValue)
  const handValue = useMemo(() => (ctx.b.hand.showValue ? potNow(ctx, night) : null), [ctx, night]);
  const lastHand = useRef<ChainPost[]>(night.pot?.posts ?? []);
  // a saved post back into the feed: it's on screen now (after one you had already decided on: the feed slides to it)
  const putBack = (i: number) => {
    if (!canSwipe()) return;
    const was = A().night.index;
    A().putBack(i);
    if (A().night.index === was) return;
    busy.current = true;
    Animated.timing(scroll, { toValue: base(), duration: 230, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => (busy.current = false));
  };
  // posts start below the HUD: its measured height , never less than the estimate
  const [hudH, setHudH] = useState(0);
  const topOffset = Math.max(hudBottom(insets.top), Math.ceil(hudH));
  topRef.current = topOffset;
  const total = projectedTotal(ctx, night);
  // new hands (a night store handed in with hands already scored doesn't replay them)
  useEffect(() => {
    const all = night.hands ?? [];
    if (handsSeen.current === null) handsSeen.current = all.length;
    if (all.length <= handsSeen.current) return;
    const fresh = all.slice(handsSeen.current);
    handsSeen.current = all.length;
    setHandQ((q) => [...q, ...fresh]);
  }, [night.hands]);
  // where the moment starts (the tracker's chips) and where its total flies (the 🧠 counter), in this screen
  const headHand = handQ[0];
  // the tracker sits at the same place on every post: measured once the post on screen has settled
  useEffect(() => {
    const t = setTimeout(() => trackerRef.current?.measureInWindow?.((x: number, y: number, _w: number, h: number) => h > 0 && setHandFrom({ x: x - rootAt.x, y: y - rootAt.y })), 420);
    return () => clearTimeout(t);
  }, [night.index, phase, rootAt]);
  useEffect(() => {
    if (!headHand) return;
    earnedRef.current?.measureInWindow?.((x: number, y: number, _w: number, h: number) => h > 0 && setHandTo({ x: x - rootAt.x + 4, y: y - rootAt.y + h / 2 }));
    loadoutRef.current?.measureInWindow?.((_x: number, y: number, _w: number, h: number) => h > 0 && setHandLit({ top: y - rootAt.y - 4, bottom: y - rootAt.y + h + 4 }));
  }, [headHand, rootAt]);
  // under the feed button: posts left this time through your feed / all of them
  const feedCount = useMemo(() => {
    const total = night.deck?.length ?? 0;
    return total ? { left: total - dealtThisPass(night).size, total } : undefined;
  }, [night]);
  // (what each hand adds: its whole total)
  const flying = handQ.reduce((a, h) => a + h.extra, 0);
  // a post's picture by id (the strip's cards, the cut-in's faces)
  const artOf = useCallback((id: string) => {
    // (a #duet post's copy shows the post's own picture)
    const post = night.posts.find((x) => x.id === chainPostId(id));
    return post ? postArt(post) : undefined;
  }, [night.posts]);
  const scoredIds = useMemo(() => new Set((night.hands ?? []).flatMap((h) => h.postIds)), [night.hands]);
  // why each of your objects can't be used on the post on screen (null = it can): it replays the post, so once per change
  const objectWhys = useMemo(() => Object.fromEntries([...new Set(save.objects ?? [])].map((id) => [id, applyObjectWhy(ctx, night, id)])), [save.objects, ctx, night]);
  // hands at the night's end play before the summary: the outro waits for the queue
  // (a ref: the stage may call an old copy of this callback; it must see the queue as it is now)
  const handQLen = useRef(0);
  handQLen.current = handQ.length;
  const outroDone = useCallback(() => {
    if (handQLen.current) outroWaiting.current = true;
    else A().outroDone();
  }, [A]);
  useEffect(() => {
    if (!handQ.length && outroWaiting.current) {
      outroWaiting.current = false;
      A().outroDone();
    }
  }, [handQ.length, A]);
  // Missed the target: no "Wake up" card, straight to Game over once the outro has played.
  const result = useMemo(() => (phase === 'end' ? A().finish() : null), [phase, night]); // eslint-disable-line react-hooks/exhaustive-deps
  const runOver = !!result && !result.passed;
  const handedOff = useRef(false);
  useEffect(() => {
    if (!runOver || !result || handedOff.current) return;
    handedOff.current = true;
    onFinish(result);
  }, [runOver, result, onFinish]);
  // Falling asleep waits for any hand still scoring (the score lands first, then the outro plays). Counts the
  // ones queued and any the store has just scored that aren't queued yet (they join the queue after this render).
  const sleeping = phase === 'outro-asleep' || phase === 'end';
  const unqueued = handsSeen.current === null ? 0 : Math.max(0, (night.hands?.length ?? 0) - handsSeen.current);
  const handsPending = handQ.length + unqueued;
  const [outroGo, setOutroGo] = useState(false);
  useEffect(() => {
    if (!sleeping) setOutroGo(false);
    else if (!handsPending) setOutroGo(true);
  }, [sleeping, handsPending]);
  // the bedroom animation keeps its outro pose while the end card is up
  const stagePhase: StagePhase = sleeping ? (outroGo ? 'outro-asleep' : 'playing') : phase === 'prompt' ? 'playing' : phase;

  // ---- an object used on the post on screen: its old look goes away over its new one, as in the object packs
  // (RevealLayer: a category burns, a filter wipes on, a rarity draws its frame; a hashtag pops on by itself, in
  // PostCard; a delete changes nothing on screen tonight) ----
  const postFace = useRef<ViewRef>(null);
  const [reveal, setReveal] = useState<{ image: SkImage; mode: RevealMode; key: number } | null>(null);
  const revealKey = useRef(0);
  // a reveal belongs to its post: moving on ends it
  useEffect(() => setReveal(null), [night.index]);
  const applyObjectNow = async (i: number) => {
    const o = OBJECT_MAP[(save.objects ?? [])[i]];
    const mode = o && o.gives.kind !== 'delete' ? revealFor(o.gives.kind) : null;
    const image = REVEAL && mode && !objectWhys[o.id] ? await makeImageFromView(postFace as never).catch(() => null) : null;
    // the snapshot goes on top first (it looks the same as now), then the change happens under it
    if (image && mode) setReveal({ image, mode, key: ++revealKey.current });
    if (!A().applyObject(i)) setReveal(null);
  };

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
          <View ref={postFace} collapsable={false} style={StyleSheet.absoluteFill}>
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
            onLike={postActions.like}
            onSave={postActions.save}
            saved={role === 'current' && night.saved?.length ? (close) => <SavedPosts posts={night.saved!} onPutBack={(i) => (close(), putBack(i))} /> : undefined}
            handSlot={role === 'current' ? () => <HandTracker pot={night.pot} size={ctx.b.hand.size} value={handValue} scoredIds={scoredIds} chipsRef={trackerRef} last={lastHand} /> : undefined}
            onOptions={postActions.options}
            onFeed={postActions.feed}
            feedCount={feedCount}
            onPlay={p.playable ? () => A().play() : undefined}
          />
          {reveal && <RevealLayer key={reveal.key} image={reveal.image} mode={reveal.mode} width={W} height={H} duration={900} onDone={() => setReveal((r) => (r?.key === reveal.key ? null : r))} />}
          </View>
        )}
      </Animated.View>
    );

  // Falling asleep / the phone dying happens where you are (with that place's lines); going to sleep on
  // purpose means you went home to bed: the outro shows the bed and has its own lines.
  const place = locationOf(save);
  const quips = place.quips.asleep;
  const stageLocation = place.id;
  // Main menu pressed while looking around: the phone stays down behind the "Leave tonight?" confirm
  const lookPeek = overlay === 'look' ? lookDir : overlay === 'exitAsk' && menuFromLook ? menuFromLook : null;

  return (
    // (a finger held anywhere on the screen slows the scoring moment down; the touch still goes where it was going)
    <View style={styles.root} ref={rootRef} collapsable={false} onTouchStart={() => holdScoring(true)} onTouchEnd={(e) => holdScoring(e.nativeEvent.touches.length > 0)} onTouchCancel={() => holdScoring(false)} onLayout={() => rootRef.current?.measureInWindow?.((x: number, y: number) => setRootAt({ x, y }))}>
      <StatusBar hidden />
      <BedroomStage width={W} height={H} phase={stagePhase} weather={weather} location={stageLocation} peek={lookPeek} event={event?.id ?? null} eventResult={lastEvent} boss={night.boss ? BOSS_MAP[night.boss] : null} onIntroDone={() => A().introDone()} onOutroDone={outroDone}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, overflow: 'hidden' }]} {...pan.panHandlers} testID="feed">
          {card(upcoming, 'next')}
          {card(current, 'current')}
          {/* Your eyes, not the phone: only while the phone is your whole view */}
          {phase === 'playing' && !night.ended && (
            <DrowsyOverlay width={W} height={H} sleepiness={night.sleepiness} at={ctx.b.sleep.drowsyAt} veryAt={ctx.b.sleep.veryDrowsyAt} />
          )}
          <Hud
            night={night}
            skips={skips}
            friends={save.friends}
            objects={save.objects ?? []}
            objectWhy={(id) => objectWhys[id] ?? null}
            onUseObject={(i) => void applyObjectNow(i)}
            clout={save.clout}
            topInset={insets.top}
            earnedRef={earnedRef}
            loadoutRef={loadoutRef}
            earnedShown={night.earned - flying}
            pulse={handPulse}
            onHeight={(h) => setHudH((prev) => (Math.abs(prev - h) > 1 ? h : prev))}
          />
          <FloatingRewards items={floats} onDone={removeFloat} />
        </View>
      </BedroomStage>
      {/* a pot cashing out (over the stage, so the last like's cash out shows during the outro too) */}
      <HandScoreLayer
        look="strips"
        friends={save.friends}
        queue={handQ}
        from={handFrom}
        to={handTo}
        lit={handLit}
        screenW={W}
        artOf={artOf}
        onHaptic={(k) => haptic(HAPTIC[k])}
        // before its total flies in, its girl cheers: her chibi, her line (her jackpot one if it's half tonight's target)
        speech={(h) => {
          const n = A().night;
          return cashOutCue(h.postIds, h.total, n.target, n.posts);
        }}
        onLand={() => {
          setHandPulse((p) => p + 1);
        }}
        onNext={() => setHandQ((q) => q.slice(1))}
      />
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

      <FeedSheet visible={overlay === 'feed'} onClose={() => A().close()} deck={night.deck ?? save.deck} save={save} seen={dealtThisPass(night)} testID="night-feed" />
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
        onPick={(c) => A().pickPrize(c.key)}
        onDone={() => A().closePrize()}
      />




      {phase === 'prompt' && prompt && (
        <View style={StyleSheet.absoluteFill} testID="stay-awake-prompt">
          <Eyelids width={W} height={H} openness={halfOpen} />
          <View style={styles.promptBox}>
            <IconText style={styles.promptEmoji}>😪</IconText>
            <Text style={styles.promptTitle}>You’re dozing off…</Text>
            <RichText center color="#ddd" size={15} text={`Tonight’s target is 🧠 ${night.target} and you have 🧠 ${total}. Miss it and the run is over.`} />
            <Pressable style={styles.watchBtn} onPress={watchToStayAwake} testID="watch-stay-awake">
              <IconText style={styles.watchText}>
                📺 Watch an ad · stay awake (−{ctx.b.monetization.reviveSleep}% sleep)
              </IconText>
            </Pressable>
            <Pressable onPress={() => A().giveUp()} testID="give-up">
              <Text style={styles.giveUp}>Let me sleep</Text>
            </Pressable>
          </View>
        </View>
      )}

      {phase === 'end' && night.ended && !runOver && (
        <View style={styles.endOverlay} testID="night-end">
          <Text style={styles.endTitle}>You fell asleep</Text>
          <Text style={styles.endQuip}>{quips[Math.floor(quip * quips.length)]}</Text>
          {/* on: full width at the bottom, in the "go on" gradient, where every screen's next step is */}
          <GradientButton onPress={() => onFinish(A().finish())} style={[styles.wakeBtn, { bottom: insets.bottom + 12 }]} testID="wake-button" label="Wake up">
            <Text style={styles.wakeText}>Wake up</Text>
          </GradientButton>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  practicePill: { position: 'absolute', alignSelf: 'center', backgroundColor: '#111', borderRadius: 12, borderWidth: 1.5, borderColor: colors.dopamine, paddingHorizontal: 12, paddingVertical: 5 },
  practiceText: { color: colors.dopamine, fontWeight: '900', fontSize: 12, letterSpacing: 1 },
  root: { flex: 1, backgroundColor: '#000', ...(Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : {}) },
  endOverlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.8)', alignItems: 'center', justifyContent: 'center', padding: 32 },
  endTitle: { color: '#fff', fontSize: 32, fontWeight: '900', marginTop: 12 },
  endQuip: { color: '#ddd', fontSize: 16, textAlign: 'center', marginTop: 16, lineHeight: 22 },
  wakeBtn: { position: 'absolute', left: 12, right: 12, height: 54, borderRadius: 16, overflow: 'hidden' },
  wakeText: { color: '#fff', fontWeight: '900', fontSize: 18 },
  promptBox: { position: 'absolute', left: 24, right: 24, top: '30%', alignItems: 'center', gap: 10 },
  promptEmoji: { fontSize: 64 },
  promptTitle: { color: '#fff', fontSize: 26, fontWeight: '900' },
  watchBtn: { marginTop: 10, backgroundColor: colors.dopamine, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 26 },
  watchText: { color: '#1a1a1a', fontWeight: '900', fontSize: 15 },
  giveUp: { color: 'rgba(255,255,255,0.7)', paddingVertical: 10, textDecorationLine: 'underline' },
});
