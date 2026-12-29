import { FONT } from '../components/AnimeText';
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
import { roomOf } from '../components/scenes/RoomScene';
import { BOSS_MAP, bossText } from '../game/bosses';
import { characterOf } from '../game/characters';
import { ActiveTile } from '../components/ActiveEffects';
import { FloatingRewards, FloatItem } from '../components/FloatingRewards';
import { barBig, inBar } from '../components/LoadoutBar';
import { Hud, hudBottom, tonightClout } from '../components/Hud';
import { WELL_DONE_MS, WellDone } from '../components/WellDone';
import { HandScoreLayer, holdScoring, Point } from '../components/HandScoreLayer';
import { HandTracker } from '../components/HandTracker';
import { SavedPosts } from '../components/SavedPosts';
import type { ChainPost, HandScore } from '../game/hands';
import { FORESEE_AT, PostRail, PostCard, postArt } from '../components/PostCard';
import { UpcomingStrip } from '../components/UpcomingStrip';
import { preloadNight, preloadPics } from '../components/Pic';
import { preloadSpeakers } from '../components/preloads';
import { FeedSheet, PostInfo } from '../components/DeckCards';
import { dealtThisPass } from '../game/deck';
import { barSpot, FxEvent, PAID_MS, playFx, useFx, rectOf, useStagePlace } from '../state/fx';
import { useFriendPulse } from '../state/friendPulse';
import { Eyelids } from '../components/SleepEffects';
import { MinigameHost } from '../components/minigames/MinigameHost';
import { EventCue, EventToastView, PracticeDone } from '../components/LocationEventUI';
import { LOCATION_EVENT_MAP } from '../game/locationEvents';
import { PackModal } from '../components/PackModal';
import { applyObjectWhy, describePlayable, foreseeCount, friendsOff, handFacts, isInteractive, mustStay, nightGives, nightPays, potNow, projectedTotal, savesLeft, sealsPaid, skipsLeft, upcomingPosts } from '../game/engine';
import { NightResult, Post, SaveData } from '../game/types';
import { createNightStore, Fx, HapticKind, NightStore } from '../state/nightStore';
import { useRunStore } from '../state/runStore';
import { colors } from '../theme';
import { LookAround } from '../components/LookAround';
import { locationOf } from '../game/locations';
import type { SkImage } from '@shopify/react-native-skia';
import { RevealLayer, RevealMode, revealFor, snapshot } from '../components/RevealLayer';
import type { ViewRef } from '../components/Popover';
import { OBJECT_MAP, objectSellValue } from '../game/objects';
import { runUseWhy } from '../game/objectUse';
import { GradientButton } from '../components/FriendShop';
import { cashOutCue } from '../game/voiceCues';

/** using an object plays its change over the post (no animation in tests) */
const REVEAL = process.env.NODE_ENV !== 'test';


interface Props {
  save: SaveData;
  /** false: straight into the feed (after the shop), without picking the phone up */
  intro?: boolean;
  /** it's in front of you (false: still scrolling in) */
  here?: boolean;
  /** The night is over: hand its result to the run */
  onFinish: (result: NightResult) => void;
  /** Leave to the main menu (tonight restarts on Continue) */
  onExit: () => void;
  /** Practice nights (main menu → Events): play the same event again / go back to the Events screen */
  onPracticeAgain?: () => void;
  onBackToEvents?: () => void;
  /** tests: drive a pre-seeded night store */
  store?: NightStore;
}

/** a swipe this long opens or closes your enlarged bar */
const BAR_SWIPE = 40;

/** Over the next post while you can't foresee it, until you decide to move on */
function NextPlaceholder({ width, height, topOffset }: { width: number; height: number; topOffset: number }) {
  return (
    <View style={{ position: 'absolute', width, height, backgroundColor: '#0e0d16' }} testID="next-hidden">
      <View style={{ position: 'absolute', top: topOffset + 14, left: 12, right: 12, height: 130, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.05)' }} />
      <View style={{ position: 'absolute', top: height * 0.42, alignSelf: 'center', width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.04)' }} />
      <View style={{ position: 'absolute', bottom: 120, left: 14, width: 180, height: 14, borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.06)' }} />
      <View style={{ position: 'absolute', bottom: 96, left: 14, width: 120, height: 14, borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.05)' }} />
    </View>
  );
}

/** a post in flight keeps the info button's place; nothing opens from it */
/** let go here: does the finger's move go on to the next one (far enough, or a flick; not flicked back down)? */
export const swipedOn = (g: { dy: number; vy: number }, H: number) => g.vy < -0.6 || (g.dy < -H * 0.14 && g.vy < 0.3);
/** a post flying into the save button, or out of it: how long, and how wide it is there */
const FLY_MS = 420;
/** how long a post you liked stays before the feed scrolls on */
const LIKED_MS = 150;
/** on to the next post, and one flying into your saves or out of them: the feed and the foresee column move as one */
export const NEXT = { duration: 230, easing: Easing.out(Easing.cubic), useNativeDriver: true };
const FLY = { duration: FLY_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: true };
/** how many of the next posts have their picture in memory */
const SOON = 4;
/** friends that pay as you beat the night: one after another */
const PAY_EACH = 260;
const FLY_W = 26;
/**
 * `save`: the post that was at `slot` shrinks into the save button while the next one scrolls in. `back`: a saved post
 * grows out of it, over the post on screen, which scrolls out of the way (back in the feed once it's there).
 */
type Flight = { kind: 'save'; slot: number } | { kind: 'back'; post: Post };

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
  text: { color: '#fff', fontFamily: FONT.black, fontSize: 14 },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  bar: { height: 4, borderRadius: 2, backgroundColor: '#ffd23f' },
});

export function NightScreen({ save, intro = true, here = true, onFinish, onExit, onPracticeAgain, onBackToEvents, store: injected }: Props) {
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
  // clout on its way to your clout (it isn't counted there yet), and what your friends have paid for beating the night
  const [cloutAway, setCloutAway] = useState(0);
  const [friendsPaid, setFriendsPaid] = useState(0);
  // (what hands and bad posts pay: it goes into your clout itself, the rest next to it)
  const [sealsAway, setSealsAway] = useState(0);
  const payIn = (n: number, from: Extract<FxEvent, { kind: 'clout' }>['from'], away = setCloutAway) => {
    away((c) => c + n);
    playFx({ kind: 'clout', n, from, landed: () => away((c) => c - n) });
  };
  /** what it had paid already, in a night you play again (it isn't paid twice) */
  const sealsBefore = useRef(sealsPaid(save)).current;
  const onFx = useRef<(e: Fx) => void>(() => {});
  onFx.current = (e) => {
    if (e.type === 'float') pushFloat(e.amount, e.label, e.text);
    // (a #duet's object: out of the post into your bar)
    else if (e.type === 'object') playFx({ kind: 'get', id: e.id, from: { x: W / 2, y: H * 0.5, size: 120 }, to: { kind: 'object', i: e.i } });
    else if (e.type === 'clout') payIn(e.amount, { x: W / 2, y: H * 0.45, size: 60 });
    // (a friend that pays for a bad post)
    else if (e.type === 'friendPay') {
      const at = save.friends.indexOf(e.id);
      useFriendPulse.getState().fire(e.id);
      payIn(e.amount, at >= 0 ? barSpot('friend', at) : null, setSealsAway);
    } else if (e.type === 'levels') playFx({ kind: 'levels', before: e.before, after: e.after });
    else haptic(HAPTIC[e.kind]);
  };

  const [store] = useState<NightStore>(() => injected ?? createNightStore(save, { fx: (e) => onFx.current(e), adReady: (p) => ads.isReady(p), editSave: (fn) => run().apply(fn) }, intro ? undefined : { phase: 'playing' }));
  const A = store.getState; // actions always see the latest state
  const night = useStore(store, (s) => s.night);
  // everything tonight can show was decided when it started: load its pictures now (cached ones cost nothing)
  useEffect(() => {
    if (night.art) preloadNight(night.art, night.deck ?? [], night.feed);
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
  // a post going into the save button (0 = full screen, 1 = in it). `pin` 1: it no longer moves with the feed
  const flyTo = useRef({ x: new Animated.Value(0), y: new Animated.Value(0) }).current;
  const flightOf = (y: Animated.WithAnimatedValue<number> | null) => {
    const t = new Animated.Value(y ? 0 : 1);
    const pin = new Animated.Value(0);
    const own = Animated.multiply(t, flyTo.y);
    const translateY = y ? Animated.add(Animated.multiply(y as Animated.AnimatedAddition, Animated.subtract(1, pin)), own) : own;
    const scale = t.interpolate({ inputRange: [0, 1], outputRange: [1, FLY_W / W] });
    const opacity = t.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] });
    return { t, pin, style: { opacity, transform: [{ translateX: Animated.multiply(t, flyTo.x) }, { translateY }, { scale }] } };
  };
  const slots = useRef(new Map<number, ReturnType<typeof flightOf>>()).current;
  const slotFor = (index: number) => {
    let v = slots.get(index);
    if (!v) slots.set(index, (v = flightOf(yFor(index))));
    return v;
  };
  const [flight, setFlight] = useState<Flight | null>(null);
  const inFlight = useRef(false);
  /** the slot of the post flying into the save button (a ref: known in the very render the feed moves on, so it never blinks out) */
  const leaving = useRef<number | null>(null);
  const backFly = useRef<ReturnType<typeof flightOf> | null>(null);
  /** where the save button's icon is on a post (PostCard keeps it) */
  const saveAt = useRef({ x: W - 32, y: H - 150 });
  /** and the feed button's */
  const feedAt = useRef({ x: W - 32, y: H - 90 });
  const busy = useRef(false);
  /** the post you've decided to leave (its slot): the next one isn't hidden any more */
  const [movedOn, setMovedOn] = useState(-1);
  // a hand scoring holds the feed still (no swiping on, no looking away) until its moment has landed
  const scoring = useRef(false);
  // (nor while an object flies to be used on this post)
  const canSwipe = () => !A().isPaused() && !busy.current && !inFlight.current && !scoring.current && !useFx.getState().using && !isPagerScrollLocked();

  // ---- your bar enlarged: a swipe down on the post opens it, a swipe up closes it (the feed stays) ----
  const [barOpen, setBarOpen] = useState(false);
  const barGrow = useRef(new Animated.Value(0)).current;
  const bar = inBar(save.friends, save.objects ?? [], ctx.b.friends.slots, ctx.b.objects.slots);
  const barExtra = barBig(W, bar.myFriends.length, bar.myObjects.length, ctx.b.friends.slots + ctx.b.objects.slots)?.extra ?? 0;
  const barIsOpen = barOpen && barExtra > 0; // (nothing in it: nothing to enlarge)
  useEffect(() => {
    // (from JS: it moves what the screen lays out)
    Animated.spring(barGrow, { toValue: barIsOpen ? 1 : 0, speed: 16, bounciness: 5, useNativeDriver: false }).start();
  }, [barIsOpen, barGrow]);
  const barPush = useMemo(() => barGrow.interpolate({ inputRange: [0, 1], outputRange: [0, barExtra] }), [barGrow, barExtra]);
  const barNow = useRef({ open: barIsOpen, can: false });
  barNow.current = { open: barIsOpen, can: barExtra > 0 };
  /** a swipe this way (up: 1) is the bar's, not the feed's: it opened or closed it */
  const swipeBar = (up: boolean) => {
    const { open, can } = barNow.current;
    if (up ? !open : open || !can) return false;
    setBarOpen(!up);
    return true;
  };
  /** whose swipe the finger is on, from its first move until it lifts: the feed's, or the bar's ('done': it opened or closed it) */
  const swipeOf = useRef<'feed' | 'bar' | 'done' | null>(null);

  // which post the foresee column has on top: it moves with the feed, from the moment you decide to go on
  const foreseeAt = useRef(new Animated.Value(night.index)).current;
  const foreseeOn = useRef(night.index);
  // (one put back takes the column one back, while the feed's own count stays: how far they're apart)
  const foreseeBack = useRef(0);
  const foreseeApart = useRef(new Animated.Value(0)).current;
  const foreseeTo = useCallback((index: number, how = NEXT) => {
    if (foreseeOn.current === index) return;
    foreseeOn.current = index;
    Animated.timing(foreseeAt, { toValue: index, ...how }).start();
  }, [foreseeAt]);
  // (its arrow ties it to the feed's scroll, so moving one hands both to the phone's own animations, with every post on them:
  // done here, once, while nothing is changing. The first save of a night would do it as its post leaves, and fail)
  useEffect(() => {
    for (const v of [scroll, foreseeAt]) Animated.timing(v, { toValue: v === scroll ? base() : foreseeOn.current, duration: 0, useNativeDriver: true }).start();
  }, [scroll, foreseeAt]); // eslint-disable-line react-hooks/exhaustive-deps
  // (however the feed got there: saved, deleted…)
  useEffect(() => foreseeTo(night.index - foreseeBack.current, inFlight.current ? FLY : NEXT), [night.index, foreseeTo]);

  /** the finger is moving the feed */
  const dragging = useRef(false);
  const goNext = useCallback(() => {
    if (!canSwipe()) return;
    if (mustStay(A().night)) {
      // no scrolls left: it springs back
      A().swipe();
      Animated.spring(scroll, { toValue: base(), useNativeDriver: true, friction: 7 }).start();
      return;
    }
    busy.current = true;
    foreseeTo(A().night.index - foreseeBack.current + 1);
    // (no foresee: you've decided, so the next one shows as it comes in)
    setMovedOn(A().night.index);
    const target = base() - H;
    Animated.timing(scroll, { toValue: target, ...NEXT }).start(({ finished }) => {
      if (!finished) {
        busy.current = false;
        foreseeTo(A().night.index - foreseeBack.current);
        return;
      }
      if (!A().swipe()) {
        // nothing to move to: slide back
        busy.current = false;
        foreseeTo(A().night.index - foreseeBack.current);
        Animated.spring(scroll, { toValue: base(), useNativeDriver: true }).start();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [H]);

  useLayoutEffect(() => {
    busy.current = false;
    // forget positions of slots that are gone
    for (const k of cardY.keys()) if (k < night.index - 1) cardY.delete(k), slots.delete(k);
  }, [night.index, cardY, slots]);

  // vertical drag = next post (captured, so it wins over anything inside the feed, but not the top bar); horizontal swipe = look around
  // (not captured: a row's own swipe still wins)
  const sideways = useRef(false);
  // where the top bar ends (posts start): kept current for the gesture handler
  const topRef = useRef(0);
  // this screen's place in the window (the hand moments are drawn in this screen's coordinates)
  const rootRef = useRef<React.ComponentRef<typeof View>>(null);
  const [rootAt, setRootAt] = useState({ x: 0, y: 0 });
  useStagePlace(rootRef);
  // ---- Seen hands: each scored hand plays its moment (queued); its 🧠 shows in the HUD once it lands ----
  const earnedRef = useRef<React.ComponentRef<typeof View>>(null);
  const [handQ, setHandQ] = useState<HandScore[]>([]);
  scoring.current = handQ.length > 0;
  const [handPulse, setHandPulse] = useState(0);
  const handsSeen = useRef<number | null>(null);
  const [handTo, setHandTo] = useState<Point>({ x: 40, y: 20 });
  // your bar (friends, objects): Clickbait's shuffle leaves its strip lit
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
          if (sideways.current) return;
          // down opens your bar, and while it's open any swipe is its own; a post that started moving stays the feed's
          const { open, can } = barNow.current;
          swipeOf.current ??= open || (can && g.dy > 0) ? 'bar' : 'feed';
          if (swipeOf.current !== 'feed') {
            if (swipeOf.current === 'bar' && Math.abs(g.dy) > BAR_SWIPE && swipeBar(g.dy < 0)) swipeOf.current = 'done';
            return;
          }
          dragging.current = true;
          // (no scrolls left: it hardly gives)
          scroll.setValue(base() + Math.min(0, g.dy) * (mustStay(A().night) ? 0.12 : 1));
        },
        onPanResponderRelease: (_, g) => {
          dragging.current = false;
          const whose = swipeOf.current;
          swipeOf.current = null;
          if (sideways.current) {
            sideways.current = false;
            if (Math.abs(g.dx) > W * 0.18 || Math.abs(g.vx) > 0.5) A().look(g.dx < 0 ? 'left' : 'right');
            return;
          }
          if (whose === 'bar' || whose === 'done') {
            // (let go before it counted while it moved: half as far is enough, or a flick)
            if (whose === 'bar' && (Math.abs(g.dy) > BAR_SWIPE / 2 || Math.abs(g.vy) > 0.6)) swipeBar(g.dy < 0);
            return;
          }
          // (flicked back down: it changed its mind)
          if (swipedOn(g, H)) goNext();
          else Animated.spring(scroll, { toValue: base(), useNativeDriver: true, friction: 7 }).start();
        },
        onPanResponderTerminate: () => {
          sideways.current = dragging.current = false;
          swipeOf.current = null;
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
      if (e.key === 'ArrowDown' || e.key === ' ') swipeBar(true) || goNext();
      else if (e.key === 'ArrowUp') canSwipe() && swipeBar(false);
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
        if (!swipeBar(true)) goNext();
      } else if (e.deltaY < -20 && now - lastWheel > 400) {
        lastWheel = now;
        if (canSwipe()) swipeBar(false);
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
    if (!idleClock || !here) return;
    let active = AppState.currentState === 'active' || Platform.OS === 'web';
    const sub = AppState.addEventListener('change', (st) => (active = st === 'active'));
    const id = setInterval(() => {
      if (active) A().tick(1);
    }, 1000);
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [A, idleClock, here]);
  // scrolled in after the shop: the first post is in front of you
  useEffect(() => {
    if (intro || !here) return;
    rootRef.current?.measureInWindow?.((x: number, y: number) => setRootAt({ x, y }));
    A().begin();
  }, [here]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // a like scrolls on by itself: once its heart has shown, and once the hand it filled has scored
  const [liked, setLiked] = useState<number | null>(null);
  useEffect(() => {
    if (liked === null) return;
    if (night.ended || night.index !== liked) return setLiked(null);
    if (phase !== 'playing' || overlay || handQ.length) return;
    let t = setTimeout(function go() {
      // (it waits for a finger on the feed or something flying; the next post ends it)
      if (!dragging.current) goNext();
      t = setTimeout(go, 300);
    }, LIKED_MS);
    return () => clearTimeout(t);
  }, [liked, night.index, night.ended, phase, overlay, handQ.length, goNext]);

  const current = night.posts[night.index];
  // what's on tonight (boss, gifts…): either side of your hand
  const activeTile = useMemo(() => <ActiveTile night={night} width={W} places={ctx.b.hand.size} />, [night, W, ctx]);
  // stable props, so the post on screen only redraws when something it shows changes (not on every tick)
  const postActions = useMemo(
    () => ({
      like: () => {
        const { index } = A().night;
        A().like();
        if (A().night.posts[index].liked) setLiked(index);
      },
      save: () => saveNow.current(),
      options: () => A().open('options'),
      feed: () => A().open('feed'),
    }),
    [A],
  );
  // tries to like a post Rage bait locks: the lock shakes
  const [lockTries, setLockTries] = useState(0);
  const lockTried = useCallback(() => setLockTries((n) => n + 1), []);
  // the upcoming posts you can foresee (none by default; worked out again whenever the feed rules change)
  const nextPosts = useMemo(
    () => {
      const seen = night.ended ? 0 : foreseeCount(ctx);
      // (and one more, which comes into the column as you move on)
      return seen ? upcomingPosts(ctx, night, seen + 1) : [];
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctx, night.index, night.posts, night.buffs, night.runDelta, night.ended],
  );
  const upcoming = night.posts[night.index + 1];
  // the few posts after it: their pictures are ready before it's their turn, however fast you scroll
  const soon = useMemo(() => (night.ended ? [] : upcomingPosts(ctx, night, SOON)), [ctx, night.index, night.posts, night.ended]); // eslint-disable-line react-hooks/exhaustive-deps
  const soonKey = soon.map(postArt).join();
  useEffect(() => {
    void preloadPics(soon.map(postArt));
    void preloadSpeakers([current, ...soon].map((p) => p?.girl));
  }, [soonKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // Rage bait's lock on the like button: was it on the post before this one too
  const rageAt = useRef({ index: night.index, now: false, before: false });
  if (rageAt.current.index !== night.index) rageAt.current = { index: night.index, now: false, before: rageAt.current.now };
  if (night.noLikes && current && isInteractive(current)) rageAt.current.now = true;
  const rageBefore = rageAt.current.before;
  const counts = useMemo(
    // likes left: the places still open in tonight's hands (an Ad in your hand takes one too)
    () => ({ scrolls: skipsLeft(ctx, night), likes: Math.max(0, night.handsLeft * ctx.b.hand.size - (night.pot?.posts.length ?? 0)), saves: savesLeft(ctx, night), saved: night.saved?.length ?? 0, ...(night.noLikes || rageBefore ? { rage: { n: night.noLikes ?? 0, was: rageBefore } } : {}) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [night.handsLeft, night.pot, night.saved, night.savesUsed, night.noLikes, night.sleepiness, night.index, rageBefore, ctx],
  );
  // what the hand is worth as it is now (a feature flag: balance.hand.showValue)
  const handValue = useMemo(() => (ctx.b.hand.showValue ? potNow(ctx, night) : null), [ctx, night]);
  const lastHand = useRef<ChainPost[]>(night.pot?.posts ?? []);
  /** the feed scrolls to `scrollTo` while `f` flies between full screen and the save button */
  const fly = (f: ReturnType<typeof flightOf>, to: 0 | 1, scrollTo: number, done: () => void) => {
    Animated.parallel([Animated.timing(f.t, { toValue: to, ...FLY }), Animated.timing(scroll, { toValue: scrollTo, ...FLY })]).start(done);
  };
  const startFlight = (f: Flight) => {
    inFlight.current = true;
    flyTo.x.setValue(saveAt.current.x - W / 2);
    flyTo.y.setValue(saveAt.current.y - H / 2);
    setFlight(f);
  };
  const endFlight = () => {
    inFlight.current = false;
    leaving.current = null;
    setFlight(null);
  };
  // save the post on screen: on to the next one, as it shrinks into the save button
  const saveNow = useRef(() => {});
  saveNow.current = () => {
    if (!canSwipe()) return;
    const slot = A().night.index;
    A().toggleSave();
    if (!A().night.posts[slot].saved) return;
    slotFor(slot).pin.setValue(1);
    leaving.current = slot;
    startFlight({ kind: 'save', slot });
    if (A().swipe()) return;
    // nowhere to go: it stays on screen, saved
    slotFor(slot).pin.setValue(0);
    endFlight();
  };
  // a saved post back into the feed: it grows out of the save button. The post on screen goes down, where it comes next
  const putBack = (i: number) => {
    const post = A().night.saved?.[i];
    if (!post || !canSwipe()) return;
    const { posts, index } = A().night;
    if (posts[index].id === post.id) return A().putBack(i);
    backFly.current = flightOf(null);
    startFlight({ kind: 'back', post: { ...post, saved: undefined } });
  };
  // (it's in the feed: the feed is back where it was, in the same moment)
  const backLanded = useRef(false);
  useLayoutEffect(() => {
    if (!backLanded.current) return;
    backLanded.current = false;
    // (this one first: the other way round the arrow would show one down for a moment)
    foreseeApart.setValue(foreseeBack.current);
    scroll.setValue(base());
  }, [night.posts]); // eslint-disable-line react-hooks/exhaustive-deps
  // (it starts once the flying post is on screen)
  useEffect(() => {
    if (!flight) return;
    if (flight.kind === 'save') return fly(slotFor(flight.slot), 1, base(), endFlight);
    let t: ReturnType<typeof setTimeout> | undefined;
    const top = A().night.index - foreseeBack.current;
    foreseeTo(top - 1, FLY);
    fly(backFly.current!, 0, base() + H, () => {
      const at = (A().night.saved ?? []).findIndex((x) => x.id === flight.post.id);
      const apart = foreseeBack.current;
      const posts = A().night.posts;
      backLanded.current = true;
      if (at >= 0) A().putBack(at);
      // (before it's drawn there: the column is where it should be already)
      foreseeBack.current = A().night.index - (top - 1);
      if (A().night.posts === posts) {
        // it couldn't go back
        foreseeBack.current = apart;
        backLanded.current = false;
        scroll.setValue(base());
        foreseeTo(top);
      }
      // it stays on top a moment more, while the same post is drawn in the feed under it
      t = setTimeout(endFlight, 120);
    });
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flight]);
  // Clickbait lands: your saved posts shoot out of the save button into the feed button
  const savedWas = useRef(night.saved);
  useEffect(() => {
    const was = savedWas.current;
    savedWas.current = night.saved;
    if (!was?.length || night.saved?.length || night.posts[night.index]?.bad !== 'clickbait') return;
    const spot = (p: { x: number; y: number }) => ({ x: p.x + rootAt.x, y: p.y + rootAt.y, size: 30 });
    playFx({ kind: 'posts', posts: was, from: spot(saveAt.current), to: spot(feedAt.current) });
  }, [night.saved]); // eslint-disable-line react-hooks/exhaustive-deps
  // posts start below the HUD: its measured height , never less than the estimate
  const [hudH, setHudH] = useState(0);
  const topOffset = Math.max(hudBottom(insets.top), Math.ceil(hudH));
  topRef.current = topOffset + (barIsOpen ? barExtra : 0);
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
  // where its total flies (the 🧠 counter), in this screen
  const headHand = handQ[0];
  useEffect(() => {
    if (!headHand) return;
    void rectOf(earnedRef).then((r) => r && setHandTo({ x: r.x - rootAt.x + 4, y: r.y - rootAt.y + r.h / 2 }));
    void rectOf(loadoutRef).then((r) => r && setHandLit({ top: r.y - rootAt.y - 4, bottom: r.y - rootAt.y + r.h + 4 }));
  }, [headHand, rootAt]);
  // under the feed button: posts left this time through your feed
  const feedCount = useMemo(() => {
    const total = night.deck?.length ?? 0;
    return total ? total - dealtThisPass(night).size : undefined;
  }, [night]);
  // (what each hand adds: its whole total)
  const flying = handQ.reduce((a, h) => a + h.extra, 0);
  // a post's picture by id (the strip's cards, the cut-in's faces)
  const artOf = useCallback((id: string) => {
    const post = night.posts.find((x) => x.id === id);
    return post ? postArt(post) : undefined;
  }, [night.posts]);
  // a post's own card: how many times you've scrolled it away and liked it this run
  const cards = useMemo(() => new Map([...(night.deck ?? []), ...(night.added ?? [])].map((c) => [c.id, c])), [night.deck, night.added]);
  const cardOf = (p: Post) => (p.card ? cards.get(p.card) : undefined);
  const scoredIds = useMemo(() => new Set((night.hands ?? []).flatMap((h) => h.postIds)), [night.hands]);
  // why each of your objects can't be used on the post on screen (null = it can): it replays the post, so once per change
  const objectWhys = useMemo(() => Object.fromEntries([...new Set(save.objects ?? [])].map((id) => [id, applyObjectWhy(ctx, night, id) ?? (OBJECT_MAP[id] ? runUseWhy(save, OBJECT_MAP[id].gives, true) : null)])), [save, ctx, night]);
  // what your growing friends are at, tonight's growth in
  const grown = useMemo(() => handFacts(ctx, night).grown, [ctx, night]);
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
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  useEffect(() => {
    if (!runOver || !result || handedOff.current) return;
    handedOff.current = true;
    onFinish(result);
  }, [runOver, result, onFinish]);
  const sleeping = phase === 'outro-asleep' || phase === 'end';
  // Falling asleep (or the shop) waits for any hand still scoring (the score lands first, then the outro plays). Counts the
  // ones queued and any the store has just scored that aren't queued yet (they join the queue after this render).
  const unqueued = handsSeen.current === null ? 0 : Math.max(0, (night.hands?.length ?? 0) - handsSeen.current);
  const handsPending = handQ.length + unqueued;
  // #motivation's clout is yours as its hand scores, but it shows once it has flown there
  const paidOfHead = useRef<{ hand: HandScore | undefined; n: number }>({ hand: undefined, n: 0 });
  if (paidOfHead.current.hand !== handQ[0]) paidOfHead.current = { hand: handQ[0], n: 0 };
  const cloutToPlay = [...handQ, ...(night.hands ?? []).slice(handsSeen.current ?? Infinity)].reduce((a, h) => a + (h.clout ?? 0), 0) - paidOfHead.current.n;
  const sealsIn = (n: number) => Math.max(0, n - sealsBefore);
  const cloutShown = save.clout - (sealsIn(night.sealBank ?? 0) - sealsIn((night.sealBank ?? 0) - sealsAway - cloutToPlay));
  // the target is beaten: once its hand has landed, your friends that pay do, while your character says well done and stays; then the night is handed on, and an arrow asks you to scroll (FeedScreen)
  const [wellDone, setWellDone] = useState<'said' | 'go' | null>(null);
  useEffect(() => {
    if (phase !== 'beaten' || handsPending || handedOff.current) return;
    handedOff.current = true;
    setWellDone('said');
    const pays = nightPays(ctx, night);
    const timers = pays.map((p, i) =>
      setTimeout(() => {
        const at = save.friends.indexOf(p.id);
        useFriendPulse.getState().fire(p.id);
        setFriendsPaid((n) => n + p.clout);
        payIn(p.clout, at >= 0 ? barSpot('friend', at) : null);
      }, i * PAY_EACH),
    );
    timers.push(setTimeout(() => (setWellDone('go'), finishRef.current(A().finish())), Math.max(WELL_DONE_MS, pays.length ? pays.length * PAY_EACH + PAID_MS : 0)));
    return () => timers.forEach(clearTimeout);
  }, [phase, handsPending]); // eslint-disable-line react-hooks/exhaustive-deps
  // (a friend that grows shows it once its hand has played)
  const grownShown = useRef(grown);
  if (!handsPending) grownShown.current = grown;
  const [outroGo, setOutroGo] = useState(false);
  useEffect(() => {
    if (!sleeping) setOutroGo(false);
    else if (!handsPending) setOutroGo(true);
  }, [sleeping, handsPending]);
  // the bedroom animation keeps its outro pose while the end card is up
  const stagePhase: StagePhase = sleeping ? (outroGo ? 'outro-asleep' : 'playing') : phase === 'prompt' || phase === 'beaten' ? 'playing' : phase;

  // ---- an object used on the post on screen: its old look goes away over its new one, as in the object packs
  // (RevealLayer: a category burns, a filter wipes on, a rarity draws its frame; a hashtag pops on by itself, in
  // PostCard; a deleted post burns to nothing over the next one) ----
  const postFace = useRef<ViewRef>(null);
  const [reveal, setReveal] = useState<{ image: SkImage; mode: RevealMode; key: number } | null>(null);
  const revealKey = useRef(0);
  // a reveal belongs to its post: moving on ends it
  useEffect(() => setReveal(null), [night.index]);
  // deleted: the post burns away over the next one, already there
  const [burnt, setBurnt] = useState<{ image: SkImage; key: number } | null>(null);
  const applyObjectNow = async (i: number): Promise<boolean> => {
    const o = OBJECT_MAP[(save.objects ?? [])[i]];
    const mode = o ? revealFor(o.gives.kind === 'layer' && !objectWhys[o.id] ? nightGives(night, o.id).kind : o.gives.kind) : null;
    const image = REVEAL && mode && !objectWhys[o.id] ? await snapshot(postFace) : null;
    // the snapshot goes on top first (it looks the same as now), then the change happens under it
    const key = ++revealKey.current;
    const gone = o?.gives.kind === 'delete';
    if (image && gone) setBurnt({ image, key });
    else if (image && mode) setReveal({ image, mode, key });
    const ok = A().applyObject(i);
    if (!ok) (setReveal(null), setBurnt(null));
    // (the next post is on screen: the feed is there at once)
    else if (gone) scroll.setValue(base());
    return ok;
  };

  /** the one being put back is in the feed by now */
  const backIn = (p: Post) => current?.id === p.id;
  const hand = <HandTracker pot={night.pot} size={ctx.b.hand.size} value={handValue} scoredIds={scoredIds} last={lastHand} />;
  /** `leaving`: just saved, on its way into the save button */
  const card = (p: typeof current, role: 'current' | 'next' | 'leaving') =>
    p && (
      <Animated.View
        // keyed by slot (not post id): each slot keeps its own native-driven position for its whole life
        key={`slot-${p.index}`}
        style={[StyleSheet.absoluteFill, slotFor(p.index).style, role === 'leaving' && styles.flying]}
        pointerEvents={role === 'current' && !flight ? 'auto' : 'none'}
        testID={role === 'leaving' ? 'post-saving' : undefined}
        accessibilityElementsHidden={role === 'next'}
        importantForAccessibility={role === 'next' ? 'no-hide-descendants' : 'auto'}
      >
          {/* (the next one is drawn already, its picture ready: landing on it changes nothing) */}
          <View ref={role === 'current' ? postFace : undefined} collapsable={false} style={StyleSheet.absoluteFill}>
          <PostCard
            key={p.id}
            post={p}
            foresee={nextPosts.length > 0}
            scrolls={cardOf(p)?.scrolls}
            likes={cardOf(p)?.likes}
            push={barPush}
            width={W}
            height={H}
            topOffset={topOffset}
            bottomInset={insets.bottom}
            counts={counts}
            onLike={postActions.like}
            onLocked={lockTried}
            onPlay={p.playable ? () => A().play() : undefined}
          />
          {role === 'current' && reveal && <RevealLayer key={reveal.key} image={reveal.image} mode={reveal.mode} width={W} height={H} duration={900} onDone={() => setReveal((r) => (r?.key === reveal.key ? null : r))} />}
          </View>
          {/* no foresee: no peeking by half-swiping */}
          {role === 'next' && !nextPosts.length && movedOn !== night.index && <NextPlaceholder width={W} height={H} topOffset={topOffset} />}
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
      <BedroomStage width={W} height={H} phase={stagePhase} weather={weather} location={stageLocation} room={roomOf(characterOf(save).id)} who={characterOf(save).who} feed={current && postArt(current)} peek={lookPeek} event={event?.id ?? null} eventResult={lastEvent} boss={night.boss ? { ...BOSS_MAP[night.boss], description: bossText(night.boss, night.banned) } : null} onIntroDone={() => A().introDone()} onOutroDone={outroDone}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, overflow: 'hidden' }]} {...pan.panHandlers} testID="feed">
          {card(upcoming, 'next')}
          {card(current, 'current')}
          {leaving.current !== null && leaving.current < night.index && card(night.posts[leaving.current], 'leaving')}
          {flight?.kind === 'back' && (
            <Animated.View style={[StyleSheet.absoluteFill, backFly.current!.style, styles.flying]} pointerEvents="none" testID="post-returning">
              <PostCard post={flight.post} foresee={nextPosts.length > 0} scrolls={cardOf(flight.post)?.scrolls} likes={cardOf(flight.post)?.likes} push={barPush} width={W} height={H} topOffset={topOffset} bottomInset={insets.bottom} counts={counts} onLike={postActions.like} />
            </Animated.View>
          )}
          {burnt && (
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <RevealLayer key={burnt.key} image={burnt.image} mode="burn" width={W} height={H} duration={900} onDone={() => setBurnt((b) => (b?.key === burnt.key ? null : b))} />
            </View>
          )}
          {/* over the posts, like your bar: these stay put while the posts scroll under them */}
          {current && (
            <View style={StyleSheet.absoluteFill} pointerEvents={flight ? 'none' : 'box-none'} testID="night-fixed">
              {!current.playable && (
                <Animated.View style={[styles.handRow, { top: topOffset + 10, marginTop: barPush }]} pointerEvents="box-none">
                  <View style={styles.hand} pointerEvents="none">{hand}</View>
                  <View style={styles.handSides} pointerEvents="box-none">{activeTile}</View>
                </Animated.View>
              )}
              <View style={{ position: 'absolute', right: FORESEE_AT.right, bottom: insets.bottom + FORESEE_AT.bottom }} pointerEvents="none">
                <UpcomingStrip current={current} index={night.index - foreseeBack.current} back={foreseeApart} coming={flight?.kind === 'back' && !backIn(flight.post) ? flight.post : undefined} posts={nextPosts} scroll={scroll} height={H} at={foreseeAt} />
              </View>
              <PostRail
                post={current}
                width={W}
                bottomInset={insets.bottom}
                counts={counts}
                onLike={postActions.like}
                tries={lockTries}
                onLocked={lockTried}
                onSave={postActions.save}
                saveAt={saveAt}
                feedAt={feedAt}
                saved={night.saved?.length ? (close) => <SavedPosts posts={night.saved!} onPutBack={(i) => (close(), putBack(i))} /> : undefined}
                onOptions={postActions.options}
                onFeed={postActions.feed}
                info={() => <PostInfo save={save} card={{ ...current, id: current.card ?? current.id, scrolls: cardOf(current)?.scrolls, likes: cardOf(current)?.likes }} post={current} />}
                feedCount={feedCount}
              />
            </View>
          )}
          <Hud
            night={night}
            gained={tonightClout(night) + friendsPaid - cloutAway}
            friends={save.friends}
            grown={grownShown.current}
            save={save}
            facts={() => handFacts(ctx, night)}
            objects={save.objects ?? []}
            friendSlots={ctx.b.friends.slots}
            objectSlots={ctx.b.objects.slots}
            friendsOff={friendsOff(ctx, night)}
            big={barIsOpen}
            grow={barGrow}
            objectWhy={(id) => objectWhys[id] ?? null}
            onUseObject={applyObjectNow}
            objectSellValue={(id) => objectSellValue(OBJECT_MAP[id], ctx.b)}
            clout={cloutShown}
            topInset={insets.top}
            earnedRef={earnedRef}
            loadoutRef={loadoutRef}
            earnedShown={night.earned - flying}
            pulse={handPulse}
            // (enlarged it lies over the post, and pushes only your hand)
            onHeight={(h) => !barNow.current.open && setHudH((prev) => (Math.abs(prev - h) > 1 ? h : prev))}
          />
          <FloatingRewards items={floats} onDone={removeFloat} />
        </View>
      </BedroomStage>
      {/* a pot cashing out (over the stage, so the last like's cash out shows during the outro too) */}
      <HandScoreLayer
        friends={save.friends}
        buzz={save.buzz}
        queue={handQ}
        to={handTo}
        lit={handLit}
        screenW={W}
        bottom={insets.bottom}
        artOf={artOf}
        onHaptic={(k) => haptic(HAPTIC[k])}
        // its girl is there while it counts, and cheers from half tonight's target on (all of it: her jackpot look)
        speech={(h, total) => {
          const n = A().night;
          return cashOutCue(h.postIds, total, n.target, n.posts);
        }}
        onPay={(n, at) => {
          paidOfHead.current.n += n;
          payIn(n, { x: at.x + rootAt.x, y: at.y + rootAt.y, size: 60 }, setSealsAway);
        }}
        onLand={() => {
          setHandPulse((p) => p + 1);
        }}
        onNext={() => setHandQ((q) => q.slice(1))}
      />
      {wellDone && <WellDone id={characterOf(save).id} go={wellDone === 'go'} />}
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
        title="Leave now?"
        message="Your progress on this target is lost. Your run is saved: Continue from the main menu restarts this target."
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
        player={save}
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
            <RichText center color="#ddd" size={15} text={`The target is 🧠 ${night.target} and you have 🧠 ${total}. Miss it and the run is over.`} />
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
  handRow: { position: 'absolute', left: 0, right: 0 },
  hand: { alignItems: 'center' },
  // (over the hand's own line)
  handSides: { position: 'absolute', left: 0, right: 0, top: 0 },
  practicePill: { position: 'absolute', alignSelf: 'center', backgroundColor: '#111', borderRadius: 12, borderWidth: 1.5, borderColor: colors.dopamine, paddingHorizontal: 12, paddingVertical: 5 },
  practiceText: { color: colors.dopamine, fontFamily: FONT.black, fontSize: 12, letterSpacing: 1 },
  /** a post on its way into the save button, or out of it: a card */
  // (big: it's seen as small as the post is by then)
  flying: { borderRadius: 46, overflow: 'hidden', boxShadow: '30px 60px 60px 12px rgba(0,0,0,0.55)' },
  root: { flex: 1, backgroundColor: '#000', ...(Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : {}) },
  endOverlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.8)', alignItems: 'center', justifyContent: 'center', padding: 32 },
  endTitle: { color: '#fff', fontSize: 32, fontFamily: FONT.black, marginTop: 12 },
  endQuip: { color: '#ddd', fontSize: 16, textAlign: 'center', marginTop: 16, lineHeight: 22 },
  wakeBtn: { position: 'absolute', left: 20, right: 20 },
  wakeText: { color: '#fff', fontFamily: FONT.black, fontSize: 18 },
  promptBox: { position: 'absolute', left: 24, right: 24, top: '30%', alignItems: 'center', gap: 10 },
  promptEmoji: { fontSize: 64 },
  promptTitle: { color: '#fff', fontSize: 26, fontFamily: FONT.black },
  watchBtn: { marginTop: 10, backgroundColor: colors.dopamine, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 26 },
  watchText: { color: '#1a1a1a', fontFamily: FONT.black, fontSize: 15 },
  giveUp: { color: 'rgba(255,255,255,0.7)', paddingVertical: 10, textDecorationLine: 'underline' },
});
